import { expect, it } from "vitest";
import { computerChoice, playSolo, startSolo, validGroup } from "../lib/solo";
import {Chess} from "chess.js";

it("blocks and takes winning squares",()=>{
 const state=startSolo("Tic-tac-toe");
 state.board.moves=["0","4","1"];
 expect(computerChoice(state)).toBe("2");
 state.board.moves=["0","4","1","3","8"];
 expect(computerChoice(state)).toBe("5");
 expect(playSolo(state,"5").status).toBe("won");
});
it("answers a chess opening legally",()=>{
 const state=playSolo(startSolo("Chess"),"e2e4");
 const c=new Chess();c.move("e4");
 expect(c.moves({verbose:true}).map(m=>m.lan)).toContain(computerChoice(state));
});
it.each(["Tic-tac-toe","Ludo","Marriage"])("finishes %s without stalled turns",kind=>{
 let s=startSolo(kind);
 for(let i=0;i<2000&&s.status==="playing";i++){
 const move=computerChoice(s);
 expect(move).toBeTruthy();
 s=playSolo(s,move);
 }
 expect(["won","draw"]).toContain(s.status);
});
it("keeps Marriage wilds locked until three groups are down",()=>{
 expect(validGroup([2,15,28],2,9)).toBe(false);
 expect(validGroup([2,15,28],3,9)).toBe(true);
 expect(validGroup([0,11,12],0,9)).toBe(true);
});
