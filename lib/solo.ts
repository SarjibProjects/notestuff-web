import { Chess } from "chess.js";
export type Room = {
  id: string;
  username: string;
  kind: string;
  status: string;
  turn: number;
  seat: number;
  rev: number;
  hand: number[];
  board: {
    moves: string[];
    pieces: number[];
    die?: number;
    last?: number;
    drawn: boolean;
    left: number;
    pile: number[];
    groups: number[][][];
    joker: number;
  };
};
export type Solo = Room & { stock: number[]; other: number[] };
export function startSolo(
  kind: string,
  computerFirst = false,
  fourPlayers = true,
): Solo {
  const deck = Array.from({ length: 156 }, (_, i) => i);
  for (let i = 155; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return {
    kind,
    id: "solo",
    username: "Computer",
    seat: kind === "Tic-tac-toe" && computerFirst ? 1 : 0,
    turn: 0,
    status: "playing",
    rev: 0,
    hand: deck.slice(0, 21),
    other: deck.slice(21, 42),
    stock: deck.slice(44),
    board: {
      moves: [],
      pieces: Array(kind === "Ludo" && fourPlayers ? 16 : 8).fill(-1),
      drawn: false,
      left: 112,
      pile: [deck[42]],
      groups: [[], []],
      joker: deck[43],
    },
  };
}
const lines = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];
function won(m: string[]) {
  return lines.some((line) =>
    line.every((i) => m.indexOf(String(i)) % 2 === (m.length - 1) % 2),
  );
}
function tic(m: string[]) {
  const free = ["4", "0", "2", "6", "8", "1", "3", "5", "7"].filter(
    (x) => !m.includes(x),
  );
  return (
    free.find((x) => won([...m, x])) ||
    free.find((x) => won([...m, "-", x])) ||
    free[0]
  );
}
function chessPosition(m: string[]) {
  const c = new Chess();
  for (const s of m) c.move(s);
  return c;
}
function chessChoice(c: Chess) {
  const price = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
  let best = -Infinity,
    choice = "";
  for (const move of c.moves({ verbose: true })) {
    c.move(move);
    const gain =
      (move.captured ? price[move.captured] : 0) +
      (move.promotion ? price[move.promotion] - 1 : 0);
    const risk = c.isAttacked(move.to, c.turn())
      ? price[move.promotion || move.piece]
      : 0;
    const score = c.isCheckmate()
      ? 100
      : gain -
        risk +
        (c.inCheck() ? 0.35 : 0) +
        (/[c-f][3-6]/.test(move.to) ? 0.15 : 0) +
        Math.random() * 0.1;
    c.undo();
    if (score > best) {
      best = score;
      choice = move.lan;
    }
  }
  return choice;
}
// Each side starts 13 squares clockwise from the previous one.
export function ludoIndex(side: number, steps: number) {
  return (steps + side * 13) % 52;
}
export function movable(p: number, die: number, finish = 56) {
  return p < 0 ? die === 6 : p + die <= finish;
}
function captures(s: Solo, end: number, q: number, index: number) {
  const players = s.board.pieces.length / 4,
    opponent = Math.floor(index / 4);
  return (
    opponent !== s.turn &&
    end < 51 &&
    q >= 0 &&
    q < 51 &&
    ![0, 8].includes(end % 13) &&
    ludoIndex((s.turn * 4) / players, end) ===
      ludoIndex((opponent * 4) / players, q)
  );
}
function ludo(s: Solo, arg: string) {
  const b = s.board,
    start = 4 * s.turn,
    next = (s.turn + 1) % (b.pieces.length / 4);
  if (!b.die) {
    if (arg !== "roll") throw Error("Roll first");
    const roll = 1 + Math.floor(Math.random() * 6);
    b.last = roll;
    if (b.pieces.slice(start, start + 4).some((p) => movable(p, roll)))
      b.die = roll;
    else s.turn = next;
    return;
  }
  if (!/^[0-3]$/.test(arg)) throw Error("Choose a token.");
  const i = start + Number(arg),
    p = b.pieces[i],
    die = b.die;
  if (!movable(p, die)) throw Error("Choose a different token.");
  const end = p < 0 ? 0 : p + die;
  b.pieces[i] = end;
  delete b.die;
  b.pieces.forEach((q, j) => {
    if (captures(s, end, q, j)) b.pieces[j] = -1;
  });
  if (b.pieces.slice(start, start + 4).every((x) => x === 56)) s.status = "won";
  else if (die !== 6) s.turn = next;
}
function wild(n: number, j: number) {
  return (
    n % 13 === j % 13 ||
    (Math.floor((n % 52) / 13) === Math.floor((j % 52) / 13) &&
      [1, 12].includes(((n % 13) - (j % 13) + 13) % 13))
  );
}
export function validGroup(cards: number[], count: number, joker: number) {
  const sorted = cards.map((x) => x % 52).sort((a, b) => a - b);
  const [a, b, c] = sorted;
  const sameSuit = (x: number, y: number) =>
    Math.floor(x / 13) === Math.floor(y / 13);
  if (
    a === c ||
    (sameSuit(a, c) &&
      ((b === a + 1 && c === a + 2) ||
        (a % 13 === 0 && b === a + 11 && c === a + 12)))
  )
    return true;
  if (count < 3) return false;
  const natural = sorted.filter((n) => !wild(n, joker));
  if (natural.length < 2) return true;
  const [p, q] = natural;
  if (natural.length === 3)
    return a % 13 === b % 13 && b % 13 === c % 13 && a < b && b < c;
  return (
    p !== q &&
    (p % 13 === q % 13 ||
      (sameSuit(p, q) && (q - p <= 2 || (p % 13 === 0 && q - p >= 11))))
  );
}
function marriage(s: Solo, arg: string) {
  const b = s.board,
    h = s.turn ? s.other : s.hand,
    groups = b.groups[s.turn];
  if (!b.drawn) {
    const next = arg === "pile" ? b.pile.pop() : s.stock.pop();
    if (next === undefined) throw Error("Choose another pile.");
    h.push(next);
    b.left = s.stock.length;
    b.drawn = true;
    return;
  }
  const cards = arg.split(",").map(Number);
  if (
    !cards.every((x) => h.includes(x)) ||
    new Set(cards).size !== cards.length
  )
    throw Error("Choose cards from your hand.");
  if (cards.length === 3) {
    if (!validGroup(cards, groups.length, b.joker))
      throw Error(
        groups.length < 3
          ? "Start with three pure runs or identical triples."
          : "Choose a valid run or set.",
      );
    groups.push(cards);
  } else if (cards.length === 1) {
    b.pile.push(cards[0]);
    b.drawn = false;
    if (h.length === 1) s.status = "won";
    else if (!b.left) s.status = "draw";
    else s.turn = 1 - s.turn;
  } else throw Error("Discard one card or lay three.");
  for (const n of cards) h.splice(h.indexOf(n), 1);
}
function cardChoice(s: Solo) {
  const { groups, joker, drawn, pile } = s.board;
  const h = s.turn ? s.other : s.hand,
    count = groups[s.turn].length;
  const top = pile.at(-1);
  const matches = (x: number, y: number, z: number) =>
    validGroup([x, y, z], count, joker);
  if (!drawn)
    return top !== undefined &&
      h.some((x, i) => h.slice(i + 1).some((y) => matches(x, y, top)))
      ? "pile"
      : "deck";
  for (let i = 0; i < h.length; i++)
    for (let j = i + 1; j < h.length; j++)
      for (let k = j + 1; k < h.length; k++)
        if (matches(h[i], h[j], h[k])) return [h[i], h[j], h[k]].join(",");
  const value = (x: number) =>
    (wild(x, joker) ? 5 : 0) +
    h.filter(
      (y) =>
        x !== y &&
        (x % 13 === y % 13 ||
          (Math.floor((x % 52) / 13) === Math.floor((y % 52) / 13) &&
            Math.abs((x % 52) - (y % 52)) <= 2)),
    ).length;
  return String([...h].sort((a, b) => value(a) - value(b))[0]);
}
export function computerChoice(s: Solo) {
  const b = s.board;
  if (s.kind === "Chess") return chessChoice(chessPosition(b.moves));
  if (s.kind === "Tic-tac-toe") return tic(b.moves);
  if (s.kind === "Marriage") return cardChoice(s);
  const die = b.die;
  if (!die) return "roll";
  const start = s.turn * 4;
  const scores = b.pieces.slice(start, start + 4).map((p) => {
    if (!movable(p, die)) return -1;
    const end = p < 0 ? 0 : p + die;
    if (b.pieces.some((q, i) => captures(s, end, q, i))) return 100;
    return end === 56 ? 90 : p === -1 ? 70 : end;
  });
  return String(scores.indexOf(Math.max(...scores)));
}
export function playSolo(current: Solo, arg: string) {
  if (current.status !== "playing") return current;
  const s = structuredClone(current),
    moves = s.board.moves;
  s.rev++;
  if (s.kind === "Ludo") ludo(s, arg);
  else if (s.kind === "Marriage") marriage(s, arg);
  else {
    moves.push(arg);
    if (s.kind === "Chess") {
      const c = chessPosition(moves);
      if (c.isGameOver()) s.status = c.isCheckmate() ? "won" : "draw";
    } else if (won(moves)) s.status = "won";
    else if (moves.length === 9) s.status = "draw";
    s.turn = 1 - s.turn;
  }
  return s;
}
