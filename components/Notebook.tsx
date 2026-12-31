import {removeFolder} from "../lib/removeFolder";
import {useBack} from "../lib/useBack";
import { useEffect, useState, useRef } from "react";
import styles from "./Notebook.module.css";
import { Trash2,Star,LayoutGrid,List,NotebookPen,Bell, Folder, Ellipsis, Search, Tag, ArrowUpDown, ChevronRight, FolderPlus, Plus } from "lucide-react";
import { supabase } from "@/lib/supabase";

import {categories,category,userTags,type Category,type Summary as Note} from "../lib/noteKinds";
import {paint,TypeChip} from "./NoteTree";
type Tree = { folders: Record<string, string>; locations: Record<string, string> };
const empty: Tree = { folders: {}, locations: {} };
const parent = (path: string) => path.split("/").slice(0,-1).join("/");
const leaf = (path: string) => path.split("/").pop();
const inside = (item: string, path: string) => item === path || item.startsWith(path + "/");

export default function Notebook({onNoteReminder,counts,onReminders,notes, open, create, tag, loading,kind=null,clear,choose,remove,library}: {
  onNoteReminder?:(note:Note)=>void;counts?:Record<string,number>;
  onReminders?:()=>void;
  remove?:(n:Note)=>void;library?:{path:string;query:string;az:boolean;scroll:number};
  choose?:(kind:Category)=>void;kind?:Category|null;clear?:()=>void;
  notes: Note[]; open: (n: Note) => void; create: (folder: string, active: Category|null) => void;
  tag: (id: string, name: string) => void; loading: boolean;
}) {
  const [menu,options]=useState<string|null>(null);
  const [tree, setTree] = useState<Tree>(empty);
  const [path, go] = useState(library?.path||"");
  const [query, search] = useState(library?.query||"");
  const [busy, setBusy] = useState(true);
  const [error, fail] = useState("");
  const [az, sort] = useState(library?.az||false);
  useEffect(()=>{if(library)Object.assign(library,{path,query,az})},[path,query,az,library]);
  useBack(!!menu,()=>options(null),5);
  useBack(!!query||!!path,()=>query?search(""):go(parent(path)));
  useEffect(() => {
    let current = true;
    supabase.auth.getUser().then(({data,error}) => {
      if (!current) return;
      if (error) { fail(error.message); return; }
      setTree(data.user?.user_metadata?.noteLibrary ?? empty);
      setBusy(false);
    });
    return () => { current = false; };
  }, []);
  async function persist(next: Tree, target = path) {
    if (busy) return;
    setBusy(true);
    fail("");
    try {
      const {data,error} = await supabase.auth.getUser();
      if (error) throw error;
      const latest = data.user?.user_metadata?.noteLibrary ?? empty;
      if (JSON.stringify(latest) !== JSON.stringify(tree)) {
        setTree(latest); go(""); throw new Error("Folders changed elsewhere. Please retry.");
      }
      const result = await supabase.auth.updateUser({data:{noteLibrary:next}});
      if (result.error) throw result.error;
      setTree(result.data.user?.user_metadata?.noteLibrary ?? next);
      go(target);
    } catch(e) { fail(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(false); }
  }
  const paths = Object.values(tree.folders).sort();
  function folder(old = "") {
    const input = prompt(old ? "Rename folder" : "New folder", old ? leaf(old) : "")?.trim();
    if (!input) return;
    const next = [old ? parent(old) : path, input].filter(Boolean).join("/");
    if (input.includes("/") || input.length > 60 || paths.includes(next)) {
      fail("Use a unique name up to 60 characters without a slash."); return;
    }
    const folders = {...tree.folders};
    if (old) {
      for (const [id,p] of Object.entries(folders)) if (inside(p,old)) folders[id] = next + p.slice(old.length);
    } else folders[crypto.randomUUID()] = next;
    if(kind)clear?.();setMode("notes");setLocal(null);void persist({...tree, folders}, next);
    search("");
  }
  function deleteFolder(p:string){
    const destination=parent(p)||"My Notes";
    if(!confirm('Delete “'+leaf(p)+'”? Notes and subfolders will move to “'+destination+'”. No notes will be deleted.'))return;
    void persist(removeFolder(tree,p),inside(path,p)?parent(p):path);
  }
  const q = query.toLowerCase().trim();
  const location = (n: Note) => tree.folders[tree.locations[n.id]] || "";
  const [local,setLocal]=useState<Category|null>(null);
  const [list,setList]=useState(false);
  const [mode,setMode]=useState<"notes"|"favorites"|"folders">("notes");
  const [stars,setStars]=useState<string[]>(()=>{
    try{return JSON.parse(localStorage.getItem("ns-stars")||"[]")}catch{return []}
  });
  function toggle(id:string){
    const next=stars.includes(id)?stars.filter(x=>x!==id):[...stars,id];
    setStars(next);
    try{localStorage.setItem("ns-stars",JSON.stringify(next))}catch{}
  }
  useBack(mode!=="notes",()=>setMode("notes"),4);
  function reset(next:typeof mode){
    if(kind&&next==="notes")clear?.();
    setLocal(null);search("");go("");setMode(next);
  }
  const active=mode==="notes"?(kind||local):null;
  useBack(!!local,()=>setLocal(null),3);
  const shown = notes.filter(n => (mode!=="favorites"||stars.includes(n.id))&&(!active||category(n)===active)&&(q ? [n.title,n.heading,category(n),location(n),...userTags(n)].join(" ").toLowerCase().includes(q) : active || !path || location(n)===path));
  if (az) shown.sort((a,b) => (a.title||"").localeCompare(b.title||""));
  const children = active||mode==="favorites"?[]:paths.filter(p => q ? p.toLowerCase().includes(q) : parent(p) === path);
  const action = "rounded-xl ring-1 ring-slate-200 dark:ring-zinc-700 shadow-sm px-3 py-2.5 text-sm font-medium inline-flex gap-2 items-center disabled:opacity-50";
  const restored = useRef(false);
  const here = Object.keys(tree.folders).find(k => tree.folders[k] === path);
  return <section onScroll={e=>{if(library)library.scroll=e.currentTarget.scrollTop}} ref={el=>{if(el&&library&&!busy&&!loading&&!restored.current){restored.current=true;el.scrollTop=library.scroll}}} className={styles.library+" h-full overflow-auto space-y-4"}>
    <div className="flex gap-2 items-center">
      <label className="flex items-center gap-2 px-3 bg-white dark:bg-zinc-900 rounded-xl ring-1 ring-slate-200 dark:ring-zinc-700 focus-within:ring-indigo-400 min-w-0 flex-1 sm:basis-auto flex-1"><Search size={17} className="text-slate-400"/><input type="search" className="min-w-0 flex-1 py-3 text-sm bg-transparent outline-none" placeholder="Search notes, tags and folders" value={query} onChange={e=>search(e.target.value)}/></label>
      <button aria-label="Change layout" className="p-2" onClick={()=>setList(!list)}>{list?<LayoutGrid/>:<List/>}</button>
    </div>
    <div className="flex items-center justify-between flex-wrap gap-2">
      <h1 className={styles.title}>{mode==="favorites"?"Favorites":mode==="folders"?"Folders":"My notes"}</h1>
      <div className={styles.tools}>
      <button className={action} onClick={()=>sort(!az)}><ArrowUpDown size={15}/>{az ? "A–Z" : "Recent"}</button>
      {!active&&<button className={action} disabled={busy} onClick={()=>folder()}><FolderPlus size={18}/> Folder</button>}
      <button className={action+" ml-auto bg-indigo-600 hover:bg-indigo-700 text-white"} onClick={()=>create(here || "",active)}><Plus size={18}/> New note</button>
    </div>
    </div>
    <nav className="flex gap-2 flex-wrap items-center text-sm">
      <button onClick={()=>reset("notes")}>My Notes</button>
      <button className="hidden md:flex" onClick={()=>reset("favorites")}>Favorites</button>
      {kind&&mode==="notes"&&<><ChevronRight size={14}/><TypeChip kind={kind}/></>}
      <span className="text-slate-500 dark:text-slate-400 text-xs">{shown.length} {shown.length===1?"note":"notes"}</span>
      {onReminders&&<button type="button" onClick={onReminders} className="ml-auto inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-semibold text-indigo-700 bg-indigo-100 hover:bg-indigo-200 dark:bg-indigo-950 dark:text-indigo-200"><Bell size={16}/>Reminders</button>}
      {path && path.split("/").map((part,i,all)=><button key={i} className="flex items-center gap-1" onClick={()=>{go(all.slice(0,i+1).join("/"));search("");}}><ChevronRight size={14}/>{part}</button>)}
      {here && !q && <><button disabled={busy} className="text-indigo-500 ml-auto" onClick={()=>folder(path)}>Rename</button>
      <button disabled={busy} className="text-red-700 dark:text-red-300" onClick={()=>deleteFolder(path)}>Delete folder</button></>}
    </nav>
    {error && <p role="alert" className="text-red-500">{error}</p>}
    <div className={styles.filters}>
      <button aria-pressed={!active} onClick={()=>{if(kind)clear?.();setLocal(null);setMode("notes")}}>All</button>
      {categories.map(k=>{const [Icon]=paint[k];return <button key={k} aria-pressed={active===k} onClick={()=>{setMode("notes");if(choose&&(kind||(!path&&!q)))choose(k);else setLocal(k)}}><Icon size={16}/>{k}</button>})}
    </div>
    <div className={styles.grid+(list?" "+styles.list:"")}>
      {children.map(p=><div key={p} className="flex items-center min-w-0 rounded-2xl pr-1 text-left bg-amber-50 text-amber-900 dark:bg-amber-950/50 dark:text-amber-200 dark:ring-amber-800 ring-1 ring-amber-200"><button className="min-w-0 flex-1 flex gap-2 items-center py-4 pl-3" onClick={()=>{setMode("notes");go(p);search("");}}><Folder size={24} className="text-amber-500 shrink-0"/><span className="truncate">{q?p:leaf(p)}</span></button>
        <button type="button" disabled={busy} aria-label={"Delete folder "+p} title="Delete folder" className="p-3 rounded-xl hover:bg-red-100 hover:text-red-800" onClick={()=>deleteFolder(p)}><Trash2 size={17}/></button>
      </div>)}
      {mode!=="folders"&&shown.map(n=>{
        const type=category(n),[,color,background]=paint[type];
        const [Icon]=paint[type], star=stars.includes(n.id);
        const paper=type==="Meeting notes"||n.first==="sticky"?"linear-gradient(-45deg,#efcf62 16px,#fff1b2 17px)":type==="Freeform"&&n.first==="text"?"#f7ecde":type==="Flowchart"?"#fde5de":background;
        return <article key={n.id} className={styles.card} style={{"--paper":paper,"--ink":color} as React.CSSProperties}>
          <div className="flex items-center">
            <span className={styles.label} style={{color}}><Icon size={16}/>{type}</span>
            <button className="p-2" aria-label={"Favorite "+n.title} aria-pressed={star} onClick={()=>toggle(n.id)}><Star size={17} fill={star?"#ffbf44":"none"}/></button>
            <button className="py-2 px-1" aria-label={"Options for "+n.title} aria-expanded={menu===n.id} onClick={()=>options(menu===n.id?null:n.id)}><Ellipsis size={18}/></button>
          </div>
          <button onClick={()=>open(n)} className={styles.open}>{n.title||"Untitled"}</button>
          <div className={styles.preview}><Preview note={n}/></div>
          <div className="flex flex-wrap gap-1 text-xs items-center mt-auto">
            <Folder size={13}/><span className="truncate flex-1">{location(n)||"My Notes"}</span>
            {onNoteReminder&&<button className="p-2 flex gap-1" aria-label="Add reminder" onClick={()=>onNoteReminder(n)}><Bell size={15}/>{counts?.[n.id]||""}</button>}
            <button aria-label="Add tag" className="py-2 px-1" onClick={()=>{const t=prompt("Add tag");if(t?.trim())tag(n.id,t.trim())}}><Tag size={14}/></button>
          </div>
          {userTags(n).length>0&&<footer className="truncate text-xs">{userTags(n).map(t=>"#"+t).join(" ")}</footer>}
          {menu===n.id&&<time className="text-xs">{new Date(n.updated_at).toLocaleString()}</time>}
          {menu===n.id&&<>{onNoteReminder&&<button className="relative z-10 p-3 text-sm text-left" onClick={()=>{options(null);onNoteReminder(n)}}>Add reminder</button>}<label className="relative z-10 p-3 text-xs border-t border-slate-100 dark:border-zinc-800">Move to
          <select disabled={busy} value={tree.locations[n.id] || ""} className="block w-full mt-1 rounded-lg p-2 bg-slate-100 dark:bg-zinc-800" onChange={e=>{
            const locations={...tree.locations};
            if(e.target.value) locations[n.id]=e.target.value; else delete locations[n.id];
            options(null);void persist({...tree,locations});
          }}><option value="">My Notes</option>{Object.entries(tree.folders).map(([id,p])=><option key={id} value={id}>{p}</option>)}</select>
        </label><button className="relative z-10 py-3 text-sm font-medium text-red-600 dark:text-red-300" onClick={()=>{options(null);remove?.(n)}}>Delete note</button></>}
      </article>})}
    </div>
    {loading || busy && !error ? <p>Loading…</p> : (mode==="folders"||!shown.length) && !children.length && <p>{q ? "No matches." : "No notes here yet."}</p>}
    <div className={styles.dock}>
      <button aria-pressed={mode==="notes"} onClick={()=>reset("notes")}><NotebookPen/>Notes</button>
      <button aria-pressed={mode==="favorites"} onClick={()=>reset("favorites")}><Star/>Favorites</button>
      <button aria-label="New note" onClick={()=>create(here||"",active)}><Plus size={28}/></button>
      <button onClick={onReminders}><Bell/>Reminders</button>
      <button aria-pressed={mode==="folders"} onClick={()=>reset("folders")}><Folder/>Folders</button>
    </div>
  </section>;
}

type Row={text?:string}[];
function Preview({note:n}:{note:Note&{row0?:Row;row1?:Row;row2?:Row;row3?:Row;excerpt?:string;body?:string;diagram?:string;stroke0?:number[];stroke1?:number[];stroke2?:number[]}}){
  const kind=category(n);
  if(kind==="Text")return <p>{n.heading&&<strong>{n.heading}<br/></strong>}{n.body?.slice(0,180)}</p>;
  if(n.diagram||kind==="Mermaid"||kind==="Flowchart")return <DiagramThumbnail source={n.diagram||""} kind={kind}/>;
  const rows=[n.row0,n.row1,n.row2,n.row3].filter((r):r is Row=>Array.isArray(r));
  if(kind==="Checklist"){
    const tasks=rows.slice(1).filter(r=>r[1]?.text?.trim());
    const done=tasks.filter(r=>r[0]?.text==="✓").length;
    return tasks.length?<>{tasks.map((r,i)=><div key={i} className="truncate leading-6">{r[0]?.text==="✓"?<s>☑ {r[1].text}</s>:"☐ "+r[1].text}</div>)}<progress aria-label="Visible tasks complete" max={tasks.length} value={done}/><small className="block">{done}/{tasks.length} shown complete</small></>:<p>☐ {n.caption||"Checklist"}</p>
  }
  if(rows.length)return <table><tbody>{rows.map((row,i)=><tr key={i}>{row.slice(0,3).map((cell,j)=><td key={j}>{cell?.text||" "}</td>)}</tr>)}</tbody></table>;
  const lines=[n.stroke0,n.stroke1,n.stroke2].filter((a):a is number[]=>Array.isArray(a)&&a.length>=4&&a.every(Number.isFinite)).map(a=>a.slice(0,4000));
  if(lines.length){
    const x=lines.flat().filter((_,i)=>i%2===0),y=lines.flat().filter((_,i)=>i%2===1);
    const l=Math.min(...x)-6,t=Math.min(...y)-6;
    return <svg aria-label="Sketch preview" viewBox={[l,t,Math.max(...x)-l+6,Math.max(...y)-t+6].join(" ")}>{lines.map((a,i)=><polyline key={i} points={a.join(" ")} fill="none" stroke="#6446aa" strokeWidth="2" vectorEffect="non-scaling-stroke"/>)}</svg>
  }
  if(n.body||n.excerpt)return <p>{(n.body||n.excerpt)?.slice(0,200)}</p>;
  const [Icon,color]=paint[kind];
  return <div className="h-full p-6" style={{color}}><Icon strokeWidth={1.2}/></div>
}
type Renderer = {
  initialize:(config:object)=>void;
  render:(id:string,source:string)=>Promise<{svg:string}>;
};
let engine:Promise<Renderer>|undefined;
let serial=0;
function loadRenderer(){
  if(!engine)engine=new Promise<Renderer>((resolve,reject)=>{
    const script=document.createElement("script");
    script.src="/diagrams/mermaid.min.js";
    script.onload=()=>{
      try{
        const api=(window as unknown as {mermaid:Renderer}).mermaid;
        api.initialize({startOnLoad:false,securityLevel:"strict",theme:"base",
          themeVariables:{primaryColor:"#eeedff",primaryTextColor:"#20204a",primaryBorderColor:"#6457c6",lineColor:"#596689",secondaryColor:"#ddf6ec",tertiaryColor:"#fff5dc",fontFamily:"Arial, sans-serif"},
          htmlLabels:false,flowchart:{htmlLabels:false},suppressErrorRendering:true,maxEdges:300,maxTextSize:20000});
        resolve(api);
      }catch(error){reject(error)}
    };
    script.onerror=()=>{engine=undefined;reject(new Error("Renderer unavailable"))};
    document.head.appendChild(script);
  });
  return engine;
}

function DiagramThumbnail({source,kind}:{source:string;kind:Category}){
  const host=useRef<HTMLDivElement>(null);
  const [picture,setPicture]=useState<{source:string;url:string}>();
  const [Icon,color]=paint[kind];
  useEffect(()=>{
    const element=host.current;
    if(!element||!source.trim()||source.length>20000||source.split("\n").length>450)return;
    if(/(^\s*(---|click\s|%%\{)|<\s*\/?[a-z]|javascript:|@\{[^}]*img\s*:)/im.test(source.replaceAll("<<choice>>","")))return;
    let disposed=false;
    async function draw(){
      try{
        const api=await loadRenderer();
        if(disposed)return;
        const {svg}=await api.render("libraryDiagram"+(++serial),source);
        if(disposed)return;
        const root=new DOMParser().parseFromString(svg,"image/svg+xml").documentElement;
        if(root.localName!=="svg")return;
        root.removeAttribute("style");
        root.setAttribute("width","100%");
        root.setAttribute("height","100%");
        root.setAttribute("preserveAspectRatio","xMidYMid meet");
        const url="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(new XMLSerializer().serializeToString(root));
        setPicture({source,url});
      }catch{/* Keep the type icon for incomplete diagrams. */}
    }
    if(!window.IntersectionObserver){void draw();return ()=>{disposed=true}}
    const observer=new IntersectionObserver(entries=>{
      if(entries.some(entry=>entry.isIntersecting)){observer.disconnect();void draw()}
    },{rootMargin:"150px"});
    observer.observe(element);
    return ()=>{disposed=true;observer.disconnect()};
  },[source]);
  return <div ref={host} className="h-full w-full grid place-items-center" style={{color}}>
    {picture?.source===source?
      <div role="img" aria-label={kind+" diagram preview"} className="h-full w-full bg-contain bg-center bg-no-repeat" style={{backgroundImage:'url("'+picture.url+'")'}}/>:
      <div className="h-full p-6"><Icon strokeWidth={1.2}/></div>}
  </div>
}
