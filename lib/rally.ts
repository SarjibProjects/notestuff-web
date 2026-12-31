export const tracks = [
  { name: "Pine Ridge", goal: 9, limit: 31, groups: 8 },
  { name: "Emerald Jungle", goal: 15, limit: 34, groups: 10 },
  { name: "Sunset Pass", goal: 21, limit: 37, groups: 12 },
  { name: "Monsoon Forest", goal: 27, limit: 40, groups: 14 },
];
export function race(level: number, bike: boolean) {
  const track = tracks[level],
    spacing = 78 - level * 3;
  const items: { at: number; lane: number; rock: boolean; hit: boolean }[] = [];
  let lane = 0;
  for (let i = 0; i < track.groups; i++) {
    if (i)
      lane =
        ((lane +
          1 +
          ((i * 7 + level * 3 + Math.floor(i / 3)) % 5 < 2 ? 1 : 0) +
          1) %
          3) -
        1;
    const at = 60 + i * spacing;
    for (let j = 0; j < 3; j++)
      items.push({ at: at + j * 10, lane, rock: false, hit: false });
    items.push({
      at: at + 10,
      lane: ((lane + 2 + (i % 2)) % 3) - 1,
      rock: true,
      hit: false,
    });
  }
  return {
    level,
    bike,
    track,
    items,
    length: track.groups * spacing + 54,
    distance: 0,
    elapsed: 0,
    speed: 0,
    coins: 0,
    lane: 0,
    x: 0,
    flash: 0,
    glow: 0,
    result: "",
  };
}
export type Race = ReturnType<typeof race>;
export function advance(r: Race, seconds: number, brake: boolean) {
  if (r.result) return;
  const dt = Math.min(seconds, r.track.limit - r.elapsed);
  r.elapsed += dt;
  r.flash = Math.max(0, r.flash - dt);
  r.glow = Math.max(0, r.glow - dt);
  const dx = (r.bike ? 6 : 4) * dt;
  r.x += Math.max(-dx, Math.min(dx, r.lane - r.x));
  const hill = Math.sin(r.distance / 45);
  const max = brake ? 12 : (r.bike ? 34 : 33) - hill * 3;
  r.speed += Math.max(
    -30 * dt,
    Math.min((r.bike ? 14 : 12) * dt, max - r.speed),
  );
  const prev = r.distance;
  r.distance = Math.min(r.length, prev + r.speed * dt);
  for (const item of r.items) {
    if (
      item.at <= prev ||
      item.at > r.distance ||
      Math.abs(r.x - item.lane) > 0.48
    )
      continue;
    item.hit = true;
    if (item.rock) {
      r.speed *= r.bike ? 0.25 : 0.55;
      r.flash = 0.4;
    } else {
      r.coins++;
      r.glow = 0.24;
    }
  }
  if (r.distance >= r.length)
    r.result =
      r.coins >= r.track.goal ? "Mission complete" : "More coins needed";
  else if (r.elapsed >= r.track.limit) r.result = "Time’s up";
}
