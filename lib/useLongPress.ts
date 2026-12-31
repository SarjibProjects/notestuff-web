import {useEffect,useRef,type PointerEvent,type MouseEvent} from "react";

// A touch release may click the newly opened dialog, even outside the original card.
function shieldRelease(){
  function clear(){
    window.clearTimeout(timeout);
    window.removeEventListener("click",stop,true);
    window.removeEventListener("pointerdown",clear,true);
  }
  function stop(e:globalThis.MouseEvent){
    if(!e.detail)return;
    e.preventDefault();
    e.stopImmediatePropagation();
    clear();
  }
  const timeout=window.setTimeout(clear,5000);
  window.addEventListener("click",stop,true);
  window.addEventListener("pointerdown",clear,true);
}

export function useLongPress(){
  const timer=useRef<number|undefined>(undefined);
  const point=useRef({x:0,y:0});
  const pressed=useRef(false);
  function cancel(){window.clearTimeout(timer.current)}
  useEffect(()=>{
    window.addEventListener("scroll",cancel,true);
    window.addEventListener("blur",cancel);
    return ()=>{cancel();window.removeEventListener("scroll",cancel,true);window.removeEventListener("blur",cancel)};
  },[]);
  return (open:(target:HTMLElement)=>void)=>({
    "data-hold":"",
    onPointerDown(e:PointerEvent<HTMLElement>){
      cancel();pressed.current=false;
      if(!e.isPrimary||e.button!==0||(e.target as HTMLElement).closest("input,select,textarea,a"))return;
      const target=e.currentTarget;
      point.current={x:e.clientX,y:e.clientY};
      timer.current=window.setTimeout(()=>{
        if(!target.isConnected)return;
        pressed.current=true;shieldRelease();open(target);
      },500);
    },
    onPointerMove(e:PointerEvent<HTMLElement>){
      if(Math.hypot(e.clientX-point.current.x,e.clientY-point.current.y)>10)cancel();
    },
    onPointerUp:cancel,onPointerCancel:cancel,onPointerLeave:cancel,
    onClickCapture(e:MouseEvent){
      if(pressed.current&&e.detail){e.preventDefault();e.stopPropagation();pressed.current=false}
    },
    onContextMenu(e:MouseEvent<HTMLElement>){
      e.preventDefault();cancel();
      if(!pressed.current){shieldRelease();open(e.currentTarget)}
      pressed.current=false;
    }
  });
}
