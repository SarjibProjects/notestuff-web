"use client";
import {confirmAction,showActions} from "@/components/AppDialog";
import {useLongPress} from "@/lib/useLongPress";
import {useState,useEffect,useCallback,useRef} from "react";
import {createPortal} from "react-dom";
import Calendar from "./Calendar";
import Friends from "./Friends";
import {Share2,LockKeyhole,Ellipsis,FileText,Pencil,Bell,X,ArrowLeft,Plus,Users,Clock,Check,Circle,CheckCircle2,Zap,Trash2,BellRing,CalendarDays} from "lucide-react";
import {useBack} from "../lib/useBack";
import {isDemo,supabase} from "@/lib/supabase";

type Contact={person:string,username:string,incoming:boolean,accepted:boolean,shared:string[]};
type Item={note_id?:string|null,shared_by:string|null,id:string,title:string,due_at:string,priority:"High"|"Medium"|"Low",sensitive:boolean,done:boolean};
const rank={High:0,Medium:1,Low:2};
const field="rounded-xl border border-zinc-400/50 px-3 py-2 bg-white dark:bg-zinc-900 min-w-0";
const primary="rounded-xl bg-indigo-600 text-white font-semibold px-4 py-3";
export default function Reminders({navigation,calendar,setCalendar,allowNepali,uid,visible,open,show,request,counts,noteTitle,visit}:{navigation:React.ReactNode;calendar:boolean;setCalendar:(open:boolean)=>void;allowNepali:boolean,request:{id:string,title:string}|null,counts:(value:Record<string,number>)=>void,noteTitle:(id:string)=>string,visit:(id:string)=>void,uid:string,visible:boolean,open:boolean,show:(value:boolean)=>void}){
 const hold=useLongPress();
 const [items,set]=useState<Item[]>([]), [error,warn]=useState("");
 const [now,tick]=useState(0), [busy,wait]=useState(false);
 const [contacts,setContacts]=useState<Contact[]>([]);
 const [filter,select]=useState("Agenda"),[panel,pane]=useState("");
 const [priority,choose]=useState<Item["priority"]>("Medium"),[when,schedule]=useState("");

 useBack(calendar,()=>setCalendar(false),18);
 useBack((open||calendar)&&!!panel,()=>pane(""),19);
 const [editing,edit]=useState<Item|null>(null),[known,verified]=useState(false);
 function localTime(value:string){
   const d=new Date(value);
   return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16)
 }
 const [link,attach]=useState<string|null>(null);
 useEffect(()=>{
   const result:Record<string,number>={};
   for(const i of items)if(i.note_id&&!i.done)result[i.note_id]=(result[i.note_id]||0)+1;
   counts(result)
 },[items,counts]);
 useEffect(()=>{
   if(request){compose(null,request.id)}
 },[request]);
 function compose(i:Item|null,id:string|null=null){
   attach(i?.note_id||id);
   edit(i);choose(i?.priority??"Medium");schedule(i?localTime(i.due_at):"");warn("");pane("new");
 }
 function access(i:Item){
   if(!known&&!isDemo)return "Sharing status unavailable";
   const names=contacts.filter(c=>c.shared.includes(i.id)).map(c=>"@"+c.username);
   return names.length?"Shared with "+names.join(", "):"Only you";
 }
 const version=useRef(0);
 const refresh=useCallback(async()=>{
   if(isDemo)return;
   const v=++version.current;
   const [{data,error},people]=await Promise.all([supabase.from("ns_reminders").select("*").eq("user_id",uid).order("due_at"),supabase.rpc("ns_reminder_contacts")]);
   if(version.current!==v)return;
   verified(!people.error);
   if(people.error)warn("Unable to load friends.");
   else setContacts(people.data as Contact[]);
   if(error)warn("Unable to sync reminders.");
   else set(data as Item[]);
 },[uid]);
 useEffect(()=>{
   const sync=()=>{tick(Date.now());void refresh()};
   if(isDemo)set(["Review project sketches","Call the design team","Plan the weekend","Send meeting notes"].map((title,k)=>({title,id:String(k),priority:(["High","Medium","Low","Medium"] as const)[k],sensitive:k===0,shared_by:null,done:k===3,due_at:new Date(Date.now()+[30,180,1480,-60][k]*60000).toISOString()})));
   sync();
   const clock=setInterval(()=>tick(Date.now()),1000), poll=setInterval(sync,30000);
   window.addEventListener("focus",sync);
   return ()=>{clearInterval(clock);clearInterval(poll);window.removeEventListener("focus",sync)};
 },[refresh]);
 const pending=items.filter(i=>!i.done);
 const due=pending.filter(i=>Date.parse(i.due_at)<=now).sort((a,b)=>rank[a.priority]-rank[b.priority]);
 const urgent=due[0];
 async function save(task:PromiseLike<{error:unknown}>,form?:HTMLFormElement){
   if(busy)return;
   wait(true);warn("");
   try{
     if((await task).error)throw Error();
     if(form){pane("");if(!editing)select("Agenda");schedule("");choose("Medium")}await refresh();
   }catch{warn("Change failed. Please try again.")}
   finally{wait(false)}
 }

 const sameDay=(i:Item)=>new Date(i.due_at).toDateString()===new Date(now).toDateString();
 const next=pending.find(i=>Date.parse(i.due_at)>now);
 const groups:Record<string,Item[]>={
   Agenda:pending,Today:pending.filter(sameDay),Shared:items.filter(i=>i.shared_by||contacts.some(c=>c.shared.includes(i.id))),Completed:items.filter(i=>i.done)
 };
 const shown=groups[filter];
 const time=(i:Item)=>new Date(i.due_at).toLocaleTimeString([],{hour:"numeric",minute:"2-digit"});
 const day=(i:Item)=>sameDay(i)?"Today":new Date(i.due_at).toLocaleDateString([],{weekday:"short",month:"short",day:"numeric"});
 const colors={High:"bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200",Medium:"bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200",Low:"bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-200"};
 function change(i:Item,patch:Partial<Item>|null){
   if(isDemo){set(old=>patch?old.map(x=>x.id===i.id?{...x,...patch}:x):old.filter(x=>x.id!==i.id));return}
   const table=supabase.from("ns_reminders");
   void save((patch?table.update(patch):table.delete()).eq("id",i.id).eq("due_at",i.due_at));
 }
 async function deleteReminder(i:Item){
   const message=i.shared_by?"Remove your copy of “"+i.title+"”?":"Delete “"+i.title+"” and all shared copies?";
   if(await confirmAction(message,i.shared_by?"Remove copy":"Delete reminder"))change(i,null);
 }
 function reminderActions(i:Item){
   if(busy)return;
   showActions(i.title,Bell,[
     {label:i.done?"Reopen reminder":"Mark complete",icon:CheckCircle2,run:()=>change(i,{done:!i.done})},
     ...(!i.shared_by?[{label:"Edit reminder",icon:Pencil,run:()=>compose(i)}]:[]),
     ...(!i.done?[{label:"Snooze 10 min",icon:Clock,run:()=>change(i,{due_at:new Date(Date.now()+600000).toISOString()})}]:[]),
     ...(i.note_id?[{label:"Open linked note",icon:FileText,run:()=>{setCalendar(false);visit(i.note_id!)}}]:[]),
     {label:i.shared_by?"Remove copy":"Delete reminder",icon:Trash2,danger:true,run:()=>void deleteReminder(i)}
   ]);
 }
 const snooze=(i:Item)=><button disabled={busy} className={field+" text-sm text-zinc-900 dark:text-white"} onClick={()=>change(i,{due_at:new Date(Date.now()+600000).toISOString()})}>Snooze 10 min</button>;
 const add=<button aria-label="New reminder" onClick={()=>compose(null)} className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 text-white font-semibold px-3 min-h-11 shadow-sm text-sm"><Plus size={18}/><span>New<span className="hidden sm:inline"> reminder</span></span></button>;
 const focus=due[0]||next;
 return <>
 {visible&&<button aria-label="Reminders" title="Reminders" className="relative p-1" onClick={()=>show(true)}><Bell size={21}/>{due.length>0&&<span className="absolute -top-2 -right-1 bg-red-600 text-white rounded-full px-1 text-xs">{due.length}</span>}</button>}
 {now>0&&createPortal(<>
 {(open||calendar)&&<section aria-label={calendar?"Calendar":"Reminders"} className="fixed inset-0 z-[9998] overflow-auto overscroll-contain bg-slate-50 text-slate-950 dark:bg-zinc-950 dark:text-white">
 <header className="sticky top-0 z-10 border-b border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
 <div className="max-w-3xl mx-auto flex items-center justify-between px-4 sm:px-8 py-4">
 <button className="flex items-center gap-2 font-semibold text-sm" onClick={()=>{pane("");if(calendar)setCalendar(false);else show(false)}}><ArrowLeft size={18}/>NoteStuff</button>
 {isDemo?<span className="text-xs">Demo · Changes reset on reload</span>:<button className="flex gap-2 items-center text-sm font-semibold" onClick={()=>pane("friends")}><Users size={18}/>Friends{contacts.some(c=>!c.accepted&&c.incoming)&&<span className="rounded-full size-2 bg-rose-500"/>}</button>}
 </div></header>
 {calendar?<Calendar actions={reminderActions} allowNepali={allowNepali} now={now} items={items} edit={i=>compose(i)} add={day=>{
   compose(null);
   schedule(localTime(day.toISOString()).slice(0,10)+"T09:00");
 }}/>:<div className="max-w-3xl mx-auto px-4 sm:px-8 pt-4 sm:pt-7 pb-32">
 <div className="flex items-center justify-between gap-2 mb-4">
 <div><h1 className="font-bold text-[26px] leading-tight sm:text-3xl tracking-tight">Reminders</h1>
 <p className="text-sm text-slate-600 dark:text-zinc-400 mt-0.5">{new Date(now).toLocaleDateString([],{weekday:"long",month:"long",day:"numeric"})}</p></div>{add}</div>
 <div className="rounded-2xl px-4 pt-4 sm:px-5 text-white bg-linear-to-br from-indigo-800 via-indigo-700 to-violet-600">
 <div className="flex items-center gap-2 text-xs font-bold tracking-widest uppercase text-indigo-100">
 <BellRing size={16} className="text-amber-200"/>{due.length?due.length+" overdue":next?"Up next":"All clear"}
 {focus&&<span className="ml-auto rounded-full bg-white/15 px-2 py-1 normal-case tracking-normal font-medium text-white">{focus.priority} priority</span>}</div>
 <h2 className="mt-2 font-semibold text-xl sm:text-2xl break-words line-clamp-2">{focus?.title||"Nothing pending"}</h2>
 <p className="mt-1 text-sm text-indigo-100">{focus?day(focus)+" · "+time(focus):"Your next reminder will appear here."}</p>
 <div className="grid grid-cols-3 mt-3 border-t border-white/20 py-3 text-center text-xs divide-x divide-white/20 tabular-nums">
 {[[groups.Today.length,"Today"],[pending.length,"Pending"],[groups.Completed.length,"Done"]].map(([n,label])=><span key={label} className="flex flex-wrap items-center justify-center gap-1.5"><strong className="text-base">{n}</strong>{label}</span>)}
 </div></div>
 <nav aria-label="Filter reminders" className="grid grid-cols-[1fr_0.85fr_1fr_1.3fr] sm:grid-cols-4 rounded-xl p-1 bg-slate-200/70 dark:bg-zinc-900 mt-4 mb-4">
 {Object.keys(groups).map(name=><button key={name} aria-pressed={filter===name} onClick={()=>select(name)} className={"min-h-10 rounded-lg text-xs min-[380px]:text-sm font-semibold "+(filter===name?"bg-white shadow-sm text-indigo-700 dark:bg-indigo-500/25 dark:text-indigo-200":"text-slate-600 dark:text-zinc-300")}>{name}</button>)}
 </nav>
 {!panel&&error&&<p role="alert">{error}</p>}
 {!shown.length&&<div className="text-center p-8 rounded-3xl bg-white dark:bg-zinc-900"><CalendarDays className="mx-auto text-indigo-500 mb-3" size={32}/><h3 className="font-semibold">{filter==="Agenda"?"Create your first reminder":filter==="Shared"?"No shared reminders":filter==="Today"?"Nothing due today":"No completed reminders yet"}</h3>
 {filter==="Shared"&&!isDemo&&<button className="text-indigo-500 py-2" onClick={()=>pane("friends")}>Find friends</button>}</div>}
 {shown.map((i,index)=>{
 const late=!i.done&&Date.parse(i.due_at)<=now;
 const label=(x:Item)=>!x.done&&Date.parse(x.due_at)<=now?"Overdue":day(x);
 const count=contacts.filter(c=>c.shared.includes(i.id)).length;
 return <div key={i.id}>
 {(!index||label(shown[index-1])!==label(i))&&<h3 className={"mt-5 mb-2 font-semibold text-sm "+(late?"text-rose-500":"")}>{label(i)}</h3>}
 <article {...hold(()=>reminderActions(i))} className="relative pl-12 pr-3 pt-3 pb-2 sm:pl-14 sm:pr-4 mb-2.5 rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-sm">
 <button disabled={busy} aria-label={(i.done?"Reopen ":"Complete ")+i.title} className="absolute left-0.5 sm:left-1.5 top-0.5 size-11 grid place-items-center text-indigo-500 dark:text-indigo-400" onClick={()=>change(i,{done:!i.done})}>{i.done?<CheckCircle2/>:<Circle/>}</button>
 <div className="flex-1 min-w-0">
 <h4 className={"font-semibold break-words text-base leading-6 pr-8 "+(i.done?"line-through opacity-60":"")}>{i.title}</h4>
 <div className="flex flex-wrap gap-x-3 gap-y-1 items-center mt-1.5 text-xs font-medium text-slate-600 dark:text-zinc-300">
 <span className={"px-2 py-0.5 rounded-full "+colors[i.priority]}>{i.priority}</span>
 <span className="flex gap-1 items-center"><Clock size={14}/>{late&&day(i)+" · "}{time(i)}</span>
 {!i.shared_by&&<span className="flex items-center gap-1 min-w-0">{count?<Users size={14} className="shrink-0"/>:<LockKeyhole size={13} className="shrink-0"/>}<span className="break-words">{access(i)}</span></span>}
 {i.sensitive&&<span className="flex items-center gap-1"><Zap size={14}/>Time sensitive</span>}
 </div>
 {i.note_id&&<button className="mt-3 text-sm font-semibold text-indigo-600 dark:text-indigo-300 text-left break-words" onClick={()=>visit(i.note_id!)}>Open note · {noteTitle(i.note_id)} ↗</button>}
 {late&&<div className="mt-3">{snooze(i)}</div>}
 {!i.shared_by&&<div className="relative mt-2 border-t border-slate-200 dark:border-zinc-800 min-h-10 text-sm">
 <button className="absolute left-0 top-0 inline-flex items-center gap-1.5 font-semibold text-indigo-600 dark:text-indigo-300 min-h-10" onClick={()=>compose(i)}><Pencil size={15}/>Edit</button>
 {!isDemo&&known&&(!i.done||count>0)&&
 <details>
 <summary className="ml-auto w-fit list-none [&::-webkit-details-marker]:hidden flex items-center gap-1.5 min-h-10 cursor-pointer font-semibold text-indigo-600 dark:text-indigo-300"><Share2 size={15}/>{count?"Manage sharing":"Share"}</summary>
 <small>Friends only receive a copy after you confirm. Later edits stay private.</small>
 {!contacts.some(c=>c.accepted)&&<p>Use Friends to add someone first.</p>}
 {contacts.filter(c=>c.accepted&&(!i.done||c.shared.includes(i.id))).map(c=>{
 const active=c.shared.includes(i.id);
 return <div className="flex items-center justify-between py-2 gap-2" key={c.person}>
 <span className="break-all">@{c.username}</span>
 <button disabled={busy} className={field} onClick={async()=>{if(active||await confirmAction("Share a copy of “"+i.title+"” with @"+c.username+"? They will see the reminder title, time and priority. Linked notes stay private.","Share reminder",false))void save(supabase.rpc("ns_share_reminder",{item:i.id,person:c.person,enabled:!active}))}}>{active?"Stop sharing":"Share"}</button></div>
 })}
 </details>}
 </div>}
 {i.shared_by&&!isDemo&&<p className="text-sm my-2 break-all">From @{contacts.find(c=>c.person===i.shared_by)?.username??"friend"}</p>}
 </div>
 <button className="absolute top-0.5 right-0.5 size-11 grid place-items-center text-zinc-500 dark:text-zinc-300 hover:text-indigo-500" disabled={busy} aria-label={"Options for "+i.title} aria-haspopup="dialog" onClick={()=>reminderActions(i)}><Ellipsis size={20}/></button>
 </article></div>})}
 <p className="text-xs text-slate-500 dark:text-zinc-400 my-5">Keep NoteStuff open for web alerts.</p>
 </div>}
 {!panel&&!calendar&&navigation}
 {panel&&<div className="fixed inset-0 z-20 bg-slate-950/50 flex items-end sm:items-center justify-center backdrop-blur-sm" onClick={e=>{if(e.target===e.currentTarget)pane("")}}>
 <section role="dialog" aria-modal="true" aria-label={panel==="friends"?"Friends":editing?"Edit reminder":"New reminder"} className="w-full max-w-md bg-white dark:bg-zinc-900 rounded-t-3xl sm:rounded-3xl p-6 max-h-[94dvh] overflow-auto">
 <div className="flex items-center justify-between mb-5"><h2 className="font-bold text-2xl">{panel==="friends"?"Friends":editing?"Edit reminder":"New reminder"}</h2><button aria-label="Close" onClick={()=>pane("")}><X/></button></div>
 {panel==="friends"?<Friends me={uid} changed={()=>void refresh()}/>:<form className="grid gap-4" onSubmit={e=>{
 e.preventDefault();const form=e.currentTarget,title=String(new FormData(form).get("title")).trim(),date=new Date(when);
 const unchanged=editing&&when===localTime(editing.due_at);
 if(!title||(!unchanged&&!(date.getTime()>Date.now())))return warn("Enter a title and a future time.");
 const values={note_id:link,title,due_at:unchanged&&editing?editing.due_at:date.toISOString(),priority,sensitive:new FormData(form).has("sensitive")};
 if(editing){
   if(isDemo){set(old=>old.map(i=>i.id===editing.id?{...i,...values}:i).sort((a,b)=>Date.parse(a.due_at)-Date.parse(b.due_at)));pane("");warn("");return}
   void save(supabase.rpc("ns_edit_own_reminder",{item:editing.id,previous_due:editing.due_at,new_title:title,new_due:values.due_at,new_priority:priority,time_sensitive:values.sensitive}),form);return
 }
 if(isDemo){set(old=>[...old,{...values,id:String(Date.now()),shared_by:null,done:false}].sort((a,b)=>Date.parse(a.due_at)-Date.parse(b.due_at)));pane("");select("Agenda");warn("");schedule("");choose("Medium");return}
 void save(supabase.from("ns_reminders").insert({user_id:uid,...values}),form)
 }}>
 <p className="text-sm">{editing?access(editing)+" · Edits stay on your copy.":"Only you · Share separately after saving."}</p>
 {link&&<p className="text-sm rounded-xl bg-indigo-50 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200 p-3 break-words">Linked note · {noteTitle(link)}<br/><small>Only you can use this link.</small></p>}
 <input required autoFocus defaultValue={editing?.title??(link?"Review note":"")} name="title" maxLength={120} className={field+" text-lg w-full"} placeholder="What should you remember?"/>
 <label className="grid gap-2 font-medium min-w-0">Date and time<input required type="datetime-local" className={field+" w-full"} value={when} onChange={e=>schedule(e.target.value)}/></label>
 <div className="flex gap-2">{["In 30 min","In 1 hour","Tomorrow 9 AM"].map((x,k)=><button key={x} type="button" className="bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-200 rounded-full px-3 py-2 text-xs" onClick={()=>{
 const d=new Date(Date.now()+(k+1)*1800000);if(k===2){d.setTime(Date.now());d.setDate(d.getDate()+1);d.setHours(9,0)}
 schedule(new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16))
 }}>{x}</button>)}</div>
 <fieldset><legend className="mb-2 font-medium">Priority</legend><div className="flex gap-2">{(["High","Medium","Low"] as const).map(p=><button key={p} type="button" aria-pressed={p===priority} className={"flex-1 py-3 text-sm font-semibold rounded-xl "+colors[p]+(p===priority?" ring-2 ring-indigo-500 ring-offset-2":"")} onClick={()=>choose(p)}>{p}</button>)}</div></fieldset>
 <label className="flex items-center gap-2 py-2"><Zap size={18}/> Time sensitive<input type="checkbox" name="sensitive" defaultChecked={editing?.sensitive} className="ml-auto size-5 accent-indigo-600"/></label>
 <button disabled={busy} className={primary}>{editing?"Save changes":"Save reminder"}</button>
 </form>}
 <p role="alert" className="text-rose-500">{error}</p>
 </section></div>}
 </section>}
 {urgent&&(urgent.priority==="High"||!open)&&<div role="alert" className={"fixed z-[10000] p-6 shadow-xl "+(urgent.priority==="High"?"inset-0 bg-indigo-950 text-white grid place-items-center":"bottom-4 right-4 left-4 md:left-auto md:w-96 bg-white text-zinc-900 rounded-2xl")}>
 <div className="max-w-lg break-words"><Bell/>{urgent.shared_by&&<p>From @{contacts.find(c=>c.person===urgent.shared_by)?.username??"friend"}</p>}<p>{urgent.priority} priority {urgent.sensitive?"· Time sensitive":""} · {new Date(urgent.due_at).toLocaleString()}</p>
 <h2 className="text-2xl font-bold my-4">{urgent.title}</h2>{urgent.note_id&&urgent.priority!=="High"&&<button className="mb-4 underline" onClick={()=>{visit(urgent.note_id!)}}>Open note ↗</button>}<div className="text-zinc-900 dark:text-white"><div className="flex gap-3 flex-wrap"><button disabled={busy} className={primary+" flex gap-2"} onClick={()=>change(urgent,{done:true})}><Check/>Done</button>{snooze(urgent)}</div></div>{error}</div></div>}
 </>,document.body)}
 </>
}