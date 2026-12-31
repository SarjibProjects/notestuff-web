import React from "react";
import { render, fireEvent, waitFor } from "@testing-library/react";
import { it, expect, vi } from "vitest";
import Games from "../components/Games";
import {
  archiveDay,
  historyOf,
  publicMedia,
  hasPublicContent,
  pack,
  emptyDay,
  unpack,
} from "../lib/day";
const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/lib/supabase", () => ({ isDemo: false, supabase: { rpc } }));

it("keeps photos on updates and strips note links and archived media", () => {
  const first = "data:image/jpeg;base64,aaaa",
    second = "data:image/jpeg;base64,bbbb";
  const day = (image: string) => ({
    note: "",
    mood: "happy",
    template: "cool",
    updated_at: "today",
    image_url: pack({
      ...emptyDay(),
      noteIds: ["secret"],
      updates: [{ time: "now", text: "", image }],
    }),
  });
  const raw = archiveDay(day(first), day(second));
  expect(unpack(historyOf(raw)[0].image_url).updates?.[0].image).toBe(first);
  expect(publicMedia(raw)).not.toContain("secret");
  expect(publicMedia(raw)).not.toContain(first);
  expect(publicMedia(raw)).toContain(second);
  expect(hasPublicContent("", raw)).toBe(true);
});
it.each([
  ["Chess", "e2 p", "e4", "e2e4"],
  ["Tic-tac-toe", "Square 1", "", "0"],
  ["Ludo", "Roll die", "", "roll"],
  ["Marriage", "Draw · 112", "", "deck"],
])("opens %s and submits a turn", async (kind, a, b, arg) => {
  const row = {
    kind,
    username: "test",
    id: "one",
    seat: 0,
    rev: 1,
    turn: 0,
    status: "playing",
    hand: [0, 1, 2],
    board: {
      moves: [],
      pieces: Array(8).fill(-1),
      groups: [[], []],
      pile: [1],
      left: 112,
      joker: 3,
    },
  };
  rpc
    .mockReset()
    .mockImplementation(async (name, params) => ({
      data:
        name === "ns_reminder_contacts"
          ? []
          : params.action === "list"
            ? [row]
            : row.id,
    }));
  const v = render(<Games close={() => {}} />);
  fireEvent.click(await v.findByText("@test", { exact: false }));
  fireEvent.click(await v.findByRole("button", { name: a }));
  if (b) fireEvent.click(v.getByRole("button", { name: b }));
  await waitFor(() =>
    expect(rpc).toHaveBeenCalledWith(
      "ns_play",
      expect.objectContaining({ action: "move", room: "one", version: 1, arg }),
    ),
  );
});
