import { test, expect } from "@playwright/test";
import { MEET_AFTER, MEET_MS, Neighbours, PARTY_MS, victoryPose } from "../src/game/boardSocial";
import { Game } from "../src/game/engine";
import { Sfx } from "../src/game/audio";
import { N } from "../src/game/types";

const sfx=new Sfx();
sfx.muted=true;

function setup(){
  const game=new Game({onHud(){}});
  game.reset("level",1);
  const pair=new Neighbours();
  const toys=game.grid.flat();
  const frames=(ms:number)=>toys.map((p,i)=>pair.pose(p!.id,i,ms)?.frame).filter(Boolean);
  return {game,toys,pair,frames};
}

test("a pair makes eye contact, cuddles and parts without moving grid cells",()=>{
  const {game,pair,frames}=setup();
  const snapshot=game.snapshot();
  pair.update(MEET_AFTER-1,game.grid,()=>false);
  expect(frames(MEET_AFTER-1)).toEqual([]);
  pair.update(MEET_AFTER,game.grid,()=>false);
  expect(frames(MEET_AFTER+560)).toEqual(["meetR","meetL"]);
  expect(frames(MEET_AFTER+1250)).toEqual(["snugR","snugL"]);
  expect(frames(MEET_AFTER+MEET_MS)).toEqual([]);
  expect(game.snapshot()).toEqual(snapshot);
});

test("row boundaries, new hints, changed ids, locks and power-ups break a pair",()=>{
  const {game,pair,frames,toys}=setup();
  const start=(a:number,b:number)=>{
    pair.stop(0);
    pair.update(MEET_AFTER,game.grid,i=>i!==a&&i!==b);
    return frames(MEET_AFTER+540);
  };
  expect(start(7,8)).toEqual([]);
  toys[26]!.chained=true;
  expect(start(26,27)).toEqual([]);
  toys[26]!.chained=false;
  toys[26]!.sp="row";
  expect(start(26,27)).toEqual([]);
  expect(start(27,28)).toHaveLength(2);
  pair.update(MEET_AFTER+700,game.grid,i=>i===28);
  expect(frames(MEET_AFTER+700)).toHaveLength(0);
  expect(start(27,28)).toHaveLength(2);
  game.grid[3][3]={...toys[27]!,id:123456};
  pair.update(MEET_AFTER+600,game.grid,()=>false);
  expect(frames(MEET_AFTER+600)).toHaveLength(0);
});

test("victory travels upwards and every toy joins the second jump",()=>{
  expect(victoryPose(155,7,0)?.frame).toBe("cheer");
  expect(victoryPose(155,0,3)).toBeUndefined();
  for(let i=0;i<N*N;i++){
    const r=Math.floor(i/N),c=i%N;
    const pose=victoryPose(950,r,c)!;
    expect(pose.frame).toBe("leap");
    expect(pose.lift).toBeGreaterThan(0);
    if(!r)expect(pose.lift).toBeLessThan(2);
    expect(victoryPose(PARTY_MS,r,c)).toBeUndefined();
  }
});

test("a last-move win is saved before the wave and settles only once",()=>{
  let wins=0;
  const game=new Game({onHud(){},onWinReady(){wins++}});
  game.reset("level",1);
  game.goals.forEach(g=>g.n=0);
  game.moves=0;
  game.beginWin(sfx);
  expect(game.snapshot().overlay).toBe("win");
  game.update(PARTY_MS-1,.016);
  expect(game.overlay).toBe("none");
  game.update(PARTY_MS,.016);
  expect(game.overlay).toBe("win");
  expect(wins).toBe(1);
});

test("the victory wave can be skipped and reduced motion starts rewards immediately",()=>{
  for(const reduced of [true,false]){
    const {game}=setup();
    game.reducedMotion=reduced;
    const moves=game.moves;
    game.goals.forEach(g=>g.n=0);
    game.beginWin(sfx);
    expect(game.phase).toBe("bonus");
    expect(game.moves).toBe(reduced?moves-1:moves);
    game.skipBonusNow();
    const score=game.score;
    game.update(PARTY_MS+100,.016);
    expect(game.overlay).toBe("win");
    expect(game.score).toBe(score);
    expect(game.moves).toBe(0);
  }
});
