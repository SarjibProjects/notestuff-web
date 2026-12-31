import {useLayoutEffect,useRef} from "react";
import {Schema,type Node as Doc} from "prosemirror-model";
import {EditorState,TextSelection} from "prosemirror-state";
import {EditorView} from "prosemirror-view";
import type {FontRun} from "../lib/templates";

export const fonts = new Map([
  ["Handwritten","Kalam, cursive"],["Cursive","'Dancing Script', cursive"],
  ["Sketch","Caveat, cursive"],["Typewriter","'Special Elite', monospace"],
  ["Classic","Georgia, serif"],["Modern","Arial, sans-serif"]
]);
export function fontSize(name:string){
  return name==="Sketch"?"26px":name==="Cursive"?"23px":name==="Handwritten"?"20px":"17px";
}
const schema=new Schema({
  nodes:{doc:{content:"text*",marks:"_",whitespace:"pre"},text:{inline:true}},
  marks:{face:{attrs:{name:{}},inclusive:false,toDOM(mark){
    const name=mark.attrs.name;
    return ["span",{"data-font":name,style:"font-family:"+fonts.get(name)+";--run-size:"+fontSize(name)},0];
  }}}
});

// Keep the plain text compatible with earlier notes, search and thumbnail previews.
export function paperDoc(text:string,runs:FontRun[]=[]){
  const nodes=[];
  let cursor=0;
  for(const run of Array.isArray(runs)?runs:[]){
    if(!run||!fonts.has(run.font)||!Number.isInteger(run.from)||!Number.isInteger(run.to)||
      run.from<cursor||run.to<=run.from||run.to>text.length)continue;
    if(run.from>cursor)nodes.push(schema.text(text.slice(cursor,run.from)));
    nodes.push(schema.text(text.slice(run.from,run.to),[schema.mark("face",{name:run.font})]));
    cursor=run.to;
  }
  if(cursor<text.length)nodes.push(schema.text(text.slice(cursor)));
  return schema.node("doc",null,nodes);
}
export function fontRuns(doc:Doc){
  const runs:FontRun[]=[];
  doc.forEach((node,from)=>{
    const face=node.marks.find(m=>m.type===schema.marks.face);
    if(face)runs.push({from,to:from+node.nodeSize,font:face.attrs.name});
  });
  return runs;
}
export function formatRange(doc:Doc,from:number,to:number,font:string){
  const state=EditorState.create({doc});
  const tr=state.tr.removeMark(from,to,schema.marks.face);
  if(fonts.has(font))tr.addMark(from,to,schema.mark("face",{name:font}));
  return fontRuns(tr.doc);
}
export type PaperSelection={field:"heading"|"body";from:number;to:number;text:string};
type Props={
  field:PaperSelection["field"];text:string;runs?:FontRun[];editable:boolean;
  className:string;select?:(range:PaperSelection|null)=>void;
  update:(text:string,runs:FontRun[])=>void;
};
export default function PaperField(props:Props){
  const host=useRef<HTMLDivElement>(null);
  const editor=useRef<EditorView|null>(null);
  const latest=useRef(props);
  useLayoutEffect(()=>{latest.current=props});
  useLayoutEffect(()=>{
    const initial=latest.current,heading=initial.field==="heading";
    const select=()=>{
      const {from,to,empty}=view.state.selection;
      latest.current.select?.(empty?null:{field:initial.field,from,to,text:view.state.doc.textContent});
    };
    function newline(v:EditorView){
      if(!heading&&latest.current.editable)v.dispatch(v.state.tr.insertText("\n").scrollIntoView());
      return true;
    }
    const view=new EditorView({mount:host.current!},{
      state:EditorState.create({doc:paperDoc(initial.text,initial.runs)}),
      editable:()=>latest.current.editable,
      attributes:{"data-inline-editor":"","role":"textbox","aria-label":heading?"Heading":"Notebook text",
        "aria-multiline":String(!heading),"data-placeholder":heading?"Heading":"Start writing…"},
      handleKeyDown(v,e){return e.key==="Enter"&&!e.isComposing?newline(v):false},
      handleDOMEvents:{
        focus(){queueMicrotask(()=>{if(!view.isDestroyed)select()});return false},
        beforeinput(v,e){
          if(!["insertParagraph","insertLineBreak"].includes(e.inputType))return false;
          e.preventDefault();return newline(v);
        }
      },
      handlePaste(v,e){
        const text=e.clipboardData?.getData("text/plain");
        if(text&&latest.current.editable)v.dispatch(v.state.tr.insertText(heading?text.replace(/[\r\n]+/g," "):text.replace(/\r\n?/g,"\n")).scrollIntoView());
        return true;
      },
      dispatchTransaction(tr){
        view.updateState(view.state.apply(tr));
        if(tr.docChanged&&latest.current.editable)latest.current.update(view.state.doc.textContent,fontRuns(view.state.doc));
        if(tr.selectionSet||tr.docChanged)select();
      }
    });
    editor.current=view;
    return ()=>{view.destroy();editor.current=null};
  },[]);
  useLayoutEffect(()=>{
    const v=editor.current!;
    v.setProps({editable:()=>props.editable});
    const doc=paperDoc(props.text,props.runs);
    if(doc.eq(v.state.doc))return;
    const {anchor,head}=v.state.selection;
    const clamp=(pos:number)=>Math.min(pos,doc.content.size);
    v.updateState(EditorState.create({doc,selection:TextSelection.create(doc,clamp(anchor),clamp(head))}));
  },[props.text,props.runs,props.editable]);
  return <div ref={host} data-paper-field={props.field} className={props.className} aria-readonly={!props.editable} data-empty={!props.text}/>;
}
