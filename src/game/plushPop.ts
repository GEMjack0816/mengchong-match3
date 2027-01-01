import { CELL, clamp, easeInOut, easeOutCubic, type Particle } from "./types";
import { ellipse, sparklePath, starPath } from "./draw";

type Pen = CanvasRenderingContext2D;
const coats = [
  ["#fff9f1","#ffaccc"], ["#ffe5b7","#ff8c49"], ["#ffe4b9","#ba663b"],
  ["#e0ffb3","#4ecc8a"], ["#fffbb3","#ffbf27"], ["#f6e5ff","#ac83ff"],
];
export const releaseAt = .69;
const smooth = (v:number) => easeInOut(clamp(v,0,1));

// Shared clock for the toy and its flying fibres. The feet stay planted while
// loading the spring. At the top edge a shorter hop keeps the face in frame.
export function popPose(q:number, y:number, seed:number, reduced:boolean, bonus:boolean) {
  if (reduced) return { x:1, y:1, offset:0, angle:0, alpha:1-smooth((q-.28)/.72) };
  const press = smooth(q/.24) * (1-smooth((q-.24)/.19));
  const stretch = smooth((q-.23)/.2) * (1-smooth((q-.43)/.2));
  const flight = clamp((q-.27)/.8,0,1);
  const force = bonus ? .55 : 1;
  const lift = Math.min(CELL*.31, Math.max(2, y-CELL*.45)) * flight * (2-flight) * force;
  const swell = smooth((q-.44)/.24);
  const snap = smooth((q-releaseAt)/(1-releaseAt));
  const scale = (1+.115*swell*force)*(1-snap);
  return {
    x:scale*(1+(.187*press-.097*stretch)*force),
    y:scale*(1+(-.29*press+.176*stretch)*force),
    offset:press*CELL*.122*force-lift,
    angle:Math.sin(seed*4.71+.8)*(.145*stretch+.085*swell)*force,
    alpha:1-snap,
  };
}

// Stamp the light, star and textured pom-poms once, even on a full-board clear.
type Stamp = "star" | "glint" | "light" | "tuft";
const stamps = new Map<string, HTMLCanvasElement>();
function stamp(kind:Stamp, coat=0) {
  const key=kind+coat;
  const prior=stamps.get(key);
  if(prior)return prior;
  const c=document.createElement("canvas");
  c.width=c.height=96;
  const g=c.getContext("2d")!;
  g.translate(48,48);
  if(kind==="light"||kind==="glint"){
    const glow=g.createRadialGradient(0,0,0,0,0,48);
    glow.addColorStop(0,"#fffde5");
    glow.addColorStop(.23,"#ffe786cc");
    glow.addColorStop(.56,"#ffad5c48");
    glow.addColorStop(1,"#ff9e5e00");
    g.fillStyle=glow;
    g.fillRect(-48,-48,96,96);
    if(kind==="glint"){
      g.scale(.79,1);
      sparklePath(g,0,0,46);
      g.fillStyle="#fffdf2";
      g.fill();
      g.lineWidth=2;
      g.strokeStyle="#fff5c9";
      g.stroke();
    }
  } else if(kind==="star"){
    g.lineJoin="round";
    starPath(g,0,0,39,21);
    g.lineWidth=11;
    g.strokeStyle="#fffcdd";
    g.stroke();
    const gold=g.createLinearGradient(0,-35,0,32);
    gold.addColorStop(0,"#fff8a3");
    gold.addColorStop(.47,"#ffdc42");
    gold.addColorStop(1,"#ff8d38");
    g.strokeStyle="#ff9d43";
    g.lineWidth=4;
    g.stroke();
    g.fillStyle=gold;
    g.fill();
    ellipse(g,-8,-9,5,8,.66);
    g.fillStyle="white";
    g.fill();
  } else {
    const [milk,fur]=coats[coat];
    // Downy outline and curled strands. No game randomness is consumed.
    g.lineCap="round";
    for(let k=0;k<87;k++){
      const a=k*2.4,r=35+8*Math.sin(17*k);
      g.beginPath();
      g.moveTo(21*Math.cos(a),21*Math.sin(a));
      g.quadraticCurveTo(32*Math.cos(a+.12),32*Math.sin(a+.12),r*Math.cos(a),r*Math.sin(a));
      g.strokeStyle=k%3?milk+"cc":fur;
      g.lineWidth=1.5+(k%4);
      g.stroke();
    }
    const volume=g.createRadialGradient(-9,-13,1,0,0,37);
    volume.addColorStop(0,"#fffefa");volume.addColorStop(.5,milk);volume.addColorStop(1,fur);
    g.fillStyle=volume;
    for(let k=0;k<7;k++){
      const a=k*2*Math.PI/7;
      ellipse(g,17*Math.cos(a),16*Math.sin(a),18,17);
      g.fill();
    }
    for(let k=0;k<16;k++){
      const a=k*2.4;
      g.beginPath();
      g.arc(Math.cos(a)*23,Math.sin(a)*21,7+(k%4),a-.81,a+.59);
      g.lineWidth=2.8;
      g.strokeStyle=k%3?"#ffffffbb":fur+"88";
      g.stroke();
    }
  }
  stamps.set(key,c);
  return c;
}

export function drawTakeoff(ctx:Pen,x:number,y:number,q:number) {
  const flight=smooth((q-.24)/.36);
  if(!flight)return;
  ctx.save();
  ctx.translate(x,y+CELL*.37);
  ctx.globalAlpha=.4*flight*(1-smooth((q-.67)/.33));
  ctx.fillStyle="#351334";
  ellipse(ctx,0,0,16-6*flight,3.8);
  ctx.fill();
  ctx.globalAlpha=.64*flight;
  ctx.drawImage(stamp("light"),-33,-54,66,51);
  ctx.restore();
}

export function warmPlushPop() {
  stamp("light");
  stamp("star");
  stamp("glint");
  for(let t=0;t<coats.length;t++)stamp("tuft",t);
}

const tuft=6, star=7, glint=8, flash=9;

// Reuse the existing burst's pool and random samples. Coarse lint travels
// slowly; pinpoints shoot further, then twinkle as the next row drops.
export function dressBurst(pool:Particle[], start:number, coat:number, at:number, tier:number, bonus:boolean) {
  const count=pool.length-start-1;
  if(count<1)return;
  const origin=pool[start];
  const height=popPose(releaseAt,origin.y,0,false,bonus).offset;
  const spin=(origin.x*.31+origin.y*.73)%6.28;
  const power=bonus ? .73 : 1+.075*Math.min(3,tier-1);
  for(let i=0;i<=count;i++){
    const p=pool[start+i];
    p.kind=i===count?flash:i%3===0?tuft:i%5===1?star:glint;
    const fluff=p.kind===tuft;
    const a=spin+Math.PI*2*i/count+(p.rot-1.57)*.16;
    const speed=(fluff?218:310)*power*(.85+.35*p.rot/Math.PI);
    p.y+=height;
    // Sparkles start just outside the toy while it is still shrinking.
    const lead = bonus ? 8 : 19;
    p.emitAt=at+(i===count?0:fluff?0:-lead+i%3*4);
    if(i!==count){
      const radial=(fluff?6:14)*power;
      p.x+=Math.cos(a)*radial;
      p.y+=Math.sin(a)*radial;
    }
    p.delay=0;
    p.vx=Math.cos(a)*speed;
    p.vy=Math.sin(a)*speed-32;
    p.grav=fluff?288:170;
    p.drag=fluff?6.9:6.3;
    p.size=(p.kind===flash?CELL*.66:fluff?5.8+p.size*.41:p.kind===star?8.1:5+p.size*.53)*power;
    p.max=(p.kind===flash ? .176 : fluff ? .292 : p.kind===star ? .34 : .275)*(bonus ? .72 : 1);
    p.coat=coat;
  }
}

export function drawBurstParticle(ctx:Pen,p:Particle) {
  const u=p.life/p.max;
  if(u<=0 || u>=1)return;
  if(p.kind===flash){
    const radius=p.size*(.27+.73*easeOutCubic(u));
    ctx.globalAlpha*=1-u;
    ctx.drawImage(stamp("light"),p.x-radius,p.y-radius,2*radius,2*radius);
    ctx.strokeStyle="#fff5cf";
    ctx.lineWidth=2.6*(1-u)+.45;
    ctx.lineCap="round";
    ctx.beginPath();
    for(let k=0;k<5;k++){
      const a=k*1.257+u;
      ctx.moveTo(p.x+Math.cos(a)*radius,p.y+Math.sin(a)*radius);
      ctx.arc(p.x,p.y,radius,a,a+.68);
    }
    ctx.stroke();
    return;
  }
  const sec=p.life;
  const distance=(1-Math.exp(-p.drag*sec))/p.drag;
  const x=p.x+p.vx*distance+Math.sin(p.rot+sec*13)*u*3;
  const y=p.y+p.vy*distance+.5*p.grav*sec*sec;
  const r=p.size*(.42+.58*smooth(u/.19))*(1-.55*u*u);
  ctx.translate(x,y);
  ctx.rotate(p.kind===glint?.27*Math.sin(u*6+p.rot):p.rot+sec*p.vr);
  ctx.globalAlpha*=1-smooth((u-.23)/.77);
  if(p.kind===glint){
    const pulse=.85+.24*Math.sin(p.rot+u*11);
    ctx.scale(pulse,pulse);
  }
  const art=p.kind===tuft?stamp("tuft",p.coat):stamp(p.kind===star?"star":"glint");
  ctx.drawImage(art,-r,-r,r*2,r*2);
}
