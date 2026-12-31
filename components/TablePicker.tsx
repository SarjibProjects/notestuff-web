import React,{useLayoutEffect,useRef,useState} from "react";
import styles from "./NoteDrawer.module.css";

export default function TablePicker({insert}:{insert:(columns:number,rows:number)=>void}){
  const panel=useRef<HTMLDivElement>(null);
  const [cell,highlight]=useState(0);
  const cols=cell%10+1,rows=Math.floor(cell/10)+1;
  useLayoutEffect(()=>{
    const el=panel.current!;
    const bar=el.parentElement!;
    function place(){
      const button=bar.querySelector<HTMLElement>('[aria-controls="table-picker"]');
      if(!button)return;
      const center=button.getBoundingClientRect().left-bar.getBoundingClientRect().left+button.offsetWidth/2;
      el.style.left=Math.max(4,Math.min(center-el.offsetWidth/2,bar.clientWidth-el.offsetWidth-4))+"px";
      el.style.maxHeight=Math.max(90,bar.parentElement!.clientHeight-bar.offsetHeight-8)+"px";
    }
    place();
    const observer=new ResizeObserver(place);
    observer.observe(bar);
    observer.observe(bar.parentElement!);
    el.querySelector("button")?.focus({preventScroll:true});
    return ()=>observer.disconnect();
  },[]);
  return <div ref={panel} id="table-picker" className={styles.picker} role="group" aria-label="Insert table">
    <div className={styles.dimensions}><strong>Insert table</strong><span>{cols} col × {rows} row{rows===1?"":"s"}</span></div>
    <div className={styles.cells}>
      {Array.from({length:100},(_,i)=>{
        const x=i%10+1,y=Math.floor(i/10)+1;
        return <button type="button" key={i} tabIndex={i===cell?0:-1}
          aria-label={x+" columns, "+y+" rows"} data-lit={x<=cols&&y<=rows}
          onPointerEnter={e=>{if(e.pointerType!=="touch")e.currentTarget.focus({preventScroll:true});highlight(i)}} onFocus={()=>highlight(i)}
          onKeyDown={e=>{
            const delta=({ArrowRight:x<10?1:0,ArrowLeft:x>1?-1:0,ArrowUp:y>1?-10:0,ArrowDown:y<10?10:0} as Record<string,number>)[e.key];
            if(typeof delta!=="number")return;
            e.preventDefault();
            (e.currentTarget.parentElement!.children[i+delta] as HTMLButtonElement).focus();
          }}
          onClick={()=>insert(x,y)}/>;
      })}
    </div>
  </div>;
}
