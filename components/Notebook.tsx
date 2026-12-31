import {createPortal} from "react-dom";
import {promptUser,confirmAction,showActions} from "@/components/AppDialog";
import {useLongPress} from "@/lib/useLongPress";
import NoteActions from "./NoteActions";
import {removeFolder} from "../lib/removeFolder";
import {useBack} from "../lib/useBack";
import { useEffect, useState, useRef, useImperativeHandle, type Ref } from "react";
import styles from "./Notebook.module.css";
import { Pencil,ArrowUp,FolderOpen,Trash2,Star,LayoutGrid,List,Bell, Folder, Ellipsis, Search, Tag, ArrowUpDown, ChevronRight, FolderPlus, Plus } from "lucide-react";
import { supabase } from "@/lib/supabase";

import {categories,category,userTags,type Category,type Summary as Note} from "../lib/noteKinds";
import {paint,TypeChip} from "./NoteTree";
type Tree = { folders: Record<string, string>; locations: Record<string, string> };
const empty: Tree = { folders: {}, locations: {} };
const parent = (path: string) => path.split("/").slice(0,-1).join("/");
const leaf = (path: string) => path.split("/").pop();
const inside = (item: string, path: string) => item === path || item.startsWith(path + "/");

export default function Notebook({searchHost,mobile,onNoteReminder,counts,notes, open, create, tag, loading,kind=null,clear,choose,remove,library}: {
  searchHost?:HTMLElement|null;
  mobile?:Ref<{home:()=>void;add:()=>void}>;
  onNoteReminder?:(note:Note)=>void;counts?:Record<string,number>;
  remove?:(n:Note)=>void;library?:{path:string;query:string;az:boolean;scroll:number;mode?:"notes"|"folders"|"favorites"};
  choose?:(kind:Category)=>void;kind?:Category|null;clear?:(path?:string,mode?:"notes"|"folders"|"favorites")=>void;
  notes: Note[]; open: (n: Note) => void; create: (folder: string, active: Category|null) => void;
  tag: (id: string, name: string) => void; loading: boolean;
}) {
  const hold=useLongPress();
  const [menu,options]=useState<{id:string;anchor:HTMLButtonElement}|null>(null);
  const selected=notes.find(n=>n.id===menu?.id);
  async function addTag(n:Note){
    const name=await promptUser("Add tag");
    if(name?.trim())tag(n.id,name.trim());
  }
  const [tree, setTree] = useState<Tree>(empty);
  const [path, go] = useState(library?.path||"");
  const [editing,editFolder]=useState<string|null>(null);
  const [query, search] = useState(library?.query||"");
  const [busy, setBusy] = useState(true);
  const [error, fail] = useState("");
  const [az, sort] = useState(library?.az||false);
  useEffect(()=>{if(library)Object.assign(library,{path,query,az})},[path,query,az,library]);
  useBack(editing!==null,()=>editFolder(null),7);
  useBack(!!menu,()=>options(null),5);
  useBack(!!query||!!path,()=>query?search(""):navigate(parent(path)));
  useEffect(() => {
    let current = true;
    supabase.auth.getUser().then(({data,error}) => {
      if (!current) return;
      if (error) { fail(error.message); return; }
      const saved:Tree=data.user?.user_metadata?.noteLibrary ?? empty;
      setTree(saved);
      go(current=>Object.values(saved.folders).includes(current)?current:"");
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
      return true;
    } catch(e) { fail(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(false); }
  }
  const paths = Object.values(tree.folders).sort();
  async function saveFolder(form:FormData){
    const name=String(form.get("folderName")||"").trim();
    const destination=String(form.get("destination")||"");
    const next=[destination,name].filter(Boolean).join("/");
    if(!name||name.includes("/")||name.length>60){fail("Enter a name up to 60 characters without a slash.");return}
    if(editing===next){editFolder(null);fail("");return}
    if(paths.includes(next)){fail("A folder with this name already exists here.");return}
    if(editing&&inside(destination,editing)){fail("Choose a location outside this folder.");return}
    const folders={...tree.folders};
    if(editing){
      for(const [id,p] of Object.entries(folders))if(inside(p,editing))folders[id]=next+p.slice(editing.length);
    }else folders[crypto.randomUUID()]=next;
    if(await persist({...tree,folders},next))navigate(next);
  }
  async function deleteFolder(p:string){
    const destination=parent(p)||"My Notes";
    if(!await confirmAction('Delete “'+leaf(p)+'”? Notes and subfolders will move to “'+destination+'”. No notes will be deleted.',"Delete folder"))return;
    editFolder(null);
    void persist(removeFolder(tree,p),inside(path,p)?parent(p):path);
  }
  const q = query.toLowerCase().trim();
  const location = (n: Note) => tree.folders[tree.locations[n.id]] || "";
  const [local,setLocal]=useState<Category|null>(null);
  const [list,setList]=useState(false);
  const [mode,setMode]=useState<"notes"|"favorites"|"folders">(library?.mode||"notes");
  useEffect(()=>{if(library)library.mode=mode},[mode,library]);
  const [stars,setStars]=useState<string[]>(()=>{
    try{return JSON.parse(localStorage.getItem("ns-stars")||"[]")}catch{return []}
  });
  function toggle(id:string){
    const next=stars.includes(id)?stars.filter(x=>x!==id):[...stars,id];
    setStars(next);
    try{localStorage.setItem("ns-stars",JSON.stringify(next))}catch{}
  }
  useBack(mode!=="notes",()=>setMode("notes"),4);
  const scroller=useRef<HTMLElement|null>(null);
  function navigate(next:string,view:typeof mode="notes"){
    options(null);editFolder(null);fail("");search("");setLocal(null);setMode(view);
    if(kind){
      clear?.(next,view);
    }else go(next);
    if(scroller.current)scroller.current.scrollTop=0;
  }
  function folderActions(p:string){
    if(busy)return;
    showActions(leaf(p)||p,Folder,[
      {label:"Open folder",icon:FolderOpen,run:()=>navigate(p)},
      {label:"New subfolder",icon:FolderPlus,run:()=>{navigate(p);editFolder("")}},
      {label:"Rename or move",icon:Pencil,run:()=>{navigate(p);editFolder(p)}},
      {label:"Delete folder",icon:Trash2,danger:true,run:()=>void deleteFolder(p)}
    ]);
  }
  function reset(next:typeof mode){
    navigate("",next);
  }
  const active=mode==="notes"?(kind||local):mode==="favorites"?local:null;
  useBack(!!local,()=>setLocal(null),3);
  const shown=notes.filter(n=>{
    if(mode==="favorites"&&!stars.includes(n.id))return false;
    if(active&&category(n)!==active)return false;
    if(path&&location(n)!==path&&!(q&&inside(location(n),path)))return false;
    return !q||[n.title,n.heading,category(n),location(n),...userTags(n)].join(" ").toLowerCase().includes(q);
  });
  if(az)shown.sort((a,b)=>(a.title||"").localeCompare(b.title||""));
  const showFolders=!kind&&mode!=="favorites";
  const children=showFolders?paths.filter(p=>q
    ? (!path||p.startsWith(path+"/"))&&leaf(p)?.toLowerCase().includes(q)
    : parent(p)===path):[];
  const totals=new Map<string,number>();
  for(const note of notes){
    let p=location(note);
    while(p){totals.set(p,(totals.get(p)??0)+1);p=parent(p)}
  }
  const current=mode==="favorites"?"Favorites":path?leaf(path):mode==="folders"?"Folders":"My Notes";
  const action = "rounded-xl ring-1 ring-slate-200 dark:ring-zinc-700 shadow-sm px-3 py-2.5 text-sm font-medium inline-flex gap-2 items-center disabled:opacity-50";
  const restored = useRef(false);
  const here = Object.keys(tree.folders).find(k => tree.folders[k] === path);
  useImperativeHandle(mobile,()=>({home:()=>reset("notes"),add:()=>create(here||"",active)}));
  const newFolder=<button disabled={busy} onClick={()=>{fail("");editFolder("")}}><FolderPlus size={17}/>{path?"New subfolder":"New folder"}</button>;
  function filterType(k:Category|null){
    if(!k){if(kind)clear?.();setLocal(null)}
    else if(mode==="notes"&&choose&&(kind||(!path&&!q)))choose(k);
    else setLocal(k);
  }
  const sortButton=<button className={action} onClick={()=>sort(!az)}><ArrowUpDown size={15}/>{az?"A–Z":"Recent"}</button>;
  return <section onScroll={e=>{if(library)library.scroll=e.currentTarget.scrollTop}} ref={el=>{scroller.current=el;if(el&&library&&!busy&&!loading&&!restored.current){restored.current=true;el.scrollTop=library.scroll}}} className={styles.library+" h-full overflow-auto space-y-4"}>
    {searchHost&&createPortal(<label className={styles.search}><Search size={17}/><input type="search" aria-label="Search library" placeholder="Search notes, tags and folders" value={query} onChange={e=>search(e.target.value)}/></label>,searchHost)}
    <div className={styles.mobileSearch+" flex md:hidden gap-2 items-center"}>
      <label className="flex items-center gap-2 px-3 bg-white dark:bg-zinc-900 rounded-xl ring-1 ring-slate-200 dark:ring-zinc-700 focus-within:ring-indigo-400 min-w-0 flex-1 sm:basis-auto flex-1"><Search size={17} className="text-slate-400"/><input type="search" className="min-w-0 flex-1 py-3 text-sm bg-transparent outline-none" aria-label="Search notes, tags and folders" placeholder="Search notes…" value={query} onChange={e=>search(e.target.value)}/></label>
      <button className="md:hidden p-2 aria-pressed:text-orange-600" aria-label="Favorites" aria-pressed={mode==="favorites"} onClick={()=>reset(mode==="favorites"?"notes":"favorites")}><Star size={20}/></button>
      <button className="md:hidden p-2 aria-pressed:text-orange-600" aria-label="Folders" aria-pressed={mode==="folders"} onClick={()=>reset(mode==="folders"?"notes":"folders")}><Folder size={20}/></button>
      {showFolders&&(!children.length||mode!=="folders")&&<button title={path?"New subfolder":"New folder"} aria-label={path?"New subfolder":"New folder"} disabled={busy} onClick={()=>{fail("");editFolder("")}}><FolderPlus size={19}/></button>}
    </div>
    <div className={(!path&&mode==="notes"?"hidden md:flex":"flex")+" items-center justify-between gap-2"}>
      <h1 className={styles.title+" min-w-0 truncate"} title={current}>{current}</h1>
      <div className={styles.tools}>

        {mode==="folders"&&<div className="md:hidden">{sortButton}</div>}
        {searchHost&&showFolders&&<div className="hidden md:block">{newFolder}</div>}
        <button className={action} disabled={busy} onClick={()=>create(here||"",active)}><Plus size={18}/> New note</button>
      </div>
    </div>
    {path&&<nav aria-label="Folder path" className={styles.crumbs}>
      <button aria-label="Up one folder" onClick={()=>navigate(parent(path))}><ArrowUp size={18}/></button>
      <button onClick={()=>navigate("")}>My Notes</button>
      {path.split("/").map((part,i,all)=><button key={i} aria-current={i===all.length-1?"page":undefined} onClick={()=>navigate(all.slice(0,i+1).join("/"))}><ChevronRight size={14}/>{part}</button>)}
    </nav>}
    <div className={(here?"flex":kind||mode!=="notes"?"hidden md:flex":"hidden")+" gap-3 items-center text-sm flex-wrap"}>
      {(kind||mode!=="notes")&&<button onClick={()=>reset("notes")}>My Notes</button>}
      {kind&&<TypeChip kind={kind}/>}
      {here&&<><button disabled={busy} className="text-indigo-700 dark:text-indigo-300" onClick={()=>{fail("");editFolder(path)}}>Rename or move</button>
      <button disabled={busy} className="text-red-700 dark:text-red-300" onClick={()=>deleteFolder(path)}>Delete folder</button></>}
    </div>
    {showFolders&&<section aria-label="Folders" className={"space-y-3 "+(mode==="folders"?"":styles.strip+" ")+(!children.length&&editing===null?"hidden":"")}>
      <div className={styles.sectionHead}>
        <h2>{path?"Subfolders":"Folders"} <small>{children.length}</small></h2>
        {children.length>0&&<div className="md:hidden">{newFolder}</div>}
      </div>
      {editing!==null&&<form key={editing} className={styles.folderForm} onSubmit={e=>{e.preventDefault();void saveFolder(new FormData(e.currentTarget))}}>
        <label>Folder name<input name="folderName" autoFocus required maxLength={60} defaultValue={leaf(editing)} placeholder="Folder name"/></label>
        <label>Inside<select name="destination" defaultValue={editing?parent(editing):path}>
          <option value="">My Notes</option>
          {paths.filter(p=>!editing||!inside(p,editing)).map(p=><option key={p} value={p}>{p.replaceAll("/"," › ")}</option>)}
        </select></label>
        <div className="flex justify-end gap-3"><button type="button" disabled={busy} onClick={()=>{editFolder(null);fail("")}}>Cancel</button>
        <button disabled={busy} className="rounded-xl bg-indigo-600 text-white px-4 py-2">{editing?"Save changes":"Create folder"}</button></div>
      </form>}
      {children.length>0&&<div className={styles.folders+(list?" "+styles.list:"")}>
        {children.map(p=>{
          const count=totals.get(p)??0;
          return <div key={p} className={styles.folder} {...hold(()=>folderActions(p))}>
            <button aria-label={"Open folder "+p} onClick={()=>navigate(p)}>
              <Folder size={25} className="text-amber-500 shrink-0" fill="currentColor"/>
              <span className="min-w-0"><strong className="block truncate">{q?p:leaf(p)}</strong>
                <small>{count} {count===1?"note":"notes"}</small></span>
            </button>
            <button disabled={busy} aria-label={"Options for folder "+p} aria-haspopup="dialog" title="Folder options" onClick={()=>folderActions(p)}><Ellipsis size={18}/></button>
          </div>
        })}
      </div>}
    </section>}
    {error && <p role="alert" className="text-red-500">{error}</p>}
    {mode!=="folders"&&<>
    {showFolders&&children.length>0&&<hr className="border-zinc-200 dark:border-zinc-800"/>}
    <div className={styles.sectionHead+" "+styles.noteTools}>
      <select className={styles.typeSelect} aria-label="Filter by note type" value={active||""} onChange={e=>filterType(e.target.value as Category||null)}>
        <option value="">{q?"Results":path?"Notes here":mode==="favorites"?"Favorites":"All notes"}{!active&&" · "+shown.length}</option>
        {categories.map(k=><option key={k} value={k}>{k}{active===k?" · "+shown.length:""}</option>)}
      </select>
      <h2>{q?"Search results":path?"Notes in this folder":mode==="favorites"?"Favorite notes":active?"Notes":"All notes"} <small>{shown.length}</small></h2>
      <div className={styles.mobileView+" md:hidden flex items-center gap-1"}>
        {sortButton}
        <button aria-label="Change layout" title={list?"Grid view":"List view"} onClick={()=>setList(!list)}>{list?<LayoutGrid size={18}/>:<List size={19}/>}</button>
      </div>
      <div className={styles.views}>
        <button aria-pressed={mode==="favorites"} onClick={()=>reset(mode==="favorites"?"notes":"favorites")}><Star size={15}/>Favorites</button>
        {sortButton}
        <button title={list?"Grid view":"List view"} aria-label="Change desktop layout" onClick={()=>setList(!list)}>{list?<LayoutGrid size={17}/>:<List size={17}/>}</button>
      </div>
    </div>
    <div className={styles.filters} ref={el=>{const chip=el?.querySelector<HTMLElement>('[aria-pressed="true"]');if(el&&chip&&el.dataset.active!==String(active)){el.dataset.active=String(active);const left=chip.offsetLeft-el.offsetLeft;el.scrollLeft=left+chip.offsetWidth<=el.clientWidth?0:left-12}}}>
      <button aria-pressed={!active} onClick={()=>filterType(null)}>All</button>
      {categories.map(k=>{const [Icon]=paint[k];return <button key={k} aria-pressed={active===k} onClick={()=>filterType(k)}><Icon size={16}/>{k}</button>})}
    </div>
    <div className={styles.grid+(list?" "+styles.list:"")}>
      {shown.map(n=>{
        const type=category(n),[,color,background]=paint[type];
        const [Icon]=paint[type], star=stars.includes(n.id);
        const paper=type==="Meeting notes"||n.first==="sticky"?"linear-gradient(-45deg,#efcf62 16px,#fff1b2 17px)":type==="Freeform"&&n.first==="text"?"#f7ecde":type==="Flowchart"?"#fde5de":background;
        return <article key={n.id} {...hold(el=>{
          const anchor=el.querySelector<HTMLButtonElement>('button[aria-haspopup="dialog"]');
          if(anchor)options({id:n.id,anchor});
        })} className={styles.card} style={{"--paper":paper,"--ink":color} as React.CSSProperties}>
          <div className="flex items-center">
            <span className={styles.label} style={{color}}><Icon size={16}/><span className="truncate">{type}</span></span>
            <button className="p-2" aria-label={"Favorite "+n.title} aria-pressed={star} onClick={()=>toggle(n.id)}><Star size={17} fill={star?"#ffbf44":"none"}/></button>
            <button className="py-2 px-1" aria-label={"Options for "+n.title} aria-haspopup="dialog" aria-expanded={menu?.id===n.id} onClick={e=>options({id:n.id,anchor:e.currentTarget})}><Ellipsis size={18}/></button>
          </div>
          <button onClick={()=>open(n)} className={styles.open}>{n.title||"Untitled"}</button>
          <div className={styles.preview}><Preview note={n}/></div>
          <div className={styles.meta+" flex flex-wrap gap-1 text-xs items-center mt-auto"}>
            <button className="flex items-center gap-1 min-w-0 flex-1 text-left py-2" aria-label={"Go to "+(location(n)||"My Notes")} onClick={()=>navigate(location(n))}><FolderOpen size={14} className="shrink-0"/><span className="truncate">{location(n).replaceAll("/"," › ")||"My Notes"}</span></button>
            {onNoteReminder&&<button className="p-2 flex gap-1" aria-label="Add reminder" onClick={()=>onNoteReminder(n)}><Bell size={15}/>{counts?.[n.id]||""}</button>}
            <button aria-label="Add tag" className="py-2 px-1" onClick={()=>addTag(n)}><Tag size={14}/></button>
          </div>
          {userTags(n).length>0&&<footer className="truncate text-xs">{userTags(n).map(t=>"#"+t).join(" ")}</footer>}
      </article>})}
    </div>
    </>}
    {loading || busy && !error ? <p>Loading…</p> : (mode==="folders"?!children.length:!shown.length) && <p className="text-sm opacity-75">{q||active?"No matches.":mode==="folders"?"No folders yet.":"No notes here yet."}</p>}
    {menu&&selected&&<NoteActions note={selected} anchor={menu.anchor} folders={tree.folders}
      current={location(selected)?tree.locations[selected.id]:""} busy={busy} favorite={stars.includes(selected.id)}
      close={()=>options(null)} toggle={()=>{options(null);toggle(selected.id)}}
      tag={()=>{options(null);addTag(selected)}}
      remind={onNoteReminder?()=>{options(null);onNoteReminder(selected)}:undefined}
      remove={remove?()=>{options(null);remove(selected)}:undefined}
      move={id=>{
        const locations={...tree.locations};
        if(id)locations[selected.id]=id;else delete locations[selected.id];
        options(null);void persist({...tree,locations});
      }}/>}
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
    return tasks.length?<>{tasks.map((r,i)=><div key={i} className={styles.task} data-done={r[0]?.text==="✓"}><span aria-hidden>{r[0]?.text==="✓"?"✓":""}</span><span className="truncate">{r[1].text}</span></div>)}<progress aria-label="Visible tasks complete" max={tasks.length} value={done}/><small className="block">{done}/{tasks.length} complete in preview</small></>:<p>☐ {n.caption||"Checklist"}</p>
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
