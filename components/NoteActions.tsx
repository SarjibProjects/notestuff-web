import {useLayoutEffect,useRef,useState} from "react";
import {ArrowLeft,BellPlus,Check,ChevronRight,Folder,FolderInput,Star,Tag,Trash2,X} from "lucide-react";
import {category,type Summary} from "../lib/noteKinds";
import {useBack} from "../lib/useBack";
import {paint} from "./NoteTree";
import styles from "./NoteActions.module.css";

type Props={
  note:Summary;anchor:HTMLButtonElement;folders:Record<string,string>;current:string;
  busy:boolean;favorite:boolean;close:()=>void;toggle:()=>void;move:(id:string)=>void;
  tag:()=>void;remind?:()=>void;remove?:()=>void;
};

export default function NoteActions({note,anchor,folders,current,busy,favorite,close,toggle,move,tag,remind,remove}:Props){
  const ref=useRef<HTMLDialogElement>(null);
  const [moving,setMoving]=useState(false);
  useBack(moving,()=>setMoving(false),6);
  const kind=category(note),[Icon,color,paper]=paint[kind];
  useLayoutEffect(()=>{
    const dialog=ref.current!;
    dialog.showModal();
    return ()=>dialog.close();
  },[]);
  useLayoutEffect(()=>{
    const dialog=ref.current!;
    function place(){
      const box=anchor.getBoundingClientRect();
      const left=Math.max(12,Math.min(innerWidth-dialog.offsetWidth-12,box.right-dialog.offsetWidth));
      const top=Math.max(12,Math.min(innerHeight-dialog.offsetHeight-12,box.bottom+6));
      dialog.style.setProperty("--left",left+"px");
      dialog.style.setProperty("--top",top+"px");
    }
    place();
    const resize=new ResizeObserver(place);
    resize.observe(dialog);
    window.addEventListener("resize",place);
    return ()=>{resize.disconnect();window.removeEventListener("resize",place)};
  },[anchor]);
  const dismiss=()=>moving?setMoving(false):close();
  return <dialog ref={ref} className={styles.sheet} aria-labelledby="action-title"
    onCancel={e=>{e.preventDefault();dismiss()}}
    onClick={e=>{if(e.target===e.currentTarget)close()}}>
    <div className={styles.content}>
      <header>
        {moving?<button aria-label="Back to note actions" onClick={()=>setMoving(false)}><ArrowLeft size={19}/></button>:
          <span className={styles.badge} style={{background:paper,color}}><Icon size={23}/></span>}
        <div className="min-w-0 flex-1">
          <h2 id="action-title" className="truncate">{moving?"Move to folder":note.title||"Untitled"}</h2>
          <p className="truncate">{moving?note.title||"Untitled":<>Edited <time dateTime={note.updated_at}>{new Date(note.updated_at).toLocaleString(undefined,{month:"short",day:"numeric",year:"numeric",hour:"numeric",minute:"2-digit"})}</time></>}</p>
        </div>
        <button aria-label="Close note actions" onClick={close}><X size={18}/></button>
      </header>
      <div className={styles.rows}>
        {moving?<>{[["","My Notes"],...Object.entries(folders).sort((a,b)=>a[1].localeCompare(b[1]))].map(([id,path])=>
          <button key={id} disabled={busy||id===current} onClick={()=>move(id)}>
            <Folder/><span className="min-w-0 flex-1 break-words">{path.replaceAll("/"," › ")}</span>{id===current&&<Check aria-label="Current folder"/>}
          </button>)}
          {!Object.keys(folders).length&&<p className="p-3">Create a folder in My Notes to move this note.</p>}
        </>:<>
          {remind&&<button onClick={remind}><BellPlus/>Add reminder</button>}
          <button onClick={()=>setMoving(true)} disabled={busy}><FolderInput/>Move to folder<ChevronRight className="ml-auto"/></button>
          <button onClick={toggle}><Star fill={favorite?"currentColor":"none"}/>{favorite?"Remove from favorites":"Add to favorites"}</button>
          <button onClick={tag}><Tag/>Add tag</button>
          {remove&&<button className={styles.danger} onClick={remove}><Trash2/>Delete note</button>}
        </>}
      </div>
    </div>
  </dialog>
}
