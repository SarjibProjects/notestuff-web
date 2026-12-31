import { it, expect } from "vitest";
import {
  ludoEvent,
  effectSamples,
  movementFrames,
  clip,
} from "../lib/ludoSounds";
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
it("sounds each square and delays capture until landing", () => {
  const frames = movementFrames([10, 16], [16, -1]);
  expect(frames).toEqual([
    [11, 16],
    [12, 16],
    [13, 16],
    [14, 16],
    [15, 16],
    [16, -1],
  ]);
  expect(movementFrames([-1], [0])).toEqual([[0]]);
  expect(movementFrames([51], [56]).length).toBe(5);
});
it("builds a playable WAV file for the move", () => {
  const data = atob(clip("move").split(",")[1]);
  expect(data.slice(0, 4)).toBe("RIFF");
  expect(data.slice(8, 12)).toBe("WAVE");
  expect(data.length).toBe(44 + 24000 * 0.25 * 2);
});

import { voiceCues } from "../lib/ludoVoice";
it("distinguishes a capture from being sent back", () => {
  const s = startSolo("Ludo");
  s.board.last = s.board.die = 1;
  s.board.pieces[0] = 14;
  s.board.pieces[4] = 2;
  const end = playSolo(s, "0");
  expect(voiceCues(s, end)).toEqual(["capture"]);
  expect(voiceCues({ ...s, seat: 1 }, { ...end, seat: 1 })).toEqual([
    "back",
    "turn",
  ]);
});
it("recognizes coming out, the home lane and finishing", () => {
  const s = startSolo("Ludo");
  s.board.last = s.board.die = 6;
  expect(voiceCues(s, playSolo(s, "0"))).toEqual(["exit"]);
  s.board.pieces[0] = 45;
  expect(voiceCues(s, playSolo(s, "0"))).toEqual(["lane"]);
  s.board.pieces.fill(56);
  s.board.pieces[0] = 50;
  expect(voiceCues(s, playSolo(s, "0"))).toEqual(["home", "win"]);
});
