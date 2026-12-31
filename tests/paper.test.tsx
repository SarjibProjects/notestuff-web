import {expect,it,vi} from "vitest";
import {render,fireEvent,screen} from "@testing-library/react";
import PaperEditor,{PaperTools} from "../components/PaperEditor";
import {build} from "../lib/templates";
import {removeFolder} from "../lib/removeFolder";
import {rebase} from "../lib/merge";

it("promotes nested folders without combining siblings or losing notes",()=>{
 const tree={folders:{a:"A",b:"A/B",c:"A/B/C",d:"A/B/C/D",e:"A/C",f:"A/Beta"},locations:{n:"b",m:"d",p:"c"}};
 const result=removeFolder(tree,"A/B");
 expect(result.folders).toEqual({a:"A",c:"A/C (2)",d:"A/C (2)/D",e:"A/C",f:"A/Beta"});
 expect(result.locations).toEqual({n:"a",m:"d",p:"c"});
 expect(removeFolder(result,"A").locations).toEqual({m:"d",p:"c"});
 expect(tree.folders.b).toBe("A/B");
});
it("persists paper choices, combines independent edits and respects read-only access",()=>{
 const [page]=build("Text",[],false);
 if(page.type!=="paper")throw Error("Expected a text notebook");
 const change=vi.fn();
 const {rerender}=render(<><PaperTools page={page} change={change}/><PaperEditor page={page} editable change={change}/></>);
 for(const [label,value] of Object.entries({Heading:"Project", "Notebook text":"A\nB",Font:"Typewriter","Paper theme":"Sage","Ink color":"Blue"})){
   fireEvent.change(screen.getByLabelText(label),{target:{value}});
 }
 const edited={...page,...Object.assign({},...change.mock.calls.map(([patch])=>patch))};
 expect(edited).toMatchObject({heading:"Project",body:"A\nB",font:"Typewriter",theme:"Sage",ink:"Blue"});
 expect(rebase([page],[{...page,font:"Cursive"}],[{...page,body:"Remote"}])[0]).toMatchObject({font:"Cursive",body:"Remote"});
 rerender(<PaperEditor page={JSON.parse(JSON.stringify(edited))} editable={false} change={change}/>);
 expect(screen.getByLabelText("Notebook text")).toHaveValue("A\nB");
 expect(screen.getByLabelText("Heading")).toHaveAttribute("readonly");
 expect(screen.queryByLabelText("Font")).toBeNull();
});
