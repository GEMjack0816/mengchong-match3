import { test, expect } from "@playwright/test";
import { popPose, releaseAt } from "../src/game/plushPop";
import { Game } from "../src/game/engine";
import { Sfx } from "../src/game/audio";
import { CELL, POP_MS } from "../src/game/types";

const sound = new Sfx();
sound.muted = true;

test("plush compresses at its feet, hops and releases near the apex",()=>{
  const pose=(q:number,y=175)=>popPose(q,y,7,false,false);
  const press=pose(.24),hop=pose(.45),apex=pose(releaseAt);
  expect(press.x).toBeGreaterThan(1);
  expect(press.y).toBeLessThan(.75);
  expect(press.offset+press.y*CELL*.42).toBeCloseTo(CELL*.42,1);
  expect(hop.y).toBeGreaterThan(1);
  expect(hop.offset).toBeLessThan(0);
  expect(apex.offset).toBeLessThan(hop.offset);
  expect(pose(releaseAt,CELL/2).offset).toBeGreaterThan(-3);
  expect(apex.alpha).toBe(1);
  expect(pose(1).alpha).toBe(0);
  for(let i=0;i<=100;i++){
    const p=popPose(i/100,75,17,true,false);
    expect([p.x,p.y,p.offset,p.angle]).toEqual([1,1,0,0]);
  }
});

test("the burst follows the pop clock through collapse without extra scoring",()=>{
  const game=new Game({onHud(){}});
  game.reset("relax",1);
  const piece=game.grid[3][3]!;
  game.phase="busy";
  game.slowUntil=400;
  game.applyClear({removed:new Set([27]),kept:new Set()},sound,27);
  const motes=game.particles.filter(p=>p.emitAt!==undefined);
  expect(new Set(motes.map(p=>p.kind)).size).toBe(4);
  expect(motes.every(p=>p.coat===piece.t)).toBe(true);
  game.update(100,.016);
  expect(motes.every(p=>p.life<0)).toBe(true);
  game.update(POP_MS-1,.016);
  expect(motes.every(p=>p.life>0)).toBe(true);
  expect(game.grid[3][3]).toBe(piece);
  game.update(POP_MS,.016);
  expect(game.grid[3][3]).not.toBe(piece);
  expect(game.score).toBe(60);
  game.update(540,.016);
  expect(game.particles.some(p=>motes.includes(p))).toBe(false);
  game.reset("level",1);
  expect(game.particles).toHaveLength(0);
});

test("full board clear stays bounded and discards old particles on restore",()=>{
  const game=new Game({onHud(){}});
  game.reset("relax",1);
  for(const p of [game.grid[3][3]!,game.grid[3][4]!]){
    p.sp="rainbow";p.t=-1;
  }
  game.trySwap(27,28,sound);
  game.update(130,.016);
  expect(game.particles.length).toBeLessThanOrEqual(436);
  expect(game.snapshot().grid.flat().filter(Boolean)).toHaveLength(0);
  expect(game.moves).toBe(1);
  game.restore(game.snapshot(),sound);
  expect(game.particles).toHaveLength(0);
});
