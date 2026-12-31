import { it, expect } from "vitest";
import { advance, race, tracks } from "../lib/rally";
for (const [level, track] of tracks.entries())
  for (const bike of [false, true]) {
    it("clears " + track.name + " by " + (bike ? "bike" : "car"), () => {
      const r = race(level, bike);
      for (let i = 0; i < 3000 && !r.result; i++) {
        const next = r.items.find((x) => !x.rock && x.at > r.distance);
        if (next && next.at - r.distance < 40) r.lane = next.lane;
        advance(r, 1 / 60, false);
      }
      expect(r.result).toBe("Mission complete");
      expect(r.coins).toBe(track.groups * 3);
    });
  }
it("requires both mission targets", () => {
  const slow = race(0, true),
    idle = race(3, false);
  for (let i = 0; i < 3000; i++) {
    advance(slow, 1 / 60, true);
    advance(idle, 1 / 60, false);
  }
  expect(slow.result).toBe("Time’s up");
  expect(idle.result).not.toBe("Mission complete");
});
