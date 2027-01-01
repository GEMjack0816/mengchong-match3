import { CELL, N, clamp, easeInOut, easeOutBack, type Grid, type AccessoryId } from "./types";
import { ellipse, heartPath, sparklePath } from "./draw";
import type { Pose } from "./plushTiles";

type Pen=CanvasRenderingContext2D;
export const MEET_AFTER=2300;
export const MEET_MS=2380;
export const PARTY_MS=1160;
type Pair={left:number;ids:[number,number];start:number};
const ramp=(ms:number,from:number,to:number)=>easeInOut(clamp((ms-from)/(to-from),0,1));

// A pair is chosen only once per interaction. Its two members share one clock
// and one heart, even if the right-hand toy is drawn later in the frame.
export class Neighbours {
  private pair?:Pair;
  private next=MEET_AFTER;
  private cursor=0;

  stop(now:number) {
    this.pair=undefined;
    this.next=now+MEET_AFTER;
  }

  update(now:number,grid:Grid,avoid:(cell:number)=>boolean){
    const eligible=(cell:number)=>{
      const p=grid[Math.floor(cell/N)][cell%N];
      return p && p.sp==="none" && !p.chained && p.popAt<0 && !avoid(cell) ? p : null;
    };
    if(this.pair){
      const {left,ids,start}=this.pair;
      if(now-start>=MEET_MS || eligible(left)?.id!==ids[0] || eligible(left+1)?.id!==ids[1]){
        this.pair=undefined;
      }
    }
    if(now<this.next)return;
    this.next=now+7050;
    // Walk the 56 horizontal edges rather than flat cell indices. Never
    // wrap from the last column to column zero of the following row.
    const edges=N*(N-1);
    for(let k=0;k<edges;k++){
      const edge=(24+this.cursor*17+k*13)%edges;
      const left=edge+Math.floor(edge/(N-1));
      const a=eligible(left),b=eligible(left+1);
      if(!a||!b)continue;
      this.pair={left,ids:[a.id,b.id],start:now};
      this.cursor=(this.cursor+1)%edges;
      break;
    }
  }

  pose(id:number,cell:number,now:number){
    const pair=this.pair;
    if(!pair)return;
    const side=cell-pair.left;
    if((side!==0&&side!==1)||id!==pair.ids[side])return;
    const ms=now-pair.start;
    if(ms<0||ms>=MEET_MS)return;
    // The second toy notices the first a beat later. Both reach contact
    // together, brush cheeks twice, and glance back before sitting upright.
    const dir=side===0?1:-1;
    const gaze=ramp(ms,side*210,side*210+285)*(1-ramp(ms,1990+side*70,2320+side*60));
    const lean=ramp(ms,760,1180)*(1-ramp(ms,1650,2050));
    const rub=Math.sin((ms-1110)*Math.PI/276)*lean;
    let frame:Pose="open";
    if(lean>.59)frame=side===0?"snugR":"snugL";
    else if(gaze>.57)frame=side===0?"meetR":"meetL";
    else if(gaze>.08)frame=side===0?"right":"left";
    return {frame,dir,gaze,lean,dy:dir*rub*1.75,
      angle:dir*(.033*gaze+.044*lean)+.029*rub,compress:lean*.042};
  }

  heart(ctx:Pen,now:number) {
    if(!this.pair)return;
    const {left,start}=this.pair;
    const q=(now-start-1040)/990;
    if(q<=0||q>=1)return;
    const size=easeOutBack(Math.min(1,q*4))*(1-ramp(q,.68,1));
    ctx.save();
    ctx.translate((left%N+1)*CELL,(Math.floor(left/N)+.5)*CELL-11-9*q);
    ctx.scale(size,size);
    ctx.rotate(.13*Math.sin(q*8));
    ctx.lineJoin="round";
    heartPath(ctx,0,-5,13);
    ctx.strokeStyle="#fff8ef";
    ctx.lineWidth=2.3;
    ctx.stroke();
    ctx.fillStyle="#ff5086";
    ctx.fill();
    ellipse(ctx,-3,-2,1.45,.86,-.68);
    ctx.fillStyle="#fff3fb";
    ctx.fill();
    for(const d of [-1,1]){
      sparklePath(ctx,d*(8+q*3),d*2,2.6*Math.sin(Math.PI*q));
      ctx.fillStyle="#ffe288";
      ctx.fill();
    }
    ctx.restore();
  }
}

// Victory travels from the bottom corners through the rows. After the
// travelling wave everyone lands and joins one small synchronized encore.
export function victoryPose(elapsed:number,row:number,col:number){
  if(elapsed<0||elapsed>=PARTY_MS)return;
  const delay=(N-1-row)*36+Math.min(col,N-1-col)*25;
  const t=elapsed-delay;
  if(t<=0)return;
  const arc=(ms:number,start:number,end:number)=>{
    const q=clamp((ms-start)/(end-start),0,1);
    return 4*q*(1-q);
  };
  const jump=arc(t,78,478)+.57*arc(elapsed,845,1100);
  const press=arc(t,0,96)+.7*arc(t,454,532)+.5*arc(elapsed,1080,1160);
  const lift=jump*(row===0?1.4:8.4);
  const frame:Pose=t<64?"blink":t<490?"cheer":elapsed<826?"laugh":elapsed<1090?"leap":"laugh";
  return {frame,lift,angle:jump*.106*((row+col)%2?1:-1),squish:press*.127};
}

// Cheek reach in the 128px snug frames (ear tips and tails excluded).
// Wide hats move the face inside the bounds of the shared sprite sheet.
const reach = [[47,48],[50,50],[54,54],[55,58],[58,55],[46,46]];
function cheek(pet:number,wear:AccessoryId,dir:number){
  const side=dir<0?0:1;
  if(pet===3){
    if(wear==="strawberry")return side?50:51;
    if(wear==="sakuraClip")return side?53:51;
    if(wear==="bow")return side?54:56;
  }
  if(pet===0 && wear==="bow" && side)return 52;
  const hat=pet===3||pet===4 ? wear==="moonHat"?2:wear==="crown"?1:0 : 0;
  return reach[pet][side]-hat;
}

export function moveSocial(ctx:Pen,pose:NonNullable<ReturnType<Neighbours["pose"]>|ReturnType<typeof victoryPose>>,
  pet:number,wear:AccessoryId,size:number) {
  if("lift" in pose){
    if(pose.lift>0){
      ellipse(ctx,0,19,14-pose.lift*.59,3.1);
      ctx.fillStyle="#4c1a394a";
      ctx.fill();
    }
    ctx.translate(0,pose.squish*CELL*.42-pose.lift);
    ctx.rotate(pose.angle);
    ctx.scale(1+pose.squish*.72,1-pose.squish);
  }else{
    const radius=cheek(pet,wear,pose.dir)*size*(1-pose.compress)/128;
    const dx=1.3*pose.gaze+(CELL/2-radius-.34)*pose.lean;
    ctx.translate(pose.dir*dx,pose.dy);
    ctx.rotate(pose.angle);
    ctx.scale(1-pose.compress,1+pose.compress*.42);
  }
}
