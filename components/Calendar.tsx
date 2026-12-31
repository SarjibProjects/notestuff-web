import {useLongPress} from "../lib/useLongPress";
import {useState} from "react";
import {ChevronLeft,ChevronRight,Plus} from "lucide-react";
import {bs,monthDays,shift} from "@/lib/calendar";

type Entry={id:string,title:string,due_at:string,done:boolean,shared_by:string|null};
const month=(d:Date)=>d.toLocaleDateString("en-US",{month:"short",year:"numeric"});
const control="rounded-xl px-3 min-h-11 font-semibold text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800";

export default function Calendar<T extends Entry>({items,now,add,edit,actions,allowNepali=false}:{
  allowNepali?:boolean;actions?:(item:T)=>void;
  items:T[],now:number,add:(day:Date)=>void,edit:(item:T)=>void
}){
  const hold=useLongPress();
  const [day,pick]=useState(()=>new Date(now));
  const [dual,toggle]=useState(()=>allowNepali && localStorage.getItem("calendar.mode")==="bs");
  const today=new Date(now);
  const nepali=allowNepali && dual && !!bs(day);
  const days=monthDays(day,nepali);
  const first=days[0],last=days[days.length-1];
  const entries=new Map<string,T[]>();
  for(const item of items){
    const key=new Date(item.due_at).toDateString();
    entries.set(key,[...(entries.get(key)??[]),item]);
  }
  const selected=entries.get(day.toDateString())??[];
  const weekdays=nepali?["आइत","सोम","मङ्गल","बुध","बिही","शुक्र","शनि"]:["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
  return <main className="max-w-5xl mx-auto px-3 py-5 sm:p-8">
    <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
      <h1 className="text-2xl font-bold tracking-tight">Calendar</h1>
      {allowNepali&&<div className="flex bg-zinc-200 dark:bg-zinc-800 rounded-2xl p-1">
        {["English","नेपाली"].map((name,i)=><button key={name} aria-pressed={dual===!!i}
          className="px-4 py-2 rounded-xl text-sm font-semibold aria-pressed:bg-white dark:aria-pressed:bg-zinc-700 aria-pressed:shadow-sm"
          onClick={()=>{toggle(!!i);localStorage.setItem("calendar.mode",i?"bs":"ad");if(i&&!bs(day))pick(today)}}>{name}</button>)}
      </div>}
    </div>
    <div className="grid md:grid-cols-[1.8fr_1fr] gap-4">
      <section className="rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-2 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-1 px-1 mb-4">
          <div aria-live="polite"><h2 className="font-bold text-xl">{nepali?bs(day)?.format("MMMM YYYY","np"):day.toLocaleDateString("en-US",{month:"long",year:"numeric"})}</h2>
          {nepali&&<p className="text-xs text-zinc-600 dark:text-zinc-300">{month(first)} – {month(last)}</p>}</div>
          <div className="flex items-center">
            <button className={control+" text-indigo-700 dark:text-indigo-300"} onClick={()=>pick(today)}>Today</button>
            {[shift(first,-1),shift(last,1)].map((target,i)=><button key={i} className={control+" disabled:opacity-30"}
              disabled={nepali&&!bs(target)} aria-label={i?"Next month":"Previous month"}
              onClick={()=>pick(monthDays(target,nepali)[0])}>{i?<ChevronRight size={18}/>:<ChevronLeft size={18}/>}</button>)}
          </div>
        </div>
        <div className="grid grid-cols-7 gap-y-1 text-center">
          {weekdays.map((w,i)=><span key={w} className={"text-xs pb-3 font-semibold "+(i%6===0?"text-rose-700 dark:text-rose-300":"text-zinc-600 dark:text-zinc-400")}>{w}</span>)}
          {days.map((date,i)=>{
            const key=date.toDateString(),active=key===day.toDateString(),current=key===today.toDateString();
            const n=nepali?bs(date):null;
            return <button key={key} style={i===0?{gridColumnStart:first.getDay()+1}:undefined}
              aria-label={key+(n?" · "+n.format("D MMMM YYYY","np"):"")} aria-pressed={active} aria-current={current?"date":undefined}
              onClick={()=>pick(date)} className={"flex flex-col items-center justify-center rounded-xl min-h-14 sm:min-h-16 "+(active?"bg-indigo-600 text-white shadow-sm":"hover:bg-indigo-50 dark:hover:bg-zinc-800 "+(current?"ring-2 ring-inset ring-indigo-400 ":"")+(date.getDay()%6===0?"text-rose-700 dark:text-rose-300":""))}>
              <strong className="text-lg leading-6">{n?n.format("D","np"):date.getDate()}</strong>
              {n&&<span className={"text-xs "+(active?"text-white":"text-zinc-600 dark:text-zinc-300")}>{date.getDate()===1?date.toLocaleDateString("en-US",{month:"short"})+" ":""}{date.getDate()}</span>}
              <span className={"size-1.5 rounded-full mt-1 "+(entries.get(key)?.some(x=>!x.done)?active?"bg-white":"bg-teal-500":"")}/>
            </button>
          })}
        </div>
      </section>
      <aside className="rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-5 min-w-0">
        <h2 className="font-bold text-lg">{day.toLocaleDateString("en-US",{dateStyle:"full"})}</h2>
        {nepali&&<p className="text-indigo-700 dark:text-indigo-300">{bs(day)?.format("D MMMM YYYY","np")}</p>}
        <button className="my-4 flex items-center gap-2 rounded-xl bg-indigo-600 text-white font-semibold text-sm px-4 py-3" onClick={()=>add(day)}><Plus size={16}/>Add reminder</button>
        {!selected.length&&<p className="text-sm text-zinc-600 dark:text-zinc-400">No reminders for this day.</p>}
        {selected.map(item=><button key={item.id} {...hold(()=>actions?.(item))} onClick={()=>item.shared_by?actions?.(item):edit(item)} className="block w-full text-left border-t border-zinc-300 dark:border-zinc-700 py-3 break-words">
          <small>{new Date(item.due_at).toLocaleTimeString([],{hour:"numeric",minute:"2-digit"})}</small>
          <div className={item.done?"line-through":""}>{item.title}</div></button>)}
      </aside>
    </div>
  </main>
}
