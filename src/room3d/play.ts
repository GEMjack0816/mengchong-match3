// Room coordinates in the plane of the rug. Excursions never change save data.
export type Spot={x:number; z:number};
export type Seat=Spot & {asleep:boolean};
export type Activity="nuzzle"|"greet"|"explore"|"ball";
type Path={id:number; dx:number; dz:number; side:number};
export type Outing={kind:Activity; paths:Path[]; center:Spot; scale:number};
const clamp=(n:number)=>Math.max(0,Math.min(1,n));
const ease=(n:number)=>{const k=clamp(n);return k*k*(3-2*k);};
const pulse=(t:number,a:number,b:number,width:number)=>ease((t-a)/width)*ease((b-t)/width);
const lerp=(a:number,b:number,k:number)=>a+(b-a)*k;

function clear(start:Spot,path:Path,obstacle:Spot,r:number) {
  const x=obstacle.x-start.x,z=obstacle.z-start.z;
  const k=clamp((x*path.dx+z*path.dz)/Math.max(.001,path.dx**2+path.dz**2));
  return Math.hypot(x-k*path.dx,z-k*path.dz)>=r;
}

// Neighbours on either edge can enter the open strip between rows. Test
// the whole segment (including the return trip) before committing to it.
export function plan(seats:Seat[], furniture:Spot[], round:number):Outing|null {
  const back=Math.ceil(seats.length/2);
  const scale=seats.length>8?.694:seats.length>6?.816:.955;
  const cycle=Math.floor(round/4);
  const row=(round+cycle)%2===0?0:back;
  const kind:Activity=(["nuzzle","greet","explore","ball"] as const)[round%4];
  const count=kind==="explore"?1:2;
  for(const first of [row,row===0?back:0]){
    const size=(first===0?back:seats.length-back)-count+1;
    for(let attempt=0;attempt<size;attempt++) {
      const i=first+(Math.floor(round/2)+cycle+Math.floor(cycle/2)+attempt)%size;
      const a=seats[i],b=seats[i+count-1];
      if(a.asleep||b.asleep||Math.abs(a.z-b.z)>.62||b.x<a.x) continue;
      const center={
        x:(a.x+b.x)/2+(count===1?(a.x>-.6?-1.01:1.01):0),
        z:first===0?(count===1?.21:.09):(count===1?1.02:1.58)
      };
      const gap=(kind==="nuzzle" ? .825 : kind==="ball" ? 1.26 : 1.035)*scale;
      const paths:Path[]=[];
      for(let j=0;j<count;j++){
        const side=count===1?0:j===0?1:-1;
        const start=seats[i+j];
        paths.push({id:i+j,side,dx:center.x-side*gap-start.x,dz:center.z-start.z});
      }
      const valid=paths.every(path=>{
        const start=seats[path.id];
        const distance=Math.hypot(path.dx,path.dz);
        if(distance<.58||distance>2.1)return false;
        return furniture.every(o=>clear(start,path,o,.71+.77*scale)) &&
          seats.every((o,k)=>(k>=i&&k<i+count)||clear(start,path,o,1.71*scale));
      });
      if(kind==="ball" && furniture.some(o=>Math.abs(o.x-center.x)<1.7 && Math.abs(o.z-center.z-.49)<1.1))continue;
      if(valid)return {kind,center,paths,scale};
    }
  }
  return null;
}

export const tripSeconds=6.35;
export const together=(time:number)=>pulse(time,2.46,4.21,.32);

// Rotate, take steps, pause for a response, then turn before returning.
// The stride is tied to distance along the path, not the rendering frame count.
export function movement(path:Path,kind:Activity,time:number,scale:number,restYaw:number) {
  const {dx,dz,side}=path;
  const delay=side<0?.13:0;
  const t=time-delay;
  const out=ease((t-.32)/1.52),back=ease((t-4.48)/1.46);
  const progress=out-back;
  const travel=out+back;
  const length=Math.hypot(dx,dz);
  const phase=travel*Math.max(1,Math.round(length/(.59*scale)))*2*Math.PI;
  const walking=pulse(t,.25,1.96,.39)+pulse(t,4.39,6.04,.39);
  const direction=Math.atan2(dx,dz);
  const reverse=direction+(direction>0?-Math.PI:Math.PI);
  const meet=side*(kind==="nuzzle"?.46:kind==="ball"?.85:.61);
  let angle=lerp(restYaw,direction,ease(t/.49));
  angle=lerp(angle,meet,ease((t-1.58)/.58));
  angle=lerp(angle,reverse,ease((t-4.03)/.65));
  angle=lerp(angle,restYaw,ease((t-5.75)/.45));
  const contact=together(time);
  const cuddle=kind==="nuzzle"?contact*(.89+.11*Math.cos((time-2.9)*8)):0;
  const wave=kind==="greet"?pulse(t-(side<0?.63:0),2.18,3.31,.31):0;
  const push=kind==="ball"?(side>0?pulse(time,2.12,2.81,.23)+pulse(time,3.51,4.16,.24):pulse(time,2.81,3.54,.24)):0;
  const sniff=kind==="explore"?pulse(t,2,4.17,.41):0;
  return {x:dx*progress,z:dz*progress,angle,phase,walking,cuddle,wave,sniff,side,push,
    turn:side*.24*pulse(t,1.87,4.26,.42)};
}

export function passBall(t:number) {
  // Each stroke travels one way. Ease in while the paw is in contact.
  const x=-1+2*ease((t-2.35)/.69)-2*ease((t-3.04)/.69);
  return {x:x*.53, bounce:.16*(1-x*x), appear:pulse(t,2.03,4.17,.25)};
}
