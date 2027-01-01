import { mulberry32 } from "./chapters";
import { CELL, N, clamp, easeInOut, type Grid } from "./types";
import { ellipse, sparklePath } from "./draw";
import type { Pose } from "./plushTiles";

// Space blinks per toy and per cycle. Don't advance the game's random
// sequence when the player waits, or allocate a timer for every cell.
export function eyelids(id:number, now:number):Pose {
  const cycle=4700;
  const local=now+(Math.imul(id,0x9e3779b1)>>>0)%cycle;
  const hash=Math.imul(id*73+Math.floor(local/cycle),0x85ebca6b)>>>0;
  let elapsed=local%cycle-500-hash%2900;
  if(elapsed>=255 && hash%7===0) elapsed-=255;
  if(elapsed<0 || elapsed>166)return "open";
  return elapsed<38 || elapsed>128 ? "drowsy" : "blink";
}

type Gesture={id:number;kind:"left"|"right"|"flick";start:number;duration:number};
export class IdleMotion {
  private active:Gesture[]=[];
  private next=0;
  private random=mulberry32(73);

  reset(now:number){
    this.active.length=0;
    this.next=now+340;
    this.random=mulberry32(Math.floor(now)+73);
  }

  update(now:number,grid:Grid,avoid:(cell:number)=>boolean) {
    this.active=this.active.filter(g=>now-g.start<g.duration);
    if(now<this.next || this.active.length>=2)return;
    const roll=this.random;
    this.next=now+460+roll()*410;
    const start=Math.floor(roll()*N*N);
    for(let i=0;i<N*N;i++){
      const cell=(start+i*13)%(N*N);
      const p=grid[Math.floor(cell/N)][cell%N];
      if(!p || p.t<0 || p.chained || avoid(cell) || this.active.some(g=>g.id===p.id))continue;
      const flick=roll()<.5;
      this.active.push({id:p.id,kind:flick?"flick":roll()<.5?"left":"right",start:now,
        duration:(flick?540:910)+roll()*175});
      break;
    }
  }

  pose(id:number,now:number):Pose {
    const g=this.active.find(a=>a.id===id);
    if(!g)return eyelids(id,now);
    const q=(now-g.start)/g.duration;
    if(q<0||q>=1)return "open";
    if(g.kind==="flick"){
      if(q<.14 || q>.87)return "earsBack";
      if(q<.31 || (q>.62 && q<.77))return "earsOut";
      return q<.5?"earsUp":"open";
    }
    const lean=q<.21 || q>.77;
    return g.kind==="left" ? lean?"leanL":"tiltL" : lean?"leanR":"tiltR";
  }
}

export const HOP_MS=510;
export function selectHop(ms:number,row:number) {
  const q=clamp(ms/HOP_MS,0,1);
  // One big jump, squash on landing, then a much smaller rebound.
  const arc=(from:number,to:number)=>{
    const u=clamp((q-from)/(to-from),0,1);
    return 4*u*(1-u);
  };
  const flight=arc(.12,.63);
  const rebound=arc(.7,.95);
  const press=.14*arc(0,.16)+.122*arc(.6,.74)+.035*arc(.93,1);
  const stretch=.1*arc(.13,.36)+.035*rebound;
  const lift=(row===0?2:11.5)*(flight+.27*rebound);
  const squash=press-(row===0?.33:1)*stretch;
  const frame:Pose=q<.12?"blink":q<.6?"leap":q<.75?"laugh":"wink";
  return {frame,x:1+squash*.73,y:1-squash,offset:CELL*.42*squash-lift,lift,
    angle:.103*Math.sin((q-.12)*Math.PI*3)*flight, glow:easeInOut(flight)};
}

export function drawHopAccents(ctx:CanvasRenderingContext2D,x:number,y:number,hop:ReturnType<typeof selectHop>){
  ctx.save();
  ctx.translate(x,y);
  ellipse(ctx,0,19,16-hop.lift*.54,3.4);
  ctx.fillStyle="rgba(65,20,47,.34)";
  ctx.fill();
  if(hop.glow>0){
    for(const d of [-1,1]){
      sparklePath(ctx,d*20,-7-hop.lift,hop.glow*(d===1?5:3.8));
      ctx.strokeStyle="#fff9ee";
      ctx.lineWidth=1.45*hop.glow;
      ctx.stroke();
      ctx.fillStyle="#ffca31";
      ctx.fill();
    }
  }
  ctx.restore();
}
