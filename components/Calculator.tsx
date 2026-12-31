import {useEffect,useRef,useState} from "react";
import {X} from "lucide-react";

const keys=["AC","±","%","÷","7","8","9","×","4","5","6","−","1","2","3","+","0",".","⌫","="];
const ops=["+","−","×","÷"];
const start={entry:"0",left:0,op:"",fresh:true};
type State=typeof start;
function format(n:number){
  return Number.isFinite(n)?String(Number(n.toPrecision(13))):"Error";
}

export function calculate(s:State,key:string):State{
  if(key==="AC")return start;
  if(s.entry==="Error")s=start;
  const {entry,left,op,fresh}=s;
  if(/^[0-9.]$/.test(key)){
    const base=fresh?"0":entry;
    if(base.length>=16||base.includes("e")||(key==="."&&base.includes(".")))return s;
    return {...s,entry:base==="0"&&key!=="."?key:base+key,fresh:false};
  }
  const value=Number(entry);
  if(key==="⌫")return fresh?s:{...s,entry:entry.slice(0,-1).replace(/^-$|^$/,"0")};
  if(key==="±")return {...s,entry:format(-value),fresh:false};
  if(key==="%")return {...s,entry:format(value*(op==="+"||op==="−"?left:1)/100),fresh:false};
  if(!ops.includes(key)&&key!=="=")return s;
  if(fresh&&op&&key!=="=")return {...s,op:key};
  const answer=op==="+"?left+value:op==="−"?left-value:op==="×"?left*value:op==="÷"?left/value:value;
  const result=format(answer);
  return {...start,entry:result,left:Number(result),op:key==="="||result==="Error"?"":key};
}

export default function Calculator({close}:{close:()=>void}){
  const ref=useRef<HTMLDialogElement>(null);
  const [state,set]=useState(start);
  const press=(key:string)=>set(s=>calculate(s,key));
  useEffect(()=>{
    const dialog=ref.current!;
    dialog.showModal();
    return ()=>dialog.close();
  },[]);
  return <dialog ref={ref} aria-label="Calculator" onCancel={close}
    onKeyDown={e=>{
      if(e.metaKey||e.ctrlKey||e.altKey)return;
      const shortcuts:Record<string,string>={"*":"×","/":"÷","-":"−",Enter:"=",Backspace:"⌫",Delete:"AC"};
      const key=shortcuts[e.key]??e.key;
      if(keys.includes(key)){e.preventDefault();e.stopPropagation();press(key)}
    }}
    className="m-auto w-[min(92vw,360px)] max-h-[94dvh] overflow-auto rounded-3xl bg-white dark:bg-zinc-900 text-zinc-950 dark:text-white p-5 shadow-2xl backdrop:bg-black/50">
    <header className="flex items-center justify-between"><h2 className="text-lg font-semibold">Calculator</h2>
      <button className="p-2" aria-label="Close calculator" onClick={close}><X size={20}/></button>
    </header>
    <div className="text-right tabular-nums py-4">
      <div className="min-h-6 text-zinc-500 dark:text-zinc-400">{state.op&&state.left+" "+state.op}</div>
      <output className={"block break-all font-medium "+(state.entry.length>10?"text-2xl":"text-4xl")}>{state.entry}</output>
    </div>
    <div className="grid grid-cols-4 gap-2">
      {keys.map(key=><button key={key} aria-label={key==="⌫"?"Backspace":key} onClick={()=>press(key)}
        className={"rounded-2xl min-h-12 h-[min(7dvh,64px)] text-xl font-semibold active:scale-95 "+(key==="="?"bg-indigo-600 text-white":ops.includes(key)?"bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200":"bg-zinc-100 dark:bg-zinc-800")}>{key}</button>)}
    </div>
  </dialog>
}
