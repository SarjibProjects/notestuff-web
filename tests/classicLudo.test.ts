import {it,expect} from "vitest"
import {position} from "../components/Ludo"
import {startSolo,computerChoice,playSolo} from "../lib/solo"
it("keeps X for the starter",()=>{
 const r=startSolo("Tic-tac-toe",true)
 expect(r.seat).toBe(1)
 const after=playSolo(r,computerChoice(r))
 expect(after.turn).toBe(after.seat)
 expect(after.board.moves).toHaveLength(1)
 expect(startSolo("Tic-tac-toe").seat).toBe(0)
})
it("routes every color through its own lane and center",()=>{
 for(let side=0;side<4;side++){
 const cells=Array.from({length:57},(_,i)=>position(side,0,i,56))
 expect(new Set(cells.map(p=>p.join())).size).toBe(57)
 expect(cells[13]).toEqual(position((side+1)%4,0,0,56))
 expect(cells[56].every(n=>n>180&&n<270)).toBe(true)
 }
})
it("captures at the shifted track index and protects stars",()=>{
 const s=startSolo("Ludo")
 s.board.pieces[0]=14;s.board.pieces[4]=2;s.board.die=1
 const after=playSolo(s,"0")
 expect(after.board.pieces[4]).toBe(-1)
 expect(after.turn).toBe(1)
 s.board.pieces[0]=20;s.board.pieces[4]=8
 expect(playSolo(s,"0").board.pieces[4]).toBe(8)
})
it("finishes on exact roll and cycles turns in two or four colors",()=>{
 for(const four of [true,false]){
 const s=startSolo("Ludo",false,four)
 s.turn=four?3:1
 s.board.die=1;s.board.pieces.fill(56);s.board.pieces[s.turn*4]=54
 expect(playSolo(s,"0").turn).toBe(0)
 s.board.die=2
 expect(playSolo(s,"0").status).toBe("won")
 }
})
