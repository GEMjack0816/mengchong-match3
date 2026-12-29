import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import type { RoomState, Stage } from "./stage";

export function useRoomCamera(host:RefObject<HTMLDivElement|null>, state:RoomState) {
  const [flat,setFlat]=useState(false);
  const [unavailable,setUnavailable]=useState(false);
  const canvas=useRef<HTMLCanvasElement>(null);
  const view=useRef<Stage|null>(null);
  const latest=useRef(state);

  useLayoutEffect(()=>{
    latest.current=state;
    view.current?.update(state);
  });

  useLayoutEffect(()=>{
    const scene=host.current, target=canvas.current;
    if(flat || !scene || !target)return;
    function fallback() {
      setUnavailable(true);
      setFlat(true);
    }
    target.addEventListener("webglcontextlost",fallback);
    // Wait one frame for layout and avoid constructing a disposable WebGL
    // context on React StrictMode's first development mount.
    let cancelled=false;
    const raf=requestAnimationFrame(async()=>{
      try{
        if(!target.getContext("webgl2",{antialias:true,powerPreference:"low-power"})) return fallback();
        const {createStage}=await import("./stage");
        if(cancelled)return;
        view.current=createStage(target,scene,latest.current);
        target.dataset.ready="true";
      } catch(e) {
        if(cancelled)return;
        console.warn("3D 小屋不可用，已切换插画模式",e);
        fallback();
      }
    });
    let held:number|null=null, x=0, y=0, moving=false;
    function down(e:PointerEvent) {
      if(e.button!==0 || !e.isPrimary)return;
      moving=false;
      const el=e.target as Element;
      if(el.closest(".furn-drag,.furn-toolbar,.period-chip,.shot-preview,.camera-controls,.hatch-overlay"))return;
      held=e.pointerId;x=e.clientX;y=e.clientY;
    }
    function move(e:PointerEvent) {
      if(held!==e.pointerId)return;
      const dx=e.clientX-x,dy=e.clientY-y;
      if(!moving && Math.hypot(dx,dy)<5)return;
      if(!moving) scene!.setPointerCapture(e.pointerId);
      moving=true;
      view.current?.rotate(dx/scene!.clientWidth,dy/scene!.clientHeight);
      x=e.clientX;y=e.clientY;
    }
    function end(e:PointerEvent) { if(held===e.pointerId)held=null; }
    function click(e:MouseEvent) {
      if(moving && e.detail!==0){e.stopPropagation();e.preventDefault();}
      moving=false;
    }
    scene.addEventListener("pointerdown",down);
    scene.addEventListener("pointermove",move);
    scene.addEventListener("pointerup",end);
    scene.addEventListener("pointercancel",end);
    scene.addEventListener("click",click,true);
    return ()=>{
      cancelled=true;
      cancelAnimationFrame(raf);
      scene.removeEventListener("pointerdown",down);
      scene.removeEventListener("pointermove",move);
      scene.removeEventListener("pointerup",end);
      scene.removeEventListener("pointercancel",end);
      scene.removeEventListener("click",click,true);
      target.removeEventListener("webglcontextlost",fallback);
      view.current?.dispose();
      view.current=null;
    };
  },[flat,host]);
  return {canvas,view,flat,unavailable,toggle:()=>setFlat(old=>!old)};
}
