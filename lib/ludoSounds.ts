import type { Room } from "./solo";

export function ludoEvent(previous: Room, current: Room) {
  if (
    previous.id !== current.id ||
    previous.rev >= current.rev ||
    !current.board.last
  )
    return null;
  const before = previous.board.pieces,
    after = current.board.pieces;
  if (after.some((p, i) => p === -1 && before[i] >= 0)) return "capture";
  if (after.some((p, i) => p !== before[i]))
    return current.status === "won" ? "win" : "move";
  return "roll";
}
type Effect = NonNullable<ReturnType<typeof ludoEvent>> | "six";

// Synthesize short cartoon effects locally, including a fluttering low buzz.
export function effectSamples(effect: Effect, rate: number) {
  const length = { roll: 0.52, move: 0.25, capture: 0.69, six: 0.3, win: 0.65 }[
    effect
  ];
  const samples = new Float32Array(Math.ceil(rate * length));
  const tau = Math.PI * 2;
  let phase = 0;
  for (let i = 0; i < samples.length; i++) {
    const t = i / rate,
      u = t / length,
      noise = Math.random() * 2 - 1;
    let v = 0;
    if (effect === "roll") {
      for (const hit of [
        0, 0.043, 0.084, 0.136, 0.2, 0.27, 0.36, 0.435, 0.48,
      ]) {
        const age = t - hit;
        if (age >= 0 && age < 0.04)
          v +=
            Math.exp(-age * 110) *
            (0.42 * Math.sin(tau * age * (490 + hit * 1300)) + 0.33 * noise);
      }
    } else if (effect === "capture") {
      const flutter = Math.sin(tau * (22 * t - 9 * t * t));
      phase += (tau * (122 - 73 * u + 21 * flutter + noise * 9)) / rate;
      v =
        (0.7 + 0.28 * flutter) *
        (0.37 * Math.tanh(4 * Math.sin(phase)) +
          0.13 * Math.sin(3 * phase) +
          0.09 * noise) *
        Math.min(1, (1 - u) * 5);
    } else {
      const bounce = effect === "move";
      const frequency = bounce
        ? 300 + 660 * Math.sin(u * 3.1) * Math.exp(-2 * u)
        : 440 + u * 900 + 80 * Math.sin(t * 52);
      phase += (tau * frequency) / rate;
      v =
        0.34 *
        Math.sin(phase) *
        Math.pow(1 - u, 1.4) *
        (bounce ? 1 : 0.76 + 0.24 * Math.cos(54 * t));
    }
    samples[i] =
      v *
      Math.min(1, i / (rate * 0.003), (samples.length - 1 - i) / (rate * 0.01));
  }
  return samples;
}

export function playEffect(ctx: AudioContext | null, effect: Effect) {
  if (!ctx || ctx.state !== "running") return;
  const samples = effectSamples(effect, ctx.sampleRate);
  const buffer = ctx.createBuffer(1, samples.length, ctx.sampleRate);
  buffer.getChannelData(0).set(samples);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.connect(ctx.destination);
  source.start();
}
