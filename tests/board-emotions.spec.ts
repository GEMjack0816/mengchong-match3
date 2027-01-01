import { expect, test } from "@playwright/test";
import { BoardEmotions, YAWN_AFTER } from "../src/game/boardEmotions";
import { Game } from "../src/game/engine";
import { Sfx } from "../src/game/audio";
import { N, type Piece } from "../src/game/types";

const sound=new Sfx();
sound.muted=true;

function scene(){
  const game=new Game({onHud(){}});
  game.reset("level",1);
  const pets=game.grid.flat().filter((p):p is Piece=>!!p);
  const moods=new BoardEmotions();
  const reacting=(now:number)=>pets.filter(p=>!!moods.current(p.id,now));
  return {game,moods,reacting,pets};
}

test("one idle yawn avoids hints, ends on input and waits again",()=>{
  const {game,moods,reacting,pets}=scene();
  const before=game.snapshot();
  const update=(time:number,idle=true)=>moods.update(time,game.grid,idle,i=>i===27||i===28);
  update(YAWN_AFTER-1);
  expect(reacting(YAWN_AFTER-1)).toHaveLength(0);
  update(YAWN_AFTER);
  const sleepers=reacting(YAWN_AFTER+840);
  expect(sleepers).toHaveLength(1);
  const id=sleepers[0].id;
  expect([pets[27].id,pets[28].id]).not.toContain(id);
  expect(moods.current(id,YAWN_AFTER+360)?.frame).toBe("sleepy");
  expect(moods.current(id,YAWN_AFTER+840)?.frame).toBe("yawn");
  moods.wake(13000);
  expect(reacting(13001)).toHaveLength(0);
  update(24000,false);
  update(26000);
  expect(reacting(26000)).toHaveLength(0);
  expect(game.snapshot()).toEqual(before);
});

test("only neighbouring survivors cheer from wave two, with no edge wrapping",()=>{
  const {game,moods,reacting,pets}=scene();
  const removed=new Set([7,15,23]);
  for(const i of removed)pets[i].popAt=0;
  moods.celebrate(0,game.grid,removed,1);
  expect(reacting(300)).toHaveLength(0);
  moods.celebrate(1000,game.grid,removed,2);
  const fans=reacting(1300);
  expect(fans).toHaveLength(3);
  for(const p of fans){
    expect([6,14,22,31]).toContain(pets.indexOf(p));
    expect(moods.current(p.id,1300)?.frame).toBe("cheer");
  }
  expect(reacting(2000)).toHaveLength(0);
  moods.celebrate(2100,game.grid,new Set(pets.map((_,i)=>i)),7);
  expect(reacting(2400)).toHaveLength(0);
});

test("a failed swap returns both toys without charging a move, then accepts input",()=>{
  const {game,pets}=scene();
  const idx=pets.findIndex((_,i)=>i%N<N-1&&!game.validSwap(i,i+1));
  expect(idx).toBeGreaterThanOrEqual(0);
  const original=game.snapshot();
  game.trySwap(idx,idx+1,sound);
  for(let t=0;t<420;t+=10)game.update(t,.01);
  expect(game.phase).toBe("idle");
  expect(game.grid.flat()).toEqual(pets);
  expect(game.score).toBe(original.score);
  expect(game.moves).toBe(original.moves);
  const [a,b]=game.findHint()!;
  for(const i of [a,b]){
    game.pointerDown(game.cx(i),game.cy(i),sound);
    game.pointerUp(sound);
  }
  expect(game.phase).toBe("busy");
  game.update(560,.016);
  expect(game.moves).toBe(original.moves-1);
});
