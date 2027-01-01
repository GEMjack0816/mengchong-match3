import { expect, test } from "@playwright/test";
import { eyelids, HOP_MS, IdleMotion, selectHop } from "../src/game/plushMotion";
import { Game } from "../src/game/engine";
import { Sfx } from "../src/game/audio";

test("idle gestures are sparse, varied and independent of game state",()=>{
  const g=new Game({onHud(){}});
  g.reset("level",1);
  const before=g.snapshot();
  const idle=new IdleMotion();
  idle.reset(0);
  const seen=new Set<string>();
  const ids=g.grid.flat().map(p=>p!.id);
  const frequent=new Set(["open","drowsy","blink"]);
  for(let now=0;now<22000;now+=40){
    idle.update(now,g.grid,i=>i<8);
    const poses=ids.map(id=>idle.pose(id,now));
    poses.forEach(p=>seen.add(p));
    if(poses.filter(p=>!frequent.has(p)).length>2)throw Error("crowded");
    if(poses.slice(0,8).some(p=>!frequent.has(p)))throw Error("ignored exclusion");
  }
  expect([...seen]).toEqual(expect.arrayContaining(["tiltL","tiltR","earsUp","earsOut","blink","drowsy"]));
  expect(g.snapshot()).toEqual(before);
  const times=(id:number)=>Array.from({length:1400},(_,i)=>10*i).filter(t=>eyelids(id,t)==="blink");
  expect(times(1)).not.toEqual(times(2));
  expect(times(1).filter(t=>t<4700)).not.toEqual(times(1).filter(t=>t>=4700&&t<9400).map(t=>t-4700));
});

test("selection compresses, leaps once and settles, with a shorter top row hop",()=>{
  const peak=selectHop(190,3);
  expect(selectHop(30,3).y).toBeLessThan(1);
  expect(peak.frame).toBe("leap");
  expect(peak.lift).toBeGreaterThan(11);
  expect(selectHop(190,0).lift).toBeLessThanOrEqual(2);
  expect(selectHop(420,3).lift).toBeLessThan(peak.lift*.3);
  expect(selectHop(HOP_MS,3)).toMatchObject({x:1,y:1,offset:0,frame:"wink"});
});

test("retapping cancels a hop and an immediate adjacent tap still swaps",()=>{
  const g=new Game({onHud(){}});
  const sound=new Sfx();
  sound.muted=true;
  g.reset("level",1);
  const [a,b]=g.findHint()!;
  const tap=(i:number)=>{g.pointerDown(g.cx(i),g.cy(i),sound);g.pointerUp(sound)};
  const moves=g.moves;
  tap(a);
  g.update(140,.016);
  expect(g.selected).toBe(a);
  tap(a);
  expect(g.selected).toBeNull();
  expect(g.moves).toBe(moves);
  tap(a);tap(b);
  expect(g.selected).toBeNull();
  expect(g.phase).toBe("busy");
});
