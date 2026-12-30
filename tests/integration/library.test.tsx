import React from "react";
import {render,screen,fireEvent} from "@testing-library/react";
import {vi,it,expect} from "vitest";
import Notebook from "../../components/Notebook";
vi.mock("@/lib/supabase",()=>({supabase:{auth:{getUser:async()=>({data:{user:null}})}}}));
it("shows actual previews, filters, creates in the selected type and opens notes",async()=>{
 const open=vi.fn(),create=vi.fn();
 const notes=[{id:"1",title:"Trip",first:"text",excerpt:"Kyoto",updated_at:"2026-01-01"},{id:"2",title:"Launch",first:"table",check:"true",row0:[],row1:[{text:"✓"},{text:"Ship"}],updated_at:"2026-01-01"}];
 render(<Notebook open={open} create={create} notes={notes} tag={vi.fn()} loading={false}/>);
 fireEvent.click(await screen.findByText("Trip"));
 expect(open).toHaveBeenCalledWith(notes[0]);
 expect(screen.getByText("Kyoto")).toBeTruthy();
 fireEvent.click(screen.getByRole("button",{name:"Checklist"}));
 expect(screen.queryByText("Kyoto")).toBeNull();
 expect(screen.getByText("1/1 shown complete")).toBeTruthy();
 fireEvent.click(screen.getAllByRole("button",{name:"New note"})[0]);
 expect(create).toHaveBeenCalledWith("","Checklist");
});

it("keeps diagram source out of thumbnails while rendering or when the diagram is invalid", async()=>{
 const notes=["mermaid","flowchart"].map((first,i)=>({
   id:String(i),title:"Design "+i,first,updated_at:"2026-01-01",
   diagram:i?"flowchart TD\nA -->|Yes| B":"flowchart LR\nA -->"
 }));
 render(<Notebook open={vi.fn()} create={vi.fn()} notes={notes} tag={vi.fn()} loading={false}/>);
 expect(await screen.findByText("Design 0")).toBeTruthy();
 expect(screen.getByText("Design 1")).toBeTruthy();
 expect(screen.queryByText(/flowchart (TD|LR)/)).toBeNull();
});
