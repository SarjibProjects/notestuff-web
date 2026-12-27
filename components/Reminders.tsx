"use client";
import {useState,useEffect,useCallback,useRef} from "react";
import {createPortal} from "react-dom";
import Friends from "./Friends";
import {Bell,X} from "lucide-react";
import {supabase} from "@/lib/supabase";

type Contact={person:string,username:string,accepted:boolean,shared:string[]};
type Item={shared_by:string|null,id:string,title:string,due_at:string,priority:"High"|"Medium"|"Low",sensitive:boolean,done:boolean};
const rank={High:0,Medium:1,Low:2};
const field="rounded-xl border border-zinc-400/50 px-3 py-2 bg-white dark:bg-zinc-900 min-w-0";
const primary="rounded-xl bg-indigo-600 text-white font-semibold px-4 py-3";
export default function Reminders({uid,visible,open,show}:{uid:string,visible:boolean,open:boolean,show:(value:boolean)=>void}){
 const [items,set]=useState<Item[]>([]), [error,warn]=useState("");
 const [now,tick]=useState(0), [busy,wait]=useState(false);
 const [contacts,setContacts]=useState<Contact[]>([]);
 const version=useRef(0);
 const refresh=useCallback(async()=>{
   const v=++version.current;
   const [{data,error},people]=await Promise.all([supabase.from("ns_reminders").select("*").eq("user_id",uid).order("due_at"),supabase.rpc("ns_reminder_contacts")]);
   if(version.current!==v)return;
   if(people.error)warn("Unable to load friends.");
   else setContacts(people.data as Contact[]);
   if(error)warn("Unable to sync reminders.");
   else set(data as Item[]);
 },[uid]);
 useEffect(()=>{
   const sync=()=>{tick(Date.now());void refresh()};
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
     form?.reset();await refresh();
   }catch{warn("Change failed. Please try again.")}
   finally{wait(false)}
 }
 function actions(i:Item){
   const change=(patch:Partial<Item>)=>save(supabase.from("ns_reminders").update(patch).eq("id",i.id).eq("due_at",i.due_at));
   return <div className="flex flex-wrap gap-2 mt-3">
     {!i.done&&<><button disabled={busy} className={primary} onClick={()=>change({done:true})}>Done</button>
     {Date.parse(i.due_at)<=now&&<button disabled={busy} className={field} onClick={()=>change({due_at:new Date(Date.now()+600000).toISOString()})}>Snooze 10 min</button>}</>}
     {open&&<button disabled={busy} className="text-rose-500 px-2" onClick={()=>confirm(i.shared_by?"Remove your copy?":"Delete this reminder and all shared copies?")&&save(supabase.from("ns_reminders").delete().eq("id",i.id))}>Delete</button>}
   </div>
 }
 return <>
 {visible&&<button aria-label="Reminders" title="Reminders" className="relative p-1" onClick={()=>show(true)}><Bell size={21}/>{due.length>0&&<span className="absolute -top-2 -right-1 bg-red-600 text-white rounded-full px-1 text-xs">{due.length}</span>}</button>}
 {now>0&&createPortal(<>
 {open&&<div className="fixed inset-0 z-[9998] bg-black/50 grid place-items-center p-3">
 <section role="dialog" aria-label="Reminders" className="bg-white dark:bg-zinc-900 dark:text-white rounded-3xl p-5 w-full max-w-lg max-h-[92dvh] overflow-auto">
 <div className="flex justify-between mb-4"><h2 className="text-xl font-bold">Reminders</h2><button aria-label="Close" onClick={()=>show(false)}><X/></button></div>
 <Friends me={uid} changed={()=>void refresh()}/>
 <form className="grid gap-3" onSubmit={e=>{
 e.preventDefault();const form=e.currentTarget,d=new FormData(form),title=String(d.get("title")).trim(),date=new Date(String(d.get("date")));
 if(!title||!(date.getTime()>Date.now()))return warn("Enter a title and a future time.");
 void save(supabase.from("ns_reminders").insert({user_id:uid,title,due_at:date.toISOString(),priority:d.get("priority"),sensitive:d.has("sensitive")}),form)
 }}>
 <input required name="title" maxLength={120} className={field} placeholder="What should you remember?"/>
 <input required aria-label="Local date and time" className={field} name="date" type="datetime-local"/>
 <select aria-label="Priority" name="priority" className={field} defaultValue="Medium">{Object.keys(rank).map(p=><option key={p}>{p}</option>)}</select>
 <label><input name="sensitive" type="checkbox"/> Time sensitive</label>
 <button disabled={busy} className={primary}>Add reminder</button>
 <small>Web alerts require NoteStuff to stay open.</small>
 </form>
 <p role="alert">{error}</p>
 {[...pending,...items.filter(i=>i.done)].map(i=><article key={i.id} className="border-t mt-4 pt-3 break-words">
 <small>{i.done?"Completed":Date.parse(i.due_at)<=now?"Overdue":i.priority} · {new Date(i.due_at).toLocaleString()}{i.sensitive?" · Time sensitive":""}</small>
 <h3 className="font-semibold">{i.title}</h3>
 {i.shared_by?<p className="text-sm">From @{contacts.find(c=>c.person===i.shared_by)?.username??"friend"}</p>:
 <details className="mt-2">
 <summary className="cursor-pointer text-indigo-600 dark:text-indigo-300">Share with friends · {contacts.filter(c=>c.shared.includes(i.id)).length}</summary>
 <small>Everyone snoozes and completes separately. Stopping sharing removes their copy.</small>
 {!contacts.some(c=>c.accepted)&&<p>Add a friend above to start sharing.</p>}
 {contacts.filter(c=>c.accepted&&(!i.done||c.shared.includes(i.id))).map(c=>{
 const active=c.shared.includes(i.id);
 return <div className="flex items-center justify-between py-2 gap-2" key={c.person}>
 <span className="break-all">@{c.username}</span>
 <button disabled={busy} className={field} onClick={()=>void save(supabase.rpc("ns_share_reminder",{item:i.id,person:c.person,enabled:!active}))}>{active?"Stop sharing":"Share"}</button></div>
 })}
 </details>}
 {actions(i)}</article>)}
 </section></div>}
 {urgent&&(urgent.priority==="High"||!open)&&<div role="alert" className={"fixed z-[10000] p-6 shadow-xl "+(urgent.priority==="High"?"inset-0 bg-indigo-950 text-white grid place-items-center":"bottom-4 right-4 left-4 md:left-auto md:w-96 bg-white text-zinc-900 rounded-2xl")}>
 <div className="max-w-lg break-words"><Bell/>{urgent.shared_by&&<p>From @{contacts.find(c=>c.person===urgent.shared_by)?.username??"friend"}</p>}<p>{urgent.priority} priority {urgent.sensitive?"· Time sensitive":""} · {new Date(urgent.due_at).toLocaleString()}</p>
 <h2 className="text-2xl font-bold my-4">{urgent.title}</h2><div className="text-zinc-900 dark:text-white">{actions(urgent)}</div>{error}</div></div>}
 </>,document.body)}
 </>
}