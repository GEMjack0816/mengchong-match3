import { Neighbours } from "./boardSocial";
import { CELL, N, clamp, type Grid, type Piece } from "./types";
import { ellipse, sparklePath } from "./draw";
import type { Pose } from "./plushTiles";

export const YAWN_AFTER = 12_000;
const duration = { yawn: 1880, pout: 1130, cheer: 640 };
type Mood = keyof typeof duration;
type Reaction = { mood: Mood; start: number; direction: number };
const toy = (p:Piece|null): p is Piece => !!p && p.t >= 0 && p.sp !== "rainbow" && p.popAt < 0;

// Visual state follows the toy through a cascade, never the cell left behind.
// No timers, saved data, or calls to the random source used for refills.
export class BoardEmotions {
  private reactions = new Map<number,Reaction>();
  private nextYawn = YAWN_AFTER;
  private sleeper = 0;
  readonly neighbours = new Neighbours();

  wake(now:number) {
    this.reactions.clear();
    this.neighbours.stop(now);
    this.nextYawn = now + YAWN_AFTER;
  }

  update(now:number,grid:Grid,resting:boolean,avoid:(i:number)=>boolean) {
    for (const [id,r] of this.reactions) {
      if (now-r.start >= duration[r.mood]) this.reactions.delete(id);
    }
    if (!resting || this.reactions.size || now>=this.nextYawn) this.neighbours.stop(now);
    else this.neighbours.update(now,grid,avoid);
    if (!resting) {
      this.nextYawn = now + YAWN_AFTER;
      return;
    }
    if (now < this.nextYawn) return;
    // Rotate among visible, uncovered toys. Don't cover the suggested swap.
    const count=N*N;
    for(let j=0;j<count;j++){
      const cell=(this.sleeper+27+j*13)%count;
      const p=grid[Math.floor(cell/N)][cell%N];
      if(!toy(p) || p.sp!=="none" || p.chained || avoid(cell))continue;
      this.sleeper=cell;
      this.reactions.set(p.id,{mood:"yawn",start:now,direction:cell%N>N/2?-1:1});
      break;
    }
    this.nextYawn=now+6200+(this.sleeper%5)*480;
  }

  pout(now:number,a:Piece,b:Piece) {
    this.wake(now);
    if(toy(a))this.reactions.set(a.id,{mood:"pout",start:now,direction:-1});
    if(toy(b))this.reactions.set(b.id,{mood:"pout",start:now+65,direction:1});
  }

  celebrate(now:number,grid:Grid,removed:Set<number>,wave:number) {
    if(wave<2)return;
    this.wake(now);
    // Prefer spectators beside or below the match that won't immediately fall.
    const candidates=new Map<number,number>();
    const bottom=Array<number>(N).fill(-1);
    for(const i of removed)bottom[i%N]=Math.max(bottom[i%N],i);
    for(const i of removed){
      for(const j of [i+N,i-1,i+1,i-N]){
        if(j<0||j>=N*N||Math.abs(i%N-j%N)>1||removed.has(j))continue;
        const p=grid[Math.floor(j/N)][j%N];
        if(!toy(p)||p.chained)continue;
        const rank=(j<bottom[j%N]?2:0)+(p.sp==="none"?0:1);
        candidates.set(j,rank);
      }
    }
    const cells=[...candidates].sort((a,b)=>a[1]-b[1]).slice(0,Math.min(5,wave+1));
    cells.forEach(([i],k)=>{
      const p=grid[Math.floor(i/N)][i%N]!;
      this.reactions.set(p.id,{mood:"cheer",start:now+40+k*42,direction:k%2?1:-1});
    });
  }

  current(id:number,now:number) {
    const r=this.reactions.get(id);
    if(!r)return;
    const q=(now-r.start)/duration[r.mood];
    if(q>=0 && q<1)return reactionPose(r.mood,q,r.direction);
  }
}

function reactionPose(mood:Mood,q:number,dir:number) {
  const arc=(a:number,b:number)=>{
    const u=clamp((q-a)/(b-a),0,1);
    return 4*u*(1-u);
  };
  let frame:Pose, angle=0, stretch=0, lift=0;
  if(mood==="yawn"){
    frame=q<.13||q>.89?"drowsy":q<.29||q>.76?"sleepy":"yawn";
    const inhale=arc(.12,.92);
    stretch=.068*inhale-.045*arc(0,.19)-.044*arc(.78,1);
    angle=dir*(.11*inhale-.085*arc(.76,1));
  }else if(mood==="pout"){
    frame=q<.07||q>.93?"blink":"pout";
    angle=dir*(.084*Math.sin(q*Math.PI*6)*Math.exp(-q*4)+.068*arc(.08,.97));
    stretch=-.14*arc(0,.21)-.054*arc(.14,1);
  }else{
    frame=q<.09||q>.9?"laugh":"cheer";
    const jump=arc(.07,.52)+.56*arc(.57,.94);
    lift=jump*6.5;
    angle=dir*.1*jump;
    stretch=.047*jump-.106*(arc(0,.1)+arc(.49,.6)+.5*arc(.92,1));
  }
  return {mood,q,dir,frame,angle,stretch,lift};
}

type Pen=CanvasRenderingContext2D;
type ReactionPose=ReturnType<typeof reactionPose>;

export function moveReaction(ctx:Pen,r:ReactionPose,row:number) {
  const lift=row===0?Math.min(1.4,r.lift):r.lift;
  if(lift>0){
    ellipse(ctx,0,19,15-lift*.6,3);
    ctx.fillStyle="#5213364f";
    ctx.fill();
  }
  ctx.translate(0,-lift-CELL*.42*r.stretch);
  ctx.rotate(r.angle);
  ctx.scale(1-.52*r.stretch,1+r.stretch);
}

// Small hand-drawn marks stay inside the tile and fade before the pose ends.
export function drawReaction(ctx:Pen,{mood,q,dir}:ReactionPose) {
  ctx.save();
  ctx.globalAlpha*=clamp(Math.min((q-.08)*6,(.97-q)*7),0,1);
  ctx.lineCap=ctx.lineJoin="round";
  if(mood==="yawn"){
    for(let i=0;i<2;i++){
      const u=clamp((q-.14-i*.18)*1.63,0,1);
      if(u===0||u===1)continue;
      ctx.save();
      ctx.translate(dir*(14+6*u),-8-12*u);
      ctx.scale(.75+.41*u,.75+.41*u);
      ctx.rotate(dir*.18);
      ctx.globalAlpha*=Math.sin(u*Math.PI)**.5;
      ctx.beginPath();
      ctx.moveTo(-2.5,-3);ctx.lineTo(2.5,-3);ctx.lineTo(-2.5,3);ctx.lineTo(2.5,3);
      ctx.strokeStyle="#fffbff";ctx.lineWidth=3.5;ctx.stroke();
      ctx.strokeStyle="#8961cf";ctx.lineWidth=1.65;ctx.stroke();
      ctx.restore();
    }
  }else if(mood==="pout"){
    ctx.translate(dir*16,-2+5*q);
    ctx.scale(dir,1);
    ctx.beginPath();
    ctx.moveTo(0,-4);
    ctx.bezierCurveTo(1,-1,5,2,2,4);
    ctx.bezierCurveTo(-2,7,-6,2,0,-4);
    ctx.strokeStyle="#fff9ff";ctx.lineWidth=1.25;ctx.stroke();
    ctx.fillStyle="#75d6ff";ctx.fill();
    ellipse(ctx,-1,1,.8,1.3,.3);ctx.fillStyle="white";ctx.fill();
  }else{
    for(const d of [-1,1]){
      const shine=3.6+1.2*Math.sin(q*4*Math.PI+d);
      sparklePath(ctx,d*17,-14+2*Math.cos(q*4*Math.PI),shine);
      ctx.lineWidth=1.6;ctx.strokeStyle="#fffde8";ctx.stroke();
      ctx.fillStyle="#ffc42e";ctx.fill();
    }
  }
  ctx.restore();
}
