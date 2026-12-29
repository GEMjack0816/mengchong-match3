import * as T from "three";
import type { DayPeriod, FurnitureId, PetAction, PetHouseState } from "../game/types";
import { furniturePosOf } from "../game/petHouseData";
import { Clay, Paint, part, release } from "./clay";
import { movement, passBall, plan, together, tripSeconds, type Outing } from "./play";
import { makeRoom, makeFurniture } from "./room";
import { makePet, rareKinds, type Puppet } from "./pets";

export interface RoomState {
  house: PetHouseState;
  lives: {id:number; x:number; y:number; hidden:boolean; pose:string}[];
  period: DayPeriod;
  selected: number;
  mood: PetAction | "idle";
  reaction: number;
  focus: boolean;
  shop: boolean;
  feeding: boolean;
}
const limit = (n:number,min:number,max:number)=>Math.max(min,Math.min(max,n));
const ground=new T.Plane(new T.Vector3(0,1,0),-.108);
const point=new T.Vector3();
const clampX=9.85;
const clampZ=5.52;
const front=.563;
const defaultYaw=-.078;

export function createStage(canvas: HTMLCanvasElement, host: HTMLElement, initial:RoomState) {
  const gl=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:"low-power"});
  gl.shadowMap.enabled=true;
  gl.shadowMap.type=T.PCFSoftShadowMap;
  const scene=new T.Scene();
  scene.background=new T.Color("#ffebd6");
  const camera=new T.PerspectiveCamera(27,1,.2,60);
  const paint=new Paint();
  const sun=new T.DirectionalLight("#ffeddb",2.1);
  sun.position.set(-3,8,5);
  sun.castShadow=true;
  sun.shadow.mapSize.set(1024,1024);
  Object.assign(sun.shadow.camera,{left:-7,right:7,top:7,bottom:-7,near:.45,far:22});
  sun.shadow.normalBias=.018;
  sun.shadow.bias=-.00025;
  const fill=new T.HemisphereLight("#fff6f9","#ffe1df",1.8);
  const rim=new T.DirectionalLight("#fff1dd",1.45);
  rim.position.set(4,5,-6);
  const lamp=new T.PointLight("#ffb46e",5,6,1.52);
  lamp.position.set(-.255,2.9,-3.01);
  scene.add(sun,fill,rim,lamp);

  const pets:{key:string; model:Puppet}[]=[];
  const furniture=new Map<FurnitureId,T.Group>();
  const pieces=new Clay(paint.clay);
  pieces.ball("#55bfe0",[0,0,0],[.21,.115,.065]);
  pieces.ball("#55bfe0",[-.192,0,0],[.078,.131,.056]);
  pieces.dot("#45253b",[.114,.04,.065],.025);
  const fish=pieces.mesh(scene);
  const butterfly=part(scene);
  pieces.ball("#583245",[0,0,0],[.036,.139,.046]);
  pieces.dot("#693449",[0,.122,0],.05);
  pieces.mesh(butterfly);
  const wings=[-1,1].map(sign=>{
    const wing=part(butterfly);
    pieces.ball("#ffab2c",[sign*.142,.086,0],[.124,.19,.046],[0,0,-sign*.72]);
    pieces.ball("#f85f83",[sign*.13,-.098,0],[.117,.119,.04]);
    pieces.dot("#fff9ad",[sign*.166,.132,.034],.055);
    pieces.dot("#ffc598",[sign*.149,-.113,.034],.038);
    pieces.mesh(wing);
    return wing;
  });
  const affection=part(scene);
  const sign=new Clay(paint.lit);
  sign.heart("#fff8ec",0,0,-.035,.281);
  sign.heart("#ff477a",0,0,.025,.236);
  sign.dot("#fffbdc",[-.095,.086,.108],.032);
  const heart=sign.mesh(affection);
  for(const side of [-1,1]){
    sign.ball("#fff9ab",[side*.374,.022,0],[.046,.149,.042]);
    sign.ball("#fff9ab",[side*.374,.022,0],[.118,.044,.042]);
  }
  const sparkle=sign.mesh(affection);
  const yarn=new Clay(paint.velvet);
  yarn.dot("#fb679b",[0,0,0],.278);
  yarn.pile(450);
  for(let j=-2;j<=2;j++){
    const angle=j*.42;
    yarn.ring(j===0?"#fff3c3":"#ffb8cc",[0,0,0],.276,.018,[1,1,1],[angle,.48,.3]);
  }
  const ball=yarn.mesh(scene);
  const roomTime=performance.now()/1000;
  let room:T.Group | undefined;
  let lastTheme="";
  let s=initial, lastAct=-1, reactedAt=-10;
  let targetYaw=defaultYaw,yaw=defaultYaw,targetPitch=front,pitch=front,zoom=0;
  const aim=new T.Vector3(0,1.47,0);
  const base=new T.Vector3(),goal=new T.Vector3();
  let cssHeight=0;
  let dirty=true, mounted=false, frameId=0,prev=0,w=0,h=0;
  const reduce=matchMedia("(prefers-reduced-motion: reduce)");
  const ray=new T.Raycaster();
  const targets=new Map<string,HTMLElement>();
  function bind() {
    targets.clear();
    for(const node of host.querySelectorAll<HTMLElement>("[data-anchor]"))
      targets.set(node.dataset.anchor!,node);
  }

  function update(next:RoomState) {
    if(s.house.furniturePos!==next.house.furniturePos || s.house.placedFurniture!==next.house.placedFurniture)trip=null;
    if(s.focus!==next.focus) {targetYaw=next.focus?0:defaultYaw;targetPitch=next.focus?.19:front;}
    s=next;
    const {house,period}=s;
    const theme=house.roomTheme+"/"+period;
    if(theme!==lastTheme){
      if(room) release(room);
      room=makeRoom(scene,paint,house.roomTheme,period);
      const night=period==="night",dusk=period==="dusk";
      sun.color.set(night?"#ffdfcb":dusk?"#ffd2ad":"#fff3e3");
      sun.intensity=night?1.58:2.04;
      rim.color.set(night?"#b5bfff":dusk?"#ffcf9c":"#fff5ec");
      fill.intensity=night?1.57:1.94;
      fill.color.set(night?"#efecff":"#fffafa");
      lamp.intensity=night?7:3;
      lastTheme=theme;
    }
    const cast=house.pets.length+house.rarePets.length;
    if(cast!==pets.length)trip=null;
    for(let i=0;i<cast;i++){
      const rare=house.rarePets[i-6];
      const type=rare?rareKinds[rare]:i;
      const pet=house.pets[i];
      const key=[type,rare,pet?.worn,pet?.expression].join("/");
      if(pets[i]?.key===key) continue;
      if(pets[i]) release(pets[i].model.root);
      const model=makePet(scene,paint,type,pet?.worn??"none",pet?.expression??"happy",rare);
      pets[i]={model,key};
    }
    for(const pet of pets.splice(cast)) release(pet.model.root);
    if(lastAct!==s.reaction){lastAct=s.reaction;reactedAt=performance.now()/1000;}
    for(const [key,g] of furniture) {
      if(!house.placedFurniture.includes(key)){release(g);furniture.delete(key);}
    }
    for(const id of house.placedFurniture) {
      let g=furniture.get(id);
      if(!g){g=makeFurniture(scene,paint,id);furniture.set(id,g);}
      const pos=furniturePosOf(house,id);
      g.position.set((pos.x-50)*clampX/100,.104,(pos.y-62)*clampZ/22-1.64);
      g.rotation.y=(pos.rot??0)*Math.PI/2;
      g.scale.x=pos.flip?-1:1;
    }
    dirty=true;
    bind();
  }

  function position(i:number,out:T.Vector3) {
    const back=Math.ceil(pets.length/2), row=i>=back;
    const count=row?pets.length-back:back;
    const number=row?i-back:i;
    const p=s.lives[i];
    const nominal=50+(count===3?27:92/count)*(number-(count-1)/2)+(row?2:-2);
    const shift=p && p.y>=60 ? (p.x-nominal)*.047 : 0;
    let x=(number-(count-1)/2)*(count===3?2.59:7.94/count)+shift+(row?.32:-.34);
    let z=(row?2.52:-.89)+(.065*Math.cos(i*3.1));
    if (!row && s.lives[0]?.hidden && i===back-1) x-=.85;
    if (!row && s.lives[1]?.y===46 && i===0) x-=.45;
    // Nudge a pet toward a free part of the mat when furniture occupies its spot.
    for(const [id,g] of furniture){
      if (id==="strawberryRug") continue;
      const dx=x-g.position.x,dz=z-g.position.z;
      if (Math.abs(dx)<1.26 && Math.abs(dz)<1.06) {
        const sign = dx<0 ? -1 : 1;
        const edge = Math.min(3.65, 4.12-Math.abs(z-1)*.28);
        if(Math.abs(g.position.x+sign*1.19)<edge) x=g.position.x+sign*1.19;
        else z=limit(g.position.z+(dz<0?-1:1)*1.21,-1,3.12);
      }
    }
    if(p?.hidden) return out.set(3.065,.163,-2.84);
    if(p?.pose==="rest"&&p.y<60) return out.set(-2.338,.99,-2.61);
    return out.set(x,.114,z);
  }

  let trip:Outing|null=null, round=0, clock=-1.08;
  let paused=false, energy=1;
  function travel(i:number,restYaw:number) {
    const path=trip?.paths.find(route=>route.id===i);
    return path && trip ? movement(path,trip.kind,clock,trip.scale,restYaw) : null;
  }
  function play(dt:number,photo:boolean) {
    // Player actions take precedence. Keep the current floor positions during
    // a tap, feed or close-up and resume from the same step afterwards.
    paused=s.focus||s.mood!=="idle";
    if(!photo) energy=T.MathUtils.lerp(energy,paused?0:1,1-Math.exp(-dt*9));
    if(s.shop||s.mood==="chase"||reduce.matches||s.lives.some(p=>p.y<60)||
      trip && trip.paths.some(path=>pets[path.id]?.model.expression==="sleepy")){
      trip=null;
      clock=-1.08;
    } else if(!photo && !paused) {
      clock+=dt;
      if(trip && clock>=tripSeconds){
        trip=null;
        clock=-.61-Math.random()*.67;
      }
      if(!trip && clock>=0) {
        const seats=pets.map(({model},i)=>{
          const {x,z}=position(i,base);
          return {x,z,asleep:model.expression==="sleepy"};
        });
        const obstacles=Array.from(furniture).filter(([id])=>id!=="strawberryRug").map(([,g])=>g.position);
        trip=plan(seats,obstacles,round++);
        if(!trip) clock=-1.4;
      }
    }
    ball.visible=trip?.kind==="ball" && !paused && clock>2.03 && clock<4.17;
    if(trip && ball.visible){
      const {x,bounce,appear}=passBall(clock);
      const {center,scale}=trip;
      ball.scale.setScalar(appear*scale);
      ball.position.set(center.x+x*scale,.118+(.282*appear+bounce)*scale,center.z+.52*scale);
      ball.rotation.z=-x/.28;
    }
    const contact=!paused && (trip?.kind==="greet"||trip?.kind==="nuzzle")?together(clock):0;
    affection.visible=!!trip && contact>0;
    if(trip && affection.visible){
      const {center,scale,kind}=trip;
      heart.visible=kind==="nuzzle";
      sparkle.rotation.z=.074*Math.sin(9*clock);
      const rise=kind==="greet" ? 1.87+.08*(clock-2.5) : 2.18+.26*(clock-2.5);
      affection.position.set(center.x,.16+rise*scale,center.z+.12);
      affection.scale.setScalar(scale*contact*(1.05+.099*Math.cos(8*clock)));
    }
    const activity=trip&&!paused?(clock<2.15||clock>4.16?"walking":trip.kind):"idle";
    if(canvas.dataset.activity!==activity)canvas.dataset.activity=activity;
  }

  // Accessible buttons follow projected joint positions, including while the
  // camera moves. The full 3D floor is used for furniture drag coordinates.
  function at(name:string,world:T.Vector3,diameter=0) {
    const el=targets.get(name);
    if(!el)return;
    point.copy(world).project(camera);
    const x=(point.x+1)*50,y=(1-point.y)*50;
    el.style.left=x.toFixed(1)+"%"; el.style.top=y.toFixed(1)+"%";
    if(diameter) {
      const px=diameter*cssHeight/(2*camera.position.distanceTo(world)*Math.tan(T.MathUtils.degToRad(camera.fov/2)));
      el.style.width=el.style.height=Math.max(24,px).toFixed(1)+"px";
    }
  }
  function pose(i:number,p:Puppet,time:number,dt:number,photo:boolean) {
    const selected=i===s.selected;
    const active=selected && s.mood!=="idle";
    const pose=s.lives[i]?.pose;
    const sleeping=pose==="rest" || pose==="sleep" || p.expression==="sleepy"&&!active;
    const fast=reduce.matches;
    const chasing=pose==="chase"&&!fast;
    const wave=fast?0:Math.sin(time*2.35+i*1.55);
    const wag=fast?0:Math.sin(time*(active?9:3.1)+i);
    const elapsed=Math.max(0,performance.now()/1000-reactedAt);
    const joy=active&&!fast&&!sleeping?Math.max(0,1-elapsed/2.3):0;
    const hop=Math.abs(Math.sin(elapsed*6.1))*joy;
    const sc=(pets.length>8?.694:pets.length>6?.816:.955)*(s.shop?.81:1)*
      ((s.house.pets[i]?.level??1)>1?1.034:1);
    const seeking=s.focus && selected;
    position(i,base);
    const restYaw=yaw*(seeking?.08:.57)-base.x*.036+Math.sin(i*5)*.087;
    const motion=travel(i,restYaw);
    const gait=(motion?.walking??0)*energy, phase=motion?.phase??0, step=gait*Math.sin(phase);
    const lift=.082*gait*Math.sin(phase)**2;
    const cuddle=(motion?.cuddle??0)*energy, hello=(motion?.wave??0)*energy, smell=(motion?.sniff??0)*energy;
    const push=(motion?.push??0)*energy;
    const side=motion?.side??0;
    if(motion) {
      base.x+=motion.x;
      base.z+=motion.z;
    }
    if(chasing){
      base.x+=limit(butterfly.position.x-base.x,-.48,.48)*.79;
      base.z+=Math.cos(time*4+i*1.55)*.38;
    }
    if(s.shop && base.y<.16) base.x*=1.09;
    if(!photo || !mounted) {
      p.root.position.lerp(base, !mounted || fast || motion ? 1:1-Math.exp(-dt*10));
      const heading=motion?T.MathUtils.lerp(restYaw,motion.angle,energy):restYaw+(chasing?wag*.36:0);
      p.root.rotation.y=T.MathUtils.lerp(p.root.rotation.y,heading,!mounted||fast||motion?1:1-Math.exp(-dt*10));
    }
    p.root.scale.setScalar(sc);
    p.root.visible=!s.focus||selected||zoom<.55;
    p.highlight.visible=selected && !photo && !s.focus && !sleeping;
    const sink=s.lives[i]?.hidden?.33:sleeping?.11:0;
    p.body.position.y=(chasing?Math.abs(wag)*.16:hop*.26)-sink+lift+.072*hello-.044*smell;
    p.body.position.x=step*.036+side*cuddle*.035;
    p.body.scale.y=(sleeping?.79:1)+wave*.014-hop*.065;
    p.body.rotation.z=(chasing?wag*.14:0)+(pose==="roll"?wag*.32:0)-step*.062-side*cuddle*.042;
    p.body.rotation.x=smell*.16+gait*.072;
    p.shade.scale.setScalar(1-.16*hop);
    p.face.rotation.x=-(seeking?.135:.36)+(sleeping?.46:0)+wave*.024+joy*wag*.145;
    p.face.rotation.y=chasing?limit((butterfly.position.x-base.x)*.24,-.6,.6):wave*.057+(pose==="nuzzle"?.25:0);
    p.face.rotation.z=wave*.035+(selected?-.052:.024)+joy*wag*.222+(sleeping?.18:0);
    const watch=trip&&!paused&&!motion&&!sleeping?together(clock)*limit((trip.center.x-base.x)*.15,-.43,.43):0;
    p.face.rotation.x+=lift*.53+smell*(.25+.076*Math.sin(clock*10))+.055*cuddle+(trip?.kind==="ball" && motion ? .43*together(clock)*energy : 0);
    p.face.rotation.y+=watch+(motion?.turn??0)*energy+smell*Math.sin(clock*4)*.32;
    p.face.rotation.z+=-side*cuddle*.138+step*.042+side*hello*.14;
    p.tail.rotation.x=wag*.27+step*.17+hello*Math.sin(time*12)*.21;
    for(let j=0;j<2;j++){
      p.arms[j].rotation.z=(j?1:-1)*(.06+(pose==="stretch"?.79+.37*wag:pose==="roll"?.66:0));
      p.arms[j].rotation.x=chasing?wag*(j?.61:-.61):0;
      const foot=p.feet[j],d=j?1:-1;
      const swing=Math.max(0,d*step);
      foot.position.set(-step*.027,swing*.163-lift+.023*gait,-.171*gait-d*.152*Math.cos(phase)*gait);
      foot.rotation.x=-swing*.33;
      p.arms[j].rotation.x-=d*gait*Math.cos(phase)*.47+cuddle*.54;
      if(d===side){
        p.arms[j].rotation.z+=d*(hello*(1.64+.41*Math.sin(clock*13))+push*.51);
        p.arms[j].rotation.x-=hello*.55+push*.34;
      }
      const eye=p.eyes[j];
      const closed=sleeping||cuddle>.57||hello>.88||selected && s.mood==="cute"||p.expression==="wink"&&j===1;
      const blink=(!photo&&!fast&&(time+i*.593)%4.139<.124) || (active && s.mood==="pet"&&elapsed<.78);
      eye.open.visible=!(closed||blink);
      eye.closed.visible=!eye.open.visible;
      eye.closed.rotation.z=sleeping?Math.PI:0;
    }
    base.copy(p.root.position);
    base.y+=sc*(1.093-sink+p.body.position.y*.31);
    at("pet"+i,base,1.421*sc);
    if(selected) {
      base.y+=sc*.88;
      at("reaction",base);
      fish.visible=s.feeding && s.mood==="pet" && elapsed<1.19;
      if(fish.visible){
        fish.position.copy(p.root.position);
        fish.position.y+=1.16+hop*.25;
        fish.position.z+=.89;
        fish.scale.setScalar(Math.min(1,(1.2-elapsed)*2.12));
      }
    }
  }
  function draw(now:number, photo=false) {
    const width=canvas.clientWidth, height=canvas.clientHeight;
    if(!width||!height) return;
    const dt=Math.min(.1,Math.max(.001,(now-prev)*.001));
    prev=now;
    const t=now*.001-roomTime;
    cssHeight=height;
    const aspect=width/height;
    const q=reduce.matches || !mounted ? 1:photo?0:1-Math.exp(-dt*11);
    yaw+=(targetYaw-yaw)*q;pitch+=(targetPitch-pitch)*q;
    zoom+=((s.focus?1:0)-zoom)*q;
    if(!photo){
      const ratio=Math.min(2,Math.max(1.65,devicePixelRatio||1),1400/width);
      const nextW=Math.round(width*ratio), nextH=Math.round(height*ratio);
      if(w!==nextW || h!==nextH) {w=nextW;h=nextH;gl.setSize(w,h,false);}
    }
    camera.aspect=aspect;
    const frustum=Math.max(8.19,10.1/aspect)+Math.abs(yaw)*.783;
    const focusScale=pets.length>8?.76:pets.length>6?.88:1;
    const heightAtTarget=T.MathUtils.lerp(frustum,3.69*focusScale,zoom);
    const distance=heightAtTarget/(2*Math.tan(T.MathUtils.degToRad(27/2)));
    play(dt,photo);
    if(s.focus){
      position(s.selected,goal);
      const offset=travel(s.selected,0);
      if(offset){ goal.x+=offset.x; goal.z+=offset.z; }
      goal.y+=(s.lives[s.selected]?.hidden ? .88 : 1.195)*focusScale;
    } else goal.set(0,1.51,.134);
    aim.lerp(goal,q);
    // Keep the lens inside the side walls. Widen its angle at close range
    // so a wide orbit of a pet near either wall still fits its whole body.
    const direction = camera.position.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));
    const side = direction.x < 0 ? -6.06 : 6.06;
    const wallDistance = Math.abs(direction.x) < .001 ? distance : (side-aim.x)/direction.x;
    const radius = Math.min(distance, wallDistance);
    camera.fov = T.MathUtils.radToDeg(2*Math.atan(heightAtTarget/(2*radius)));
    direction.multiplyScalar(radius).add(aim);
    camera.lookAt(aim);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    butterfly.visible=s.mood==="chase";
    if(butterfly.visible) {
      const t=reduce.matches?0:(now*.001-reactedAt);
      butterfly.position.set(aim.x+(s.focus?1.12:3.47)*Math.sin(t*3.08),2.26+.33*Math.cos(t*6.2),aim.z+1.11+.36*Math.sin(t*4.1));
      butterfly.rotation.set(-.4,yaw,-Math.cos(t*3.08)*.61);
      wings[0].rotation.y=.36+.65*Math.sin(t*23);
      wings[1].rotation.y=-wings[0].rotation.y;
    }
    if(affection.visible)affection.quaternion.copy(camera.quaternion);
    for(let i=0;i<pets.length;i++) pose(i,pets[i].model,t,dt,photo);
    at("window",base.set(2.31,3.24,-4.17));
    at("sofa",base.set(-2.51,1.368,-3));
    at("bed",base.set(3.14,.78,-2.63));
    at("rug",base.set(-1.19,.112,1.19));
    for(const [id,group] of furniture) {
      base.copy(group.position);
      base.y+=id==="strawberryRug"?0:.42;
      at(id,base,1.216);
    }
    gl.render(scene,camera);
    mounted=true;dirty=false;
  }
  function animate(now:number) {
    frameId=requestAnimationFrame(animate);
    if(document.hidden) return;
    if(dirty || (!reduce.matches && now-prev>=1000/31) || (reduce.matches && now-prev>140 && now*.001-reactedAt<1.45)) draw(now);
  }
  const invalidate=()=>{dirty=true;};
  reduce.addEventListener("change",invalidate);
  const resized=new ResizeObserver(invalidate);
  resized.observe(canvas);
  update(initial);
  draw(performance.now());
  frameId=requestAnimationFrame(animate);
  const api={
    update,
    rotate(x:number,y:number){
      targetYaw=limit(targetYaw-x*1.93,s.focus?-1.25:-.53,s.focus?1.25:.53);
      targetPitch=limit(targetPitch+y*1.33,s.focus?.065:.39,s.focus?.56:.74);
      dirty=true;
    },
    reset(){
      targetYaw=s.focus?0:defaultYaw;targetPitch=s.focus?.19:front;dirty=true;
    },
    floor(clientX:number,clientY:number,id:FurnitureId){
      const r=canvas.getBoundingClientRect();
      ray.setFromCamera(new T.Vector2(2*(clientX-r.left)/r.width-1,1-2*(clientY-r.top)/r.height),camera);
      ground.constant=id==="strawberryRug"?-.104:-.524;
      const v=ray.ray.intersectPlane(ground,point);
      return v ? {x:limit(v.x/clampX*100+50,6,94), y:limit((v.z+1.64)*22/clampZ+62,62,84)}:null;
    },
    snapshot() {
      const width=1600;
      gl.setSize(width,Math.round(width/camera.aspect),false);
      try{
        draw(performance.now(),true);
        return canvas.toDataURL("image/png");
      } finally {
        gl.setSize(w,h,false);draw(performance.now());
      }
    },
    dispose(){
      cancelAnimationFrame(frameId);resized.disconnect();
      reduce.removeEventListener("change",invalidate);
      release(scene);sun.shadow.dispose();paint.dispose();gl.dispose();
    }
  };
  return api;
}
export type Stage = ReturnType<typeof createStage>;
