import type { Room } from "./solo";
import { ludoEvent } from "./ludoSounds";

export const voiceLabels = {
  turn: "Your turn",
  roll: "Rolling the die",
  one: "Roll a 1",
  two: "Roll a 2",
  three: "Roll a 3",
  four: "Roll a 4",
  five: "Roll a 5",
  six: "Roll a 6",
  skip: "No legal move",
  exit: "Come out of base",
  move: "Move a token",
  safe: "Land on a star",
  lane: "Enter the home lane",
  home: "Reach the center",
  capture: "Send an opponent back",
  back: "Get sent back to base",
  win: "Win the game",
  loss: "Lose the game",
  rivalExit: "Opponent comes out",
  rivalMove: "Opponent moves",
  rivalSix: "Opponent rolls a 6",
  rivalHome: "Opponent reaches the center",
};
export type Cue = keyof typeof voiceLabels;
export type Voices = Partial<Record<Cue, string>>;
const faces: Cue[] = ["one", "two", "three", "four", "five", "six"];
export function voiceCues(prior: Room, room: Room): Cue[] {
  const event = ludoEvent(prior, room);
  if (!event) return [];
  const { pieces, die, last } = room.board;
  const before = prior.board.pieces;
  const own = room.seat === prior.turn;
  const cues: Cue[] = [];
  if (event === "roll") {
    if (own && last) {
      cues.push(faces[last - 1]);
      if (!die) cues.push("skip");
    } else if (last === 6) cues.push("rivalSix");
  } else {
    const i = pieces.findIndex((n, j) => n > before[j]);
    const end = pieces[i],
      finish = room.id === "solo" ? 56 : 57;
    const mine = Math.floor(i / 4) === room.seat;
    if (event === "capture") {
      if (
        pieces.some(
          (n, k) =>
            n === -1 && before[k] >= 0 && Math.floor(k / 4) === room.seat,
        )
      )
        cues.push("back");
      else if (mine) cues.push("capture");
    }
    if (i >= 0) {
      if (before[i] === -1) cues.push(mine ? "exit" : "rivalExit");
      else if (end === finish) cues.push(mine ? "home" : "rivalHome");
      else if (mine && end >= finish - 5 && before[i] < finish - 5)
        cues.push("lane");
      else if (mine && end < finish - 5 && [0, 8].includes(end % 13))
        cues.push("safe");
    }
    if (room.status === "won")
      cues.push(room.turn === room.seat ? "win" : "loss");
  }
  if (
    room.status === "playing" &&
    room.turn === room.seat &&
    prior.turn !== room.turn
  )
    cues.push("turn");
  return cues;
}

// Keep audio local to this browser and separate accounts on shared devices.
export async function voiceStore(
  account: string,
  update?: Voices,
): Promise<Voices> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("notestuff-ludo-voices", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("clips");
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
  try {
    return await new Promise<Voices>((resolve, reject) => {
      const tx = db.transaction("clips", update ? "readwrite" : "readonly");
      const store = tx.objectStore("clips");
      const req = update ? store.put(update, account) : store.get(account);
      tx.oncomplete = () => resolve(update ?? req.result ?? {});
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
