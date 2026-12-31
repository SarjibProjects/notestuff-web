"use client";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Bike,
  Car,
  Pause,
  Coins,
  Timer,
} from "lucide-react";
import { race, tracks, advance } from "@/lib/rally";
import { paint } from "@/lib/rallyArt";
const key = "notestuff.ridgeRun.completed";
const control =
  "rounded-xl bg-zinc-500/15 min-h-12 flex items-center justify-center gap-2 text-sm font-semibold active:bg-indigo-500/30 disabled:opacity-40 touch-none select-none";
export default function Rally() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [done, save] = useState(() => {
    try {
      return Math.max(
        0,
        Math.min(tracks.length, Number(localStorage.getItem(key)) || 0),
      );
    } catch {
      return 0;
    }
  });
  const [level, select] = useState(Math.min(done, tracks.length - 1)),
    [bike, choose] = useState(true);
  const [phase, set] = useState<"ready" | "go" | "pause" | "end">("ready");
  const state = useRef(race(level, bike)),
    brake = useRef(false);
  const [, tick] = useState(0);
  const r = state.current;
  function reset(next = level, vehicle = bike, run = false) {
    state.current = race(next, vehicle);
    select(next);
    choose(vehicle);
    set(run ? "go" : "ready");
    tick((t) => t + 1);
  }
  function shift(dir: number) {
    r.lane = Math.max(-1, Math.min(1, r.lane + dir));
  }
  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    paint(ctx, r);
    if (phase !== "go") return;
    let frame = 0,
      last = performance.now(),
      hud = 0;
    function loop(now: number) {
      let dt = Math.min(0.2, (now - last) / 1000);
      last = now;
      while (dt > 0) {
        const part = Math.min(dt, 1 / 60);
        advance(r, part, brake.current);
        dt -= part;
      }
      paint(ctx!, r);
      if (r.result) {
        if (r.result === "Mission complete") {
          const count = Math.max(done, r.level + 1);
          save(count);
          try {
            localStorage.setItem(key, String(count));
          } catch {}
        }
        set("end");
        return;
      }
      if (now - hud > 70) {
        tick((t) => t + 1);
        hud = now;
      }
      frame = requestAnimationFrame(loop);
    }
    const pause = () => set("pause");
    function down(e: KeyboardEvent) {
      if (
        !["ArrowLeft", "ArrowRight", "ArrowDown", "a", "d", "s", "p"].includes(
          e.key,
        )
      )
        return;
      e.preventDefault();
      if (e.repeat) return;
      if (e.key === "p") pause();
      else if (e.key === "ArrowDown" || e.key === "s") brake.current = true;
      else shift(e.key === "ArrowLeft" || e.key === "a" ? -1 : 1);
    }
    const up = (e: KeyboardEvent) => {
      if (e.key === "ArrowDown" || e.key === "s") brake.current = false;
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", pause);
    frame = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(frame);
      brake.current = false;
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", pause);
    };
  }, [phase, r, done]);
  const won = r.result === "Mission complete";
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between text-sm font-bold">
        <span>
          {level + 1} · {r.track.name}
        </span>
        <span className="flex gap-1 items-center">
          <Coins size={17} className="text-amber-500" />
          {r.coins}/{r.track.goal}
        </span>
        <span className="flex gap-1 items-center">
          <Timer size={16} />
          {Math.ceil(r.track.limit - r.elapsed)}s
        </span>
      </div>
      <div
        className="relative mx-auto rounded-2xl overflow-hidden bg-slate-800"
        style={{
          width:
            phase === "ready"
              ? "min(100%, max(155px, 83dvh - 335px))"
              : "min(100%, max(200px, 83dvh - 210px))",
        }}
      >
        <canvas
          ref={canvas}
          width={800}
          height={960}
          className="w-full block"
          aria-label="Three-lane race track"
        />
        <div className="absolute bottom-0 left-0 w-full px-3 pb-3 text-white text-sm font-semibold bg-gradient-to-t from-black/80 to-transparent">
          <div className="flex justify-between">
            <span>{Math.round(r.speed * 3.6)} km/h</span>
            <span>
              {Math.floor(r.distance)} / {r.length} m
            </span>
          </div>
          <div className="mt-1 bg-white/30 rounded-full overflow-hidden">
            <div
              className="h-1.5 bg-yellow-300"
              style={{ width: (r.distance / r.length) * 100 + "%" }}
            />
          </div>
        </div>
        {phase === "go" && (
          <button
            aria-label="Pause race"
            className="absolute top-2 right-2 p-3 rounded-xl bg-black/50 text-white"
            onClick={() => set("pause")}
          >
            <Pause size={18} />
          </button>
        )}
        {(phase === "pause" || phase === "end") && (
          <div className="absolute inset-0 bg-slate-950/75 text-white flex flex-col items-center justify-center gap-3">
            <h2 className="font-bold text-xl">
              {phase === "pause"
                ? "Paused"
                : won && level === 3
                  ? "All tracks cleared!"
                  : r.result}
            </h2>
            <p>
              {r.coins} coins · {r.elapsed.toFixed(1)} s
            </p>
            {phase === "pause" && (
              <button
                className="bg-white text-black rounded-xl px-6 py-3"
                onClick={() => set("go")}
              >
                Resume
              </button>
            )}
            {won && level < 3 && (
              <button
                className="bg-white text-black rounded-xl px-6 py-3"
                onClick={() => reset(level + 1)}
              >
                Next level
              </button>
            )}
            <div className="flex gap-4">
              <button className="py-3" onClick={() => reset(level, bike, true)}>
                Restart
              </button>
              <button onClick={() => reset()}>Garage</button>
            </div>
          </div>
        )}
      </div>
      {phase === "ready" ? (
        <>
          <div className="grid grid-cols-2 gap-2">
            {[true, false].map((v) => (
              <button
                key={String(v)}
                aria-pressed={bike === v}
                className={control + " aria-pressed:ring-2 ring-indigo-500"}
                onClick={() => reset(level, v)}
              >
                {v ? (
                  <>
                    <Bike />
                    Bike
                  </>
                ) : (
                  <>
                    <Car />
                    Car
                  </>
                )}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-4 gap-2">
            {tracks.map((track, i) => (
              <button
                key={i}
                title={track.name}
                disabled={i > done}
                className={
                  control +
                  " aria-pressed:text-indigo-600 dark:aria-pressed:text-indigo-300"
                }
                aria-pressed={level === i}
                onClick={() => reset(i)}
              >
                Lv {i + 1}
                {i < done ? " ✓" : i > done ? " 🔒" : ""}
              </button>
            ))}
          </div>
          <p className="text-sm">
            Collect {r.track.goal} coins and finish in {r.track.limit} seconds.{" "}
            {bike
              ? "Bikes change lanes faster."
              : "Cars lose less speed at barriers."}
          </p>
          <button
            className="w-full rounded-xl bg-indigo-600 text-white font-semibold py-3"
            onClick={() => set("go")}
          >
            Start race
          </button>
        </>
      ) : (
        phase === "go" && (
          <>
            <div className="grid grid-cols-3 gap-2">
              <button
                aria-label="Steer left"
                className={control}
                onClick={() => shift(-1)}
              >
                <ArrowLeft />
              </button>
              <button
                className={control}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  brake.current = true;
                }}
                onLostPointerCapture={() => (brake.current = false)}
                onPointerUp={() => (brake.current = false)}
                onPointerCancel={() => (brake.current = false)}
              >
                Brake
              </button>
              <button
                aria-label="Steer right"
                className={control}
                onClick={() => shift(1)}
              >
                <ArrowRight />
              </button>
            </div>
            <p className="text-xs text-center">
              Auto acceleration · Tap arrows or use ← → · Hold Brake or ↓
            </p>
          </>
        )
      )}
    </section>
  );
}
