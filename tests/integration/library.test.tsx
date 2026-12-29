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
