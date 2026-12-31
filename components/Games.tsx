"use client";
import { useEffect, useState, useRef, useCallback } from "react";
import { Chess, type Square } from "chess.js";
import {
  ArrowLeft,
  X,
  Grid3X3,
  Crown,
  Dices,
  Club,
  Gamepad2,
} from "lucide-react";
import Ludo from "./Ludo";
import Rally from "./Rally";
import { supabase, isDemo } from "@/lib/supabase";
import { useBack } from "@/lib/useBack";
import { confirmAction } from "./AppDialog";

const games = ["Tic-tac-toe", "Chess", "Ludo", "Marriage"];
const icons = [Grid3X3, Crown, Dices, Club];
const colors = [
  "bg-indigo-100 text-indigo-800",
  "bg-amber-100 text-amber-900",
  "bg-teal-100 text-teal-900",
  "bg-rose-100 text-rose-900",
];
import {
  type Room,
  type Solo,
  startSolo,
  computerChoice,
  playSolo,
} from "@/lib/solo";
type Play = { room: Room; move: (s: string) => void; can: boolean };
const primary =
  "rounded-xl px-4 py-3 text-sm font-semibold text-white bg-indigo-600 disabled:opacity-50";
const button =
  "rounded-xl px-3 py-2 font-medium text-sm bg-zinc-500/10 disabled:opacity-50";
const card =
  "rounded-2xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-3";
export default function Games({
  close,
  account = "demo",
}: {
  close: () => void;
  account?: string;
}) {
  const [rooms, setRooms] = useState<Room[]>([]),
    [friends, setFriends] = useState<{ person: string; username: string }[]>(
      [],
    );
  const [game, pick] = useState(""),
    [peer, choose] = useState(""),
    [id, join] = useState("");
  const [busy, setBusy] = useState(false),
    [error, warn] = useState(""),
    [offline, disconnect] = useState(false);
  const sequence = useRef(0);
  const [recording, editingVoice] = useState(false);
  const [ludoAnimating, animateLudo] = useState(false);
  const [solo, setSolo] = useState<Solo | null>(null);
  const [computerFirst, first] = useState(false),
    [fourPlayers, four] = useState(true);
  const local = id === "solo" || game === "Ridge Run";
  const room = id === "solo" ? solo : rooms.find((g) => g.id === id);
  const resume =
    solo?.kind === game &&
    solo.status === "playing" &&
    (game !== "Tic-tac-toe" || solo.seat === Number(computerFirst)) &&
    (game !== "Ludo" || (solo.board.pieces.length === 16) === fourPlayers);
  const back = () => {
    warn("");
    if (id) join("");
    else if (game) pick("");
    else close();
  };
  useBack(true, back, 22);
  const refresh = useCallback(async () => {
    const key = ++sequence.current;
    const { data, error } = await supabase.rpc("ns_play", { action: "list" });
    if (key !== sequence.current) return;
    disconnect(!!error);
    if (!error) setRooms(data);
  }, []);
  useEffect(() => {
    if (isDemo || local) return;
    void supabase.rpc("ns_reminder_contacts").then(({ data, error }) => {
      if (error) warn("Could not load friends.");
      else setFriends(data.filter((f: { accepted: boolean }) => f.accepted));
    });
    void refresh();
    const timer = setInterval(
      () => {
        if (!document.hidden) void refresh();
      },
      id ? 2400 : 8000,
    );
    return () => clearInterval(timer);
  }, [refresh, id, local]);
  async function send(action: string, g?: Room, arg = "") {
    if (busy) return;
    setBusy(true);
    warn("");
    try {
      const { data, error } = await supabase.rpc("ns_play", {
        action,
        room: g?.id,
        peer: peer || undefined,
        game: game || undefined,
        version: g?.rev,
        arg,
      });
      if (error)
        warn(
          error.code === "23505"
            ? "You already have this game together. Open it below."
            : error.message,
        );
      else {
        join(action === "close" ? "" : data);
        pick("");
        choose("");
      }
      await refresh();
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    if (
      id !== "solo" ||
      !solo ||
      solo.status !== "playing" ||
      recording ||
      ludoAnimating ||
      solo.turn === solo.seat
    )
      return;
    const timer = setTimeout(
      () => setSolo(playSolo(solo, computerChoice(solo))),
      solo.kind === "Ludo" ? (solo.board.die ? 1450 : 1800) : 550,
    );
    return () => clearTimeout(timer);
  }, [id, solo, ludoAnimating, recording]);
  function start(kind: string) {
    warn("");
    setSolo(startSolo(kind, computerFirst, fourPlayers));
    join("solo");
    pick("");
    choose("");
  }
  const can =
    !!room &&
    room.status === "playing" &&
    room.turn === room.seat &&
    !busy &&
    (local || !offline);
  const props = room
    ? {
        room,
        can,
        move: (arg: string) => {
          if (!can) return;
          if (local && solo) {
            try {
              setSolo(playSolo(solo, arg));
              warn("");
            } catch (e) {
              warn((e as Error).message);
            }
          } else void send("move", room, arg);
        },
      }
    : null;
  return (
    <div
      className="fixed inset-0 z-[9999] overflow-y-auto bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-white"
      role="dialog"
      aria-modal="true"
      aria-label="Games"
    >
      <div className="mx-auto max-w-lg px-4 pb-20 space-y-4">
        <header className="flex items-center gap-3 py-4">
          <button className={button} aria-label="Back" onClick={back}>
            <ArrowLeft size={20} />
          </button>
          <h1 className="text-xl font-bold flex-1">
            {room?.kind || game || "Games"}
          </h1>
          <button className={button} aria-label="Close games" onClick={close}>
            <X size={20} />
          </button>
        </header>
        {offline && !local && (
          <p role="alert">Connection lost. Reconnecting…</p>
        )}
        {error && (
          <p role="alert" className="text-rose-600 dark:text-rose-300">
            {error}
          </p>
        )}
        {game === "Ridge Run" ? (
          <Rally />
        ) : id && !room ? (
          <p>This invitation or game is no longer available.</p>
        ) : room && props ? (
          <div className="space-y-4">
            <p className="text-sm text-zinc-500 dark:text-zinc-300 break-all">
              {local
                ? room.kind === "Ludo" && room.board.pieces.length === 16
                  ? "Playing against three computers"
                  : "Playing against the computer"
                : "Playing with @" + room.username}
            </p>
            {room.status === "pending" ? (
              room.seat === 0 ? (
                <p>
                  Invitation sent. Waiting for your friend to accept in Games.
                </p>
              ) : (
                <button
                  className={primary}
                  disabled={busy}
                  onClick={() => send("accept", room)}
                >
                  Accept invitation
                </button>
              )
            ) : room.kind === "Chess" ? (
              <ChessBoard key={room.rev} {...props} />
            ) : room.kind === "Tic-tac-toe" ? (
              <Tic {...props} />
            ) : room.kind === "Ludo" ? (
              <Ludo
                {...props}
                account={account}
                editingVoice={editingVoice}
                animating={animateLudo}
              />
            ) : (
              <Marriage key={room.rev} {...props} />
            )}
            {local ? (
              <button
                className={button}
                onClick={async () => {
                  if (
                    room.status !== "playing" ||
                    (await confirmAction(
                      "Start over and discard this game?",
                      "Restart",
                    ))
                  )
                    start(room.kind);
                }}
              >
                {room.status === "playing" ? "Restart" : "Play again"}
              </button>
            ) : (
              <button
                className="text-sm py-3 text-rose-600 dark:text-rose-300"
                disabled={busy}
                onClick={async () => {
                  if (
                    await confirmAction(
                      "Close this room for both players?",
                      "Close room",
                    )
                  )
                    void send("close", room);
                }}
              >
                {room.status === "pending"
                  ? room.seat
                    ? "Decline invitation"
                    : "Cancel invitation"
                  : "Close room"}
              </button>
            )}
          </div>
        ) : (
          <>
            {solo && solo.kind !== game && (
              <button className={button} onClick={() => join("solo")}>
                Resume {solo.kind} · Computer
              </button>
            )}
            {!game ? (
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => pick("Ridge Run")}
                  className="col-span-2 text-left rounded-2xl bg-gradient-to-br from-teal-800 to-slate-900 text-white p-4"
                >
                  <span className="text-xs font-bold tracking-widest text-teal-200">
                    SOLO RACING
                  </span>
                  <strong className="block text-xl mt-1">Ridge Run →</strong>
                  <span className="text-sm">
                    Bike or car · Four mountain and jungle tracks
                  </span>
                </button>
                {games.map((name, i) => {
                  const Icon = icons[i];
                  return (
                    <button
                      key={name}
                      onClick={() => pick(name)}
                      className={card + " text-left hover:border-indigo-500"}
                    >
                      <span
                        className={
                          "grid place-items-center rounded-xl size-11 mb-3 " +
                          colors[i]
                        }
                      >
                        <Icon />
                      </span>
                      <strong>{name}</strong>
                      <p className="text-xs opacity-75 mt-1">
                        {
                          [
                            "Three in a row",
                            "Classic chess",
                            "Race four tokens",
                            "21-card Nepali",
                          ][i]
                        }
                      </p>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className={card + " space-y-3"}>
                {(game === "Tic-tac-toe" || game === "Ludo") && (
                  <fieldset>
                    <legend className="mb-2 font-semibold">
                      {game === "Ludo"
                        ? "Computer opponents"
                        : "Who starts as X?"}
                    </legend>
                    <div className="grid grid-cols-2 gap-2">
                      {(game === "Ludo"
                        ? ["One", "Three"]
                        : ["You", "Computer"]
                      ).map((label, i) => (
                        <button
                          key={label}
                          aria-pressed={
                            (game === "Ludo" ? fourPlayers : computerFirst) ===
                            Boolean(i)
                          }
                          className={
                            button + " aria-pressed:ring-2 ring-indigo-500"
                          }
                          onClick={() =>
                            game === "Ludo" ? four(!!i) : first(!!i)
                          }
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </fieldset>
                )}
                <button
                  className={primary + " w-full"}
                  onClick={() => {
                    if (resume) join("solo");
                    else start(game);
                  }}
                >
                  {resume ? "Resume against computer" : "Play against computer"}
                </button>
                <h2 className="font-semibold border-t border-zinc-500/20 pt-3">
                  Invite a friend
                </h2>
                {friends.length ? (
                  <>
                    <select
                      aria-label="Friend"
                      className={button + " w-full dark:bg-zinc-800"}
                      value={peer}
                      onChange={(e) => choose(e.target.value)}
                    >
                      <option value="">Choose a friend</option>
                      {friends.map((f) => (
                        <option key={f.person} value={f.person}>
                          @{f.username}
                        </option>
                      ))}
                    </select>
                    <button
                      disabled={!peer || busy}
                      className={primary}
                      onClick={() => send("invite")}
                    >
                      Send invitation
                    </button>
                  </>
                ) : (
                  <p className="text-sm">
                    {isDemo
                      ? "Sign in to invite friends."
                      : "Add a friend in Social to play together."}
                  </p>
                )}
              </div>
            )}
            <h2 className="flex gap-2 items-center font-semibold">
              <Gamepad2 size={18} />
              Invitations & games
            </h2>
            {!rooms.length && (
              <p className="text-sm opacity-70">
                New invitations will appear here.
              </p>
            )}
            {rooms.map((g) => (
              <button
                key={g.id}
                className={card + " w-full flex gap-2 text-left items-center"}
                onClick={() => {
                  join(g.id);
                  warn("");
                  pick("");
                }}
              >
                <span className="flex-1 min-w-0 truncate">
                  <b>{g.kind}</b>
                  <br />@{g.username}
                </span>
                <span className="text-sm font-semibold text-indigo-600 dark:text-indigo-300">
                  {g.status === "pending"
                    ? g.seat
                      ? "Respond"
                      : "Sent"
                    : g.status !== "playing"
                      ? "Result"
                      : g.board.moves
                        ? "Open"
                        : g.turn === g.seat
                          ? "Your turn"
                          : "Waiting"}
                </span>
              </button>
            ))}
          </>
        )}
      </div>
    </div>
  );
}
function Turn({ room }: { room: Room }) {
  return (
    <p className="font-semibold" role="status">
      {room.status === "draw"
        ? "Draw"
        : room.status === "won"
          ? room.turn === room.seat
            ? "You won!"
            : room.id === "solo"
              ? "Computer won"
              : "Your friend won"
          : room.turn === room.seat
            ? "Your turn"
            : room.id === "solo"
              ? "Computer is thinking…"
              : "Waiting for your friend"}
    </p>
  );
}
function Tic({ room, can, move }: Play) {
  const cells = Array(9).fill("");
  room.board.moves.forEach((m, i) => (cells[+m] = i % 2 ? "O" : "X"));
  const win = [
    [0, 1, 2],
    [3, 4, 5],
    [6, 7, 8],
    [0, 3, 6],
    [1, 4, 7],
    [2, 5, 8],
    [0, 4, 8],
    [2, 4, 6],
  ].find(
    ([a, b, c]) => cells[a] && cells[a] === cells[b] && cells[a] === cells[c],
  );
  return (
    <>
      <p>You play {room.seat ? "O" : "X"}</p>
      {win ? (
        <b>{cells[win[0]]} wins!</b>
      ) : cells.every(Boolean) ? (
        <b>Draw</b>
      ) : (
        <Turn room={room} />
      )}
      <div className="grid grid-cols-3 gap-2 max-w-sm mx-auto">
        {cells.map((c, i) => (
          <button
            key={i}
            aria-label={"Square " + (i + 1) + " " + c}
            disabled={!can || !!win || !!c}
            className={
              "aspect-square rounded-2xl text-5xl font-bold " +
              (win?.includes(i)
                ? "bg-teal-600 text-white"
                : c === "X"
                  ? "bg-indigo-100 text-indigo-700"
                  : c
                    ? "bg-orange-100 text-orange-700"
                    : "bg-zinc-500/15")
            }
            onClick={() => move(String(i))}
          >
            {c}
          </button>
        ))}
      </div>
    </>
  );
}
function ChessBoard({ room, can, move }: Play) {
  const [from, pick] = useState<Square>(),
    [promote, setPromotion] = useState("");
  const chess = new Chess();
  try {
    room.board.moves.forEach((m) => chess.move(m));
  } catch {
    return <p>Invalid move history. Close the room and start a new game.</p>;
  }
  const legal = from ? chess.moves({ square: from, verbose: true }) : [];
  const squares = chess
    .board()
    .flat()
    .map((piece, i) => ({
      piece,
      square: ("abcdefgh"[i % 8] + (8 - Math.floor(i / 8))) as Square,
    }));
  const over = chess.isGameOver();
  return (
    <>
      <p>
        You play {room.seat ? "Black" : "White"}{" "}
        {chess.inCheck() ? "· Check" : ""}
      </p>
      {over ? (
        <b>
          {chess.isCheckmate()
            ? room.seat === room.turn
              ? "Checkmate · You lost"
              : "Checkmate · You won"
            : "Draw"}
        </b>
      ) : (
        <Turn room={room} />
      )}
      {promote && (
        <div>
          Promote to{" "}
          {["Queen", "Rook", "Bishop", "Knight"].map((name, i) => (
            <button
              className={button}
              key={name}
              onClick={() => move(promote + "qrbn"[i])}
            >
              {name}
            </button>
          ))}
        </div>
      )}
      <div className="grid grid-cols-8 rounded-xl overflow-hidden">
        {(room.seat ? squares.reverse() : squares).map(
          ({ piece, square }, i) => {
            const target = legal.find((m) => m.to === square);
            return (
              <button
                key={square}
                aria-label={square + " " + (piece?.type || "")}
                disabled={!can || over}
                className="aspect-square relative grid place-items-center"
                style={{
                  background:
                    from === square
                      ? "#fbbf24"
                      : target
                        ? "#6ee7b7"
                        : (i + Math.floor(i / 8)) % 2
                          ? "#8a91c2"
                          : "#e8e9fa",
                  fontSize: "min(8vw,44px)",
                  color: piece?.color === "w" ? "white" : "#17182d",
                  textShadow:
                    piece?.color === "w"
                      ? "0 1px 2px #17182d,0 0 2px #17182d"
                      : "none",
                }}
                onClick={() => {
                  setPromotion("");
                  if (target && from) {
                    if (target.promotion) setPromotion(from + square);
                    else move(from + square);
                  } else
                    pick(piece?.color === chess.turn() ? square : undefined);
                }}
              >
                {piece
                  ? "♚♛♜♝♞♟"["kqrbnp".indexOf(piece.type)] + "︎"
                  : target
                    ? "·"
                    : ""}
              </button>
            );
          },
        )}
      </div>
      <p className="text-sm break-words">
        {chess.history().join(" ") || "Choose a piece to see legal moves."}
      </p>
    </>
  );
}
function face(n: number) {
  return (
    ["A", 2, 3, 4, 5, 6, 7, 8, 9, 10, "J", "Q", "K"][n % 13] +
    "♠♥♦♣"[Math.floor((n % 52) / 13)]
  );
}
function Marriage({ room, can, move }: Play) {
  const [chosen, select] = useState<number[]>([]);
  const { drawn, pile, left, groups, joker } = room.board;
  const live = can && room.status === "playing";
  const top = pile.at(-1);
  return (
    <>
      <Turn room={room} />
      <div className="grid grid-cols-2 gap-2">
        <button
          className={primary}
          disabled={!live || drawn || !left}
          onClick={() => move("deck")}
        >
          Draw · {left}
        </button>
        <button
          className={button}
          disabled={!live || drawn || top === undefined}
          onClick={() => move("pile")}
        >
          Take {top === undefined ? "—" : face(top)}
        </button>
      </div>
      <p className="text-sm">
        Maal · {face(joker)} ·{" "}
        {groups[room.seat].length < 3
          ? "Lay 3 pure groups to use wilds"
          : "Wilds active"}
      </p>
      <div className="grid grid-cols-6 gap-1">
        {[...room.hand]
          .sort((a, b) => (a % 52) - (b % 52))
          .map((n) => (
            <button
              key={n}
              aria-pressed={chosen.includes(n)}
              className={
                "rounded-lg py-3 font-bold bg-white border-2 " +
                (chosen.includes(n)
                  ? "border-indigo-500 -translate-y-1 shadow-lg "
                  : "border-zinc-200 ") +
                ([1, 2].includes(Math.floor((n % 52) / 13))
                  ? "text-rose-700"
                  : "text-zinc-900")
              }
              disabled={!live || !drawn}
              onClick={() =>
                select(
                  chosen.includes(n)
                    ? chosen.filter((x) => x !== n)
                    : chosen.length < 3
                      ? [...chosen, n]
                      : chosen,
                )
              }
            >
              {face(n)}
            </button>
          ))}
      </div>
      {live && drawn && (
        <button
          className={primary + " w-full"}
          disabled={![1, 3].includes(chosen.length)}
          onClick={() => move(chosen.join(","))}
        >
          {chosen.length === 3 ? "Lay group" : "Discard one card"}
        </button>
      )}
      {groups.map((sets, i) => (
        <p className="text-sm" key={i}>
          {i === room.seat ? "You" : room.id === "solo" ? "Computer" : "Friend"}{" "}
          · {sets.length}/7{" "}
          {sets.map((set) => set.map(face).join(" ")).join(" · ")}
        </p>
      ))}
      <details className={card}>
        <summary>Marriage · House rules</summary>
        <p className="text-sm mt-2 leading-relaxed">
          Three decks, 21 cards each. Draw, lay any complete triples, then
          discard one. Start with three same-suit runs or identical triples.
          Aces are high or low. Then use runs or equal ranks of different suits.
          Wilds are the Maal rank and its two same-suit neighbors, wrapping at
          Ace. First to lay seven groups and discard wins. No point scoring.
          Empty stock ends the hand in a draw.
        </p>
      </details>
    </>
  );
}
