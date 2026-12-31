"use client";
import {useLayoutEffect,useRef,useSyncExternalStore} from "react";
import {CircleHelp,Info,PenLine,TriangleAlert,X,type LucideIcon} from "lucide-react";
import {useBack} from "../lib/useBack";
import styles from "./AppDialog.module.css";
import sheet from "./NoteActions.module.css";

type Action={label:string;icon:LucideIcon;run:()=>void;danger?:boolean};
type Request={title:string;message?:string;draft?:boolean;accept?:string;input?:string;danger?:boolean;actions?:Action[];icon?:LucideIcon};
type Pending=Request&{finish:(answer:string|null)=>void};
const queue:Pending[]=[];
const listeners=new Set<()=>void>();
function publish(){listeners.forEach(fn=>fn())}
function subscribe(fn:()=>void){listeners.add(fn);return ()=>{listeners.delete(fn)}}
function ask(request:Request){
  return new Promise<string|null>(resolve=>{
    const entry:Pending={...request,finish(answer){
      if(queue[0]!==entry)return;
      queue.shift();publish();resolve(answer);
    }};
    queue.push(entry);publish();
  });
}
export function notifyUser(message:string){void ask({title:"NoteStuff",message})}
export function promptUser(title:string,input=""){return ask({title,input,accept:input?"Done":"Add tag"})}
export async function askDraft(title:string){
  const answer=await ask({title:"Save this note?",message:(title||"Untitled Note")+" is a draft on this device. Discarding removes the draft.",accept:"Save",draft:true});
  return answer==="ok"?"save":answer==="discard"?"discard":"stay";
}
export async function confirmAction(message:string,accept:string,danger=true,title=accept+"?"){
  return (await ask({title,message,accept,danger}))!==null;
}
export function showActions(title:string,icon:LucideIcon,actions:Action[]){
  void ask({title,icon,actions}).then(value=>{if(value!==null)actions[Number(value)]?.run()});
}
function Dialog({item}:{item:Pending}){
  const ref=useRef<HTMLDialogElement>(null);
  const input=useRef<HTMLInputElement>(null);
  const cancel=()=>item.finish(null);
  useBack(true,cancel,1000);
  useLayoutEffect(()=>{
    const el=ref.current!;
    el.showModal();
    input.current?.focus();
    input.current?.select();
    return ()=>el.close();
  },[item]);
  const Icon=item.icon??(item.danger?TriangleAlert:item.input!==undefined?PenLine:item.accept?CircleHelp:Info);
  return <dialog ref={ref} aria-labelledby="app-dialog-title" aria-describedby={item.message?"app-dialog-body":undefined}
    className={item.actions?sheet.sheet+" "+styles.actions:styles.box}
    onClick={e=>{if(e.target===e.currentTarget)cancel()}} onCancel={e=>{e.preventDefault();cancel()}}>
    {item.actions?<div className={sheet.content}>
      <header><span className={sheet.badge+" "+styles.symbol}><Icon size={21}/></span>
      <h2 className="min-w-0 flex-1 truncate" id="app-dialog-title">{item.title}</h2>
      <button aria-label="Close actions" onClick={cancel}><X size={18}/></button></header>
      <div className={sheet.rows}>{item.actions.map(({label,icon:Glyph,danger},index)=>
        <button key={label} className={danger?sheet.danger:""} onClick={()=>item.finish(String(index))}><Glyph/>{label}</button>)}</div>
    </div>:<form onSubmit={e=>{e.preventDefault();item.finish(input.current?.value??"ok")}}>
      <div className={styles.symbol} data-danger={item.danger}><Icon size={24}/></div>
      <h2 id="app-dialog-title">{item.title}</h2>
      {item.message&&<p id="app-dialog-body">{item.message}</p>}
      {item.input!==undefined&&<input aria-label={item.title} ref={input} defaultValue={item.input} required/>}
      <footer>
        {item.accept&&<button type="button" onClick={cancel}>{item.draft?"Keep editing":"Cancel"}</button>}
        <button type="submit" data-danger={item.danger}>{item.accept||"OK"}</button>
        {item.draft&&<button type="button" className={styles.discard} onClick={()=>item.finish("discard")}>Discard</button>}
      </footer>
    </form>}
  </dialog>
}
export default function AppDialog(){
  const item=useSyncExternalStore(subscribe,()=>queue[0],()=>undefined);
  return item?<Dialog item={item}/>:null;
}
