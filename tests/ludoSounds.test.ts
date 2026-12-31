import { it, expect } from "vitest";
import { ludoEvent, effectSamples } from "../lib/ludoSounds";
import { startSolo, playSolo } from "../lib/solo";
it("only plays the fart for an actual capture, not for landing together on a star", () => {
  const s = startSolo("Ludo");
  s.board.last = s.board.die = 1;
  s.board.pieces[0] = 14;
  s.board.pieces[4] = 2;
  expect(ludoEvent(s, playSolo(s, "0"))).toBe("capture");
  s.board.pieces[0] = 20;
  s.board.pieces[4] = 8;
  expect(ludoEvent(s, playSolo(s, "0"))).toBe("move");
  expect(ludoEvent(s, s)).toBeNull();
});
it("animates even if consecutive rolls are identical and no token moves", () => {
  const s = startSolo("Ludo");
  s.board.last = 2;
  const next = structuredClone(s);
  next.rev++;
  next.turn++;
  expect(ludoEvent(s, next)).toBe("roll");
  expect(ludoEvent(next, startSolo("Ludo"))).toBeNull();
});
it.each(["roll", "capture", "move", "win", "six"] as const)(
  "renders a bounded audible %s effect",
  (effect) => {
    const samples = effectSamples(effect, 44100);
    expect(samples.some((x) => Math.abs(x) > 0.1)).toBe(true);
    expect(samples.every((x) => Math.abs(x) < 1)).toBe(true);
    expect(Math.abs(samples[samples.length - 1])).toBe(0);
  },
);
