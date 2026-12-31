import {paperDoc,formatRange,fontRuns} from "../components/PaperField";
import {EditorState} from "prosemirror-state";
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
 for(const [label,value] of Object.entries({Font:"Typewriter","Paper theme":"Sage","Ink color":"Blue"})){
   fireEvent.change(screen.getByLabelText(label),{target:{value}});
 }
 const edited={...page,heading:"Project",body:"A\nB",...Object.assign({},...change.mock.calls.map(([patch])=>patch))};
 expect(edited).toMatchObject({heading:"Project",body:"A\nB",font:"Typewriter",theme:"Sage",ink:"Blue"});
 expect(rebase([page],[{...page,font:"Cursive"}],[{...page,body:"Remote"}])[0]).toMatchObject({font:"Cursive",body:"Remote"});
 rerender(<PaperEditor page={JSON.parse(JSON.stringify(edited))} editable={false} change={change}/>);
 expect(screen.getByLabelText("Notebook text").textContent).toBe("A\nB");
 expect(screen.getByLabelText("Heading")).toHaveAttribute("contenteditable","false");
 expect(screen.queryByLabelText("Font")).toBeNull();
});

it("styles words independently and preserves ranges during editing",()=>{
 const text="one two\nthree";
 const cursive=formatRange(paperDoc(text),0,7,"Cursive");
 const mixed=formatRange(paperDoc(text,cursive),4,7,"Typewriter");
 expect(mixed).toEqual([{from:0,to:4,font:"Cursive"},{from:4,to:7,font:"Typewriter"}]);
 const state=EditorState.create({doc:paperDoc(text,mixed)});
 const doc=state.tr.insertText("A ",0).doc;
 expect(doc.textContent).toBe("A "+text);
 expect(fontRuns(doc)[1]).toEqual({from:6,to:9,font:"Typewriter"});
 expect(formatRange(doc,6,9,"default")).toEqual([{from:2,to:6,font:"Cursive"}]);
});
it("applies the picker only to the selected word and renders mixed fonts in read-only mode",()=>{
 const [page]=build("Text",[],false);
 if(page.type!=="paper")throw Error("Expected text");
 page.body="Today is sunny";
 const change=vi.fn();
 const {rerender}=render(<PaperTools page={page} change={change} selection={{field:"body",from:9,to:14,text:page.body}}/>);
 fireEvent.change(screen.getByLabelText("Font"),{target:{value:"Sketch"}});
 expect(change).toHaveBeenCalledWith({bodyFonts:[{from:9,to:14,font:"Sketch"}]});
 rerender(<PaperEditor page={{...page,...change.mock.calls[0][0]}} editable={false} change={change}/>);
 expect(screen.getByLabelText("Notebook text").querySelector('[data-font="Sketch"]')?.textContent).toBe("sunny");
});
