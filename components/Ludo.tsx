import { useEffect, useLayoutEffect, useRef, useState } from "react";
import LudoVoices from "./LudoVoices";
import { voiceStore, voiceCues, type Voices, type Cue } from "@/lib/ludoVoice";
import { Mic, Volume2, VolumeX } from "lucide-react";
import {
  ludoEvent,
  clip,
  type Effect,
  movementFrames,
  stepTime,
} from "@/lib/ludoSounds";
import { ludoIndex, movable, type Room } from "@/lib/solo";

const names = ["Red", "Blue", "Yellow", "Green"];
const colors = ["#ef2426", "#0873df", "#ffce28", "#09a141"];
const quarter = [
  [1, 6],
  [2, 6],
  [3, 6],
  [4, 6],
  [5, 6],
  [6, 5],
  [6, 4],
  [6, 3],
  [6, 2],
  [6, 1],
  [6, 0],
  [7, 0],
  [8, 0],
];
function rotate(x: number, y: number, n: number) {
  for (let i = 0; i < n; i++) [x, y] = [14 - y, x];
  return [x * 30 + 15, y * 30 + 15];
}
export function position(
  side: number,
  token: number,
  p: number,
  finish: number,
) {
  if (p < 0)
    return rotate(1.5 + 2 * (token % 2), 1.5 + 2 * Math.floor(token / 2), side);
  if (p === finish)
    return rotate(
      5.95 + 0.34 * (token % 2),
      6.73 + 0.54 * Math.floor(token / 2),
      side,
    );
  if (p >= finish - 5) return rotate(6 + p - finish, 7, side);
  const k = ludoIndex(side, p);
  const [x, y] = quarter[k % 13];
  return rotate(x, y, Math.floor(k / 13));
}
const star = "0,-9 2.6,-3 9,-3 4,1 6,8 0,4 -6,8 -4,1 -9,-3 -2.6,-3";
export default function Ludo({
  room,
  can,
  move,
  account,
  editingVoice,
  animating,
}: {
  account: string;
  editingVoice: (on: boolean) => void;
  animating: (active: boolean) => void;
  room: Room;
  can: boolean;
  move: (v: string) => void;
}) {
  const { die, last } = room.board;
  const [frame, showFrame] = useState<number[] | null>(null);
  const pieces = frame ?? room.board.pieces;
  // Friend rooms retain their original server-side 52-step circuit.
  const finish = room.id === "solo" ? 56 : 57;
  const side = (i: number) => (i * 16) / pieces.length;
  const mine = side(room.seat),
    current = side(room.turn);
  const player = useRef<HTMLAudioElement | null>(null);
  const [editing, open] = useState(false);
  const [voices, change] = useState<Voices>({});
  const recording = useRef(false);
  const speech = useRef<HTMLAudioElement | null>(null);
  const queue = useRef<string[]>([]);
  useEffect(() => {
    let active = true;
    voiceStore(account)
      .then((data) => {
        if (active) change(data);
      })
      .catch(() => {});
    return () => {
      active = false;
      editingVoice(false);
      speech.current?.pause();
      speech.current = null;
      queue.current = [];
    };
  }, [account, editingVoice]);
  function speak(cues: Cue[]) {
    const audio = speech.current;
    if (!audio || recording.current) return;
    const urls = cues.map((k) => voices[k]).filter((x): x is string => !!x);
    if (!urls.length) return;
    queue.current.push(...urls);
    function next() {
      if (!audio || audio !== speech.current || recording.current) return;
      const url = queue.current.shift();
      if (!url) {
        audio.onended = null;
        return;
      }
      audio.onended = next;
      audio.src = url;
      void Promise.resolve(audio.play()).catch(() => {
        if (speech.current === audio) {
          audio.onended = null;
          queue.current = [];
          setBlocked(true);
        }
      });
    }
    if (!audio.onended) next();
  }
  const [blocked, setBlocked] = useState(false);
  const request = useRef(0);
  const [muted, mute] = useState(() => {
    try {
      return localStorage.getItem("ludo.mute") === "1";
    } catch {
      return false;
    }
  });
  const previous = useRef(room);
  const dieRef = useRef<SVGSVGElement>(null);
  const [rolling, spin] = useState(0);
  function sound(effect: Effect) {
    const audio = player.current;
    if (!audio || recording.current) return;
    const id = ++request.current;
    audio.src = clip(effect);
    void Promise.resolve(audio.play())
      .then(() => {
        if (id === request.current) setBlocked(false);
      })
      .catch(() => {
        if (id === request.current) setBlocked(true);
      });
  }
  function unlock() {
    if (!player.current) player.current = new Audio();
    if (!speech.current) {
      const audio = (speech.current = new Audio());
      audio.src = clip("move");
      audio.volume = 0;
      void Promise.resolve(audio.play())
        .then(() => {
          if (!audio.onended) audio.pause();
          audio.volume = 1;
        })
        .catch(() => {
          audio.volume = 1;
        });
    }
    sound("move");
  }
  function silence() {
    request.current++;
    player.current?.pause();
    player.current = null;
    speech.current?.pause();
    speech.current = null;
    queue.current = [];
    setBlocked(false);
  }
  useEffect(
    () => () => {
      request.current++;
      player.current?.pause();
      player.current = null;
    },
    [],
  );
  useLayoutEffect(() => {
    const prior = previous.current;
    const event = ludoEvent(prior, room);
    previous.current = room;
    spin(0);
    showFrame(null);
    if (!event) return;
    const cues = voiceCues(prior, room);
    if (event !== "roll") {
      const frames = movementFrames(prior.board.pieces, room.board.pieces);
      if (!frames.length) return;
      animating(true);
      const mover = room.board.pieces.findIndex(
        (p, i) => p > prior.board.pieces[i],
      );
      if (prior.board.pieces[mover] >= 0)
        speak([Math.floor(mover / 4) === room.seat ? "move" : "rivalMove"]);
      showFrame(prior.board.pieces);
      const timers = frames.map((piecePositions, i) =>
        setTimeout(
          () => {
            showFrame(piecePositions);
            sound("move");
          },
          80 + i * stepTime,
        ),
      );
      timers.push(
        setTimeout(
          () => {
            speak(cues);
            if (
              event === "capture" &&
              !cues.some((c) => voices[c] && (c === "capture" || c === "back"))
            )
              sound(event);
            if (event === "win" && !voices.win && !voices.loss) sound(event);
            showFrame(null);
            animating(false);
          },
          80 + frames.length * stepTime,
        ),
      );
      return () => {
        timers.forEach(clearTimeout);
        animating(false);
      };
    }
    animating(true);
    sound("roll");
    if (prior.turn === room.seat) speak(["roll"]);
    const reduced = window.matchMedia?.(
      "(prefers-reduced-motion: reduce)",
    )?.matches;
    const animation = reduced
      ? undefined
      : dieRef.current?.animate?.(
          [
            { transform: "rotate(0)" },
            {
              transform: "translateY(-12px) rotate(190deg) scale(1.14)",
              offset: 0.42,
            },
            { transform: "rotate(352deg)", offset: 0.78 },
            { transform: "translateY(-3px) rotate(366deg)", offset: 0.9 },
            { transform: "rotate(360deg)" },
          ],
          { duration: 540, easing: "ease-out" },
        );
    spin(reduced ? -1 : 1);
    const interval = reduced
      ? undefined
      : setInterval(() => spin((n) => (n % 6) + 1), 65);
    const end = setTimeout(() => {
      clearInterval(interval);
      spin(0);
      animating(false);
      speak(cues);
      if (last === 6 && !cues.some((c) => voices[c])) sound("six");
    }, 540);
    return () => {
      clearTimeout(end);
      clearInterval(interval);
      animation?.cancel();
      animating(false);
    };
  }, [room.id, room.rev]);
  const live = !frame && !rolling && can && room.status === "playing";
  const enabled = (i: number) =>
    live &&
    !!die &&
    Math.floor(i / 4) === room.seat &&
    movable(pieces[i], die, finish);
  const coords = pieces.map((p, i) =>
    position(side(Math.floor(i / 4)), i % 4, p, finish),
  );
  const status =
    room.status === "won"
      ? room.turn === room.seat
        ? "You win!"
        : names[current] + " wins!"
      : live
        ? die
          ? "Choose a token"
          : "Your turn"
        : names[current] + "’s turn";
  return (
    <div
      className="space-y-3 select-none"
      onClickCapture={() => {
        if (!muted && !player.current) unlock();
      }}
    >
      <div className="flex items-center justify-between font-semibold text-sm">
        <span role="status" className="flex gap-2 items-center">
          <span
            className="rounded-full size-3"
            style={{ background: colors[current] }}
          />
          {rolling ? "Rolling…" : frame ? "Moving…" : status}
        </span>
        <button
          className="ml-auto mr-2 inline-flex gap-1 items-center rounded-xl px-2 py-2 bg-zinc-500/10"
          onClick={() => {
            recording.current = true;
            player.current?.pause();
            speech.current?.pause();
            if (speech.current) speech.current.onended = null;
            queue.current = [];
            open(true);
            editingVoice(true);
          }}
        >
          <Mic size={16} />
          Voices
        </button>
        {editing && (
          <LudoVoices
            account={account}
            voices={voices}
            change={change}
            close={() => {
              recording.current = false;
              open(false);
              editingVoice(false);
            }}
          />
        )}
        <button
          className="p-2 rounded-full bg-zinc-500/10"
          aria-label={muted || blocked ? "Enable sound" : "Mute sound"}
          onClick={() => {
            if (muted || blocked) unlock();
            else silence();
            mute(!muted && !blocked);
            try {
              localStorage.setItem("ludo.mute", muted || blocked ? "0" : "1");
            } catch {}
          }}
        >
          {blocked ? (
            "Tap for sound"
          ) : muted ? (
            <VolumeX size={20} />
          ) : (
            <Volume2 size={20} />
          )}
        </button>
      </div>
      <svg
        viewBox="-6 -6 462 462"
        className="w-full mx-auto max-w-[min(95vw,55dvh)]"
        aria-label="Ludo board"
      >
        <defs>
          <clipPath id="corners">
            <rect width="450" height="450" rx="65" />
          </clipPath>
          <linearGradient id="gold" x2="1" y2="1">
            <stop stopColor="#ab6724" />
            <stop offset=".25" stopColor="#fff0a2" />
            <stop offset=".6" stopColor="#eda736" />
            <stop offset="1" stopColor="#fff2a9" />
          </linearGradient>
        </defs>
        <rect
          x="-6"
          y="-6"
          width="462"
          height="462"
          rx="71"
          fill="url(#gold)"
        />
        <g clipPath="url(#corners)">
          <rect width="450" height="450" fill="#fffefa" />
          {colors.map((color, i) => (
            <g key={i} transform={`rotate(${i * 90} 225 225)`}>
              <rect width="180" height="180" fill={color} />
              <rect
                x="22"
                y="22"
                width="136"
                height="136"
                rx="32"
                stroke="white"
                strokeWidth="3"
                fill="none"
              />
              <rect
                x="29"
                y="29"
                width="122"
                height="122"
                rx="26"
                fill="white"
              />
              {[0, 1, 2, 3].map((k) => (
                <circle
                  key={k}
                  cx={60 + (k % 2) * 60}
                  cy={60 + Math.floor(k / 2) * 60}
                  r="17"
                  fill={color}
                  opacity=".18"
                />
              ))}
              {Array.from({ length: 18 }, (_, j) => {
                const x = j % 6,
                  y = Math.floor(j / 6);
                const safe = (x === 1 && y === 0) || (x === 2 && y === 2);
                return (
                  <g key={j} transform={`translate(${x * 30} ${180 + y * 30})`}>
                    <rect
                      width="30"
                      height="30"
                      stroke="#182338"
                      strokeWidth="1"
                      fill={
                        (y === 1 && x > 0) || (safe && y === 0)
                          ? color
                          : "#fffefa"
                      }
                    />
                    {safe && (
                      <g transform="translate(15 15)">
                        <circle r="11" fill={y === 0 ? "white" : color} />
                        <polygon
                          points={star}
                          fill={y === 0 ? color : "white"}
                        />
                      </g>
                    )}
                  </g>
                );
              })}
              <polygon
                points="180,180 225,225 180,270"
                stroke="#182338"
                fill={color}
              />
            </g>
          ))}
          <g
            transform={`translate(${mine === 0 || mine === 3 ? 90 : 360} ${mine < 2 ? 90 : 360})`}
            pointerEvents="none"
          >
            <rect
              x="-34"
              y="-12"
              width="68"
              height="24"
              rx="12"
              fill={colors[mine]}
            />
            <rect
              x="-34"
              y="-12"
              width="68"
              height="24"
              rx="12"
              fill="#12172f"
              opacity={mine === 2 ? 0.65 : 0.32}
            />
            <text
              fill="white"
              textAnchor="middle"
              fontSize="17"
              fontWeight="900"
              letterSpacing="2"
              y="6"
            >
              YOU
            </text>
          </g>
          {coords.map(([x, y], i) => {
            const team = side(Math.floor(i / 4)),
              color = colors[team];
            const stack = coords.flatMap(([a, b], j) =>
              a === x && b === y ? [j] : [],
            );
            const n = stack.indexOf(i),
              cols = Math.ceil(Math.sqrt(stack.length));
            const scale =
              pieces[i] === finish ? 0.33 : pieces[i] < 0 ? 1.32 : 1 / cols;
            const shift = 26 / cols;
            return (
              <g
                key={i}
                data-token={i}
                data-position={pieces[i]}
                transform={`translate(${x + ((n % cols) - (cols - 1) / 2) * shift} ${y + (Math.floor(n / cols) - (Math.ceil(stack.length / cols) - 1) / 2) * shift}) scale(${scale})`}
                style={{ cursor: enabled(i) ? "pointer" : "default" }}
                onClick={() => {
                  if (enabled(i)) move(String(i % 4));
                }}
              >
                {enabled(i) && (
                  <circle
                    r="14"
                    stroke="#181846"
                    strokeWidth="2"
                    fill="white"
                  />
                )}
                <circle cy="1" r="12" fill="#151529" opacity=".5" />
                <circle
                  cy="-1"
                  r="11.5"
                  fill={color}
                  stroke="#fff"
                  strokeWidth="1.5"
                />
                <circle
                  cy="-1"
                  r="9"
                  stroke="#0002"
                  strokeWidth="1.5"
                  fill="none"
                />
                <text
                  y="3.5"
                  fill={team === 2 ? "#312000" : "white"}
                  fontWeight="bold"
                  textAnchor="middle"
                  fontSize="13"
                >
                  {(i % 4) + 1}
                </text>
              </g>
            );
          })}
        </g>
      </svg>
      <div className="flex items-center gap-3">
        <svg
          ref={dieRef}
          viewBox="0 0 52 52"
          width="52"
          height="52"
          role="img"
          aria-label={rolling ? "Rolling die" : "Last roll " + (last || "none")}
        >
          <rect x="1" y="3" width="50" height="49" rx="12" fill="#9594bf" />
          <rect
            x="1"
            y="1"
            width="50"
            height="47"
            rx="12"
            fill="#fff"
            stroke="#c4c4e2"
          />
          {rolling < 0 ? (
            <text
              x="26"
              y="33"
              fill="#4234ba"
              textAnchor="middle"
              fontSize="26"
            >
              …
            </text>
          ) : (
            [
              [],
              [4],
              [0, 8],
              [0, 4, 8],
              [0, 2, 6, 8],
              [0, 2, 4, 6, 8],
              [0, 2, 3, 5, 6, 8],
            ][rolling || last || 5].map((p) => (
              <circle
                key={p}
                cx={13 + (p % 3) * 13}
                cy={12 + Math.floor(p / 3) * 12}
                r="4.3"
                fill={last || rolling ? "#312688" : "#b5b4ce"}
              />
            ))
          )}
        </svg>
        <button
          className="flex-1 bg-indigo-600 text-white rounded-xl font-semibold py-3 disabled:opacity-60"
          disabled={!live || !!die}
          onClick={() => move("roll")}
        >
          {rolling ? "Rolling…" : die ? "Rolled " + die : "Roll die"}
        </button>
      </div>
      <div className="grid grid-cols-4 gap-2">
        {pieces.slice(room.seat * 4, room.seat * 4 + 4).map((p, i) => (
          <button
            className="rounded-xl py-2 text-sm bg-indigo-600 text-white disabled:bg-zinc-500/10 disabled:text-inherit"
            key={i}
            disabled={!enabled(room.seat * 4 + i)}
            onClick={() => move(String(i))}
          >
            <b>#{i + 1}</b>
            <span className="block text-xs">
              {p < 0 ? "Base" : p === finish ? "Home" : finish - p + " left"}
            </span>
          </button>
        ))}
      </div>
      <details className="text-sm">
        <summary>How to play</summary>
        <p>
          Roll a six to leave base or move six and roll again. Tap a highlighted
          piece or its number. Follow the track clockwise. Stars are safe.
          Landing on opponents elsewhere sends them back to base. Bring all four
          pieces into the center by exact roll.
        </p>
      </details>
    </div>
  );
}
