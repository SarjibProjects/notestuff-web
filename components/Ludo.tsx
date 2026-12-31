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
}: {
  room: Room;
  can: boolean;
  move: (v: string) => void;
}) {
  const { pieces, die, last } = room.board;
  // Friend rooms retain their original server-side 52-step circuit.
  const finish = room.id === "solo" ? 56 : 57;
  const side = (i: number) => (i * 16) / pieces.length;
  const mine = side(room.seat),
    current = side(room.turn);
  const live = can && room.status === "playing";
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
    <div className="space-y-3 select-none">
      <div className="flex items-center justify-between font-semibold text-sm">
        <span role="status" className="flex gap-2 items-center">
          <span
            className="rounded-full size-3"
            style={{ background: colors[current] }}
          />
          {status}
        </span>
        <span>You · {names[mine]}</span>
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
        <span
          className="text-4xl leading-none"
          aria-label={"Last roll " + (last || "none")}
        >
          {last ? "⚀⚁⚂⚃⚄⚅"[last - 1] : "–"}
        </span>
        <button
          className="flex-1 bg-indigo-600 text-white rounded-xl font-semibold py-3 disabled:opacity-60"
          disabled={!live || !!die}
          onClick={() => move("roll")}
        >
          {die ? "Rolled " + die : "Roll die"}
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
