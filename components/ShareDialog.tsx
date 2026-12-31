import {useLayoutEffect,useRef,type ReactNode} from "react";
import {Users,X} from "lucide-react";
import styles from "./ShareDialog.module.css";

export default function ShareDialog({title,close,children}:{title:string;close:()=>void;children:ReactNode}){
  const ref=useRef<HTMLDialogElement>(null);
  const outside=useRef(false);
  useLayoutEffect(()=>{
    const dialog=ref.current!;
    dialog.showModal();
    return ()=>dialog.close();
  },[]);
  return <dialog ref={ref} onKeyDown={event=>event.stopPropagation()} className={styles.dialog} aria-labelledby="share-title"
    onCancel={event=>{event.preventDefault();close()}}
    onPointerDown={event=>{outside.current=event.target===event.currentTarget}}
    onClick={event=>{if(outside.current&&event.target===event.currentTarget)close()}}>
    <div className={styles.frame}>
      <header>
        <span className={styles.badge}><Users size={21}/></span>
        <div><h2 id="share-title">Share &amp; collaborate</h2><p title={title}>{title}</p></div>
        <button aria-label="Close sharing" title="Close" onClick={close}><X size={20}/></button>
      </header>
      <div className={styles.body}>{children}</div>
    </div>
  </dialog>;
}
