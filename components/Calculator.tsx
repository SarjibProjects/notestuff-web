import {useEffect,useRef,useState} from "react";
import {X,Copy,Check,History,Trash2} from "lucide-react";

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

type RecordEntry={expression:string,result:string};

function readHistory(key:string|null):RecordEntry[]{
  if(!key)return [];
  try{
    const rows=JSON.parse(localStorage.getItem(key)??"[]");
    return Array.isArray(rows)?rows.filter(r=>typeof r?.expression==="string"&&typeof r.result==="string").slice(0,100):[];
  }catch{return []}
}

function CopyResult({value}:{value:string}){
  const [status,notify]=useState("");
  useEffect(()=>{
    if(!status)return;
    const timer=setTimeout(()=>notify(""),2000);
    return ()=>clearTimeout(timer);
  },[status]);
  return <button type="button" disabled={value==="Error"} title="Copy result" aria-label={"Copy result "+value}
    className="shrink-0 p-3 rounded-xl text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-950 disabled:opacity-40"
    onClick={async()=>{
      try{await navigator.clipboard.writeText(value);notify("Copied")}
      catch{notify("Select the number to copy")}
    }}>
    {status==="Copied"?<Check size={19}/>:<Copy size={19}/>}
    <span aria-live="polite" className={status?"absolute right-11 top-1 z-10 rounded-lg px-2 py-1 bg-zinc-800 text-white text-xs":"sr-only"}>{status}</span>
  </button>
}

export default function Calculator({close,account}:{close:()=>void;account?:string|null}){
  const ref=useRef<HTMLDialogElement>(null);
  const [state,set]=useState(start);
  const storageKey=account?"notestuff.calculator."+account:null;
  const [rows,setRows]=useState(()=>readHistory(storageKey));
  const [expanded,expand]=useState(false);
  const [warning,warn]=useState("");
  function save(next:RecordEntry[]){
    setRows(next);
    if(!storageKey)return;
    try{
      if(next.length)localStorage.setItem(storageKey,JSON.stringify(next));
      else localStorage.removeItem(storageKey);
      warn("");
    }catch{warn("Could not update saved history on this device.")}
  }
  function press(key:string){
    const next=calculate(state,key);
    if(key==="="&&state.op&&state.entry!=="Error"&&next.entry!=="Error"){
      const expression=state.left+" "+state.op+" "+state.entry;
      save([{expression,result:next.entry},...rows].slice(0,100));
    }
    set(next);
  }
  useEffect(()=>{
    function sync(e:StorageEvent){
      if(storageKey&&(!e.key||e.key===storageKey))setRows(readHistory(storageKey));
    }
    window.addEventListener("storage",sync);
    return ()=>window.removeEventListener("storage",sync);
  },[storageKey]);
  useEffect(()=>{
    const dialog=ref.current!;
    dialog.showModal();
    return ()=>dialog.close();
  },[]);
  return <dialog ref={ref} role="dialog" aria-label="Calculator" onCancel={close}
    onKeyDown={e=>{
      e.stopPropagation();
      if(e.key==="Enter"&&e.target instanceof HTMLButtonElement&&!e.target.closest("[data-keypad]")&&!state.op)return;
      if(e.metaKey||e.ctrlKey||e.altKey)return;
      const shortcuts:Record<string,string>={"*":"×","/":"÷","-":"−",Enter:"=",Backspace:"⌫",Delete:"AC"};
      const key=shortcuts[e.key]??e.key;
      if(keys.includes(key)){e.preventDefault();e.stopPropagation();press(key)}
    }}
    className="m-auto w-[min(92vw,360px)] max-h-[94dvh] overflow-auto rounded-3xl bg-white dark:bg-zinc-900 text-zinc-950 dark:text-white p-5 shadow-2xl backdrop:bg-black/50">
    <header className="flex items-center justify-between"><h2 className="text-lg font-semibold">Calculator</h2>
      <button aria-expanded={expanded} onClick={()=>expand(!expanded)} className="ml-auto flex items-center gap-1 text-sm font-semibold p-2 text-indigo-700 dark:text-indigo-300"><History size={17}/>History</button>
      <button className="p-2" aria-label="Close calculator" onClick={close}><X size={20}/></button>
    </header>
    <div className="text-right tabular-nums py-4">
      <div className="min-h-6 text-zinc-500 dark:text-zinc-400">{state.op&&state.left+" "+state.op}</div>
      <div className="relative flex items-center justify-end gap-1"><output className={"select-text min-w-0 break-all font-medium "+(state.entry.length>10?"text-2xl":"text-4xl")}>{state.entry}</output><CopyResult key={state.entry} value={state.entry}/></div>
    </div>
    {expanded&&<section aria-label="Calculation history" className="mb-3 rounded-2xl bg-zinc-50 dark:bg-zinc-800 px-3 py-2">
      <div className="flex items-center justify-between text-xs">
        <span>{rows.length?rows.length+" recent":"No calculations yet"}</span>
        {rows.length>0&&<button className="flex items-center gap-1 py-2 text-red-700 dark:text-red-300" onClick={()=>save([])}><Trash2 size={14}/>Clear history</button>}
      </div>
      <ol className="max-h-[25dvh] overflow-y-auto overscroll-contain">
        {rows.map(({expression,result},i)=><li key={expression+":"+i} className="relative flex items-center justify-between border-t border-zinc-200 dark:border-zinc-700 py-1">
          <div className="min-w-0 break-all tabular-nums"><div className="text-xs text-zinc-600 dark:text-zinc-300">{expression} =</div><strong className="select-text">{result}</strong></div>
          <CopyResult value={result}/>
        </li>)}
      </ol>
    </section>}
    {warning&&<p role="alert" className="text-sm">{warning}</p>}
    <div data-keypad className="grid grid-cols-4 gap-2">
      {keys.map(key=><button key={key} aria-label={key==="⌫"?"Backspace":key} onClick={()=>press(key)}
        className={"rounded-2xl min-h-12 h-[min(7dvh,64px)] text-xl font-semibold active:scale-95 "+(key==="="?"bg-indigo-600 text-white":ops.includes(key)?"bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200":"bg-zinc-100 dark:bg-zinc-800")}>{key}</button>)}
    </div>
  </dialog>
}
