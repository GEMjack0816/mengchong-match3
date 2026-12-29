import { expect, test } from "@playwright/test";
import { movement, passBall, plan, tripSeconds, type Seat } from "../src/room3d/play";

const seats:Seat[]=[-2.93,-.34,2.25,-2.27,.32,2.91].map((x,i)=>({x,z:i<3?-.89:2.52,asleep:false}));

test("paths avoid sleeping pets and obstacles and return exactly to their seat",()=>{
  const pairs=new Set<string>();
  for(let round=0;round<16;round++){
    const trip=plan(seats,[],round)!;
    expect(trip).toBeTruthy();
    if(trip.kind==="nuzzle")pairs.add(trip.paths.map(p=>p.id).join());
    for(const leg of trip.paths){
      const end=movement(leg,trip.kind,tripSeconds,trip.scale,.1);
      expect(Math.hypot(end.x,end.z)).toBeLessThan(.001);
      expect(end.angle).toBeCloseTo(.1);
      expect(end.walking).toBe(0);
    }
  }
  expect(pairs.size).toBe(4);
  const asleep=seats.map((seat,i)=>({...seat,asleep:i===0}));
  expect(plan(asleep,[],0)?.paths.map(p=>p.id)).toEqual([1,2]);
  expect(plan(seats,[{x:-.55,z:-.48}],0)?.paths.map(p=>p.id)).toEqual([3,4]);
  expect(plan(seats,seats,0)).toBeNull();
  expect(plan(seats.map(s=>({...s,asleep:true})),[],1)).toBeNull();
});

test("paws alternate with distance, hello is answered and the ball meets each batting paw",()=>{
  const hello=plan(seats,[],1)!;
  const greet=(t:number)=>hello.paths.map(p=>movement(p,hello.kind,t,hello.scale,0));
  expect(greet(2.61).map(m=>m.wave)).toEqual([1,0]);
  expect(greet(3.55).map(m=>m.wave)).toEqual([0,1]);
  const steps=Array.from({length:120},(_,i)=>greet(.36+i*.012)[0]).map(m=>m.walking*Math.sin(m.phase));
  expect(Math.min(...steps)).toBeLessThan(-.9);
  expect(Math.max(...steps)).toBeGreaterThan(.9);
  const toy=plan(seats,[],3)!;
  for(const [t,i] of [[2.35,0],[3.04,1],[3.73,0]]){
    const thrower=movement(toy.paths[i],toy.kind,t,toy.scale,0);
    expect(thrower.push).toBeGreaterThan(.9);
    expect(passBall(t).x*thrower.side).toBeCloseTo(-.53);
    expect(passBall(t).bounce).toBeCloseTo(0);
  }
});

test("actual room pauses for a tap or close-up and resumes play without spending fish",async({page})=>{
  test.setTimeout(46000);
  await page.emulateMedia({reducedMotion:"no-preference"});
  const errors:string[]=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{if(m.text().includes("Shader Error"))errors.push(m.text());});
  const id=(name:string)=>page.getByTestId(name);
  await page.goto("/");
  await page.getByRole("button",{name:"知道啦"}).click();
  await id("open-house").click();
  const canvas=id("room-3d"),rabbit=id("live-pet-0");
  await expect(canvas).toHaveAttribute("data-ready","true",{timeout:10000});
  const activity=(name:string)=>page.locator('[data-activity="'+name+'"]').waitFor({timeout:11500});
  const xy=()=>rabbit.evaluate(el=>[parseFloat(el.style.left),parseFloat(el.style.top)]);
  type GameWindow={__MC:{getSave():{petHouse:{fish:number}}}};
  const fish=()=>page.evaluate(()=>(window as unknown as GameWindow).__MC.getSave().petHouse.fish);
  const initial=await xy(),stock=await fish();
  await activity("walking");
  await activity("nuzzle");
  const near=await xy();
  expect(Math.abs(initial[0]-near[0])).toBeGreaterThan(1);
  await rabbit.click();
  await expect(id("social-hearts")).toBeVisible();
  await activity("idle");
  expect(Math.abs((await xy())[0]-near[0])).toBeLessThan(.6);
  await id("room-focus").click();
  await expect(id("room-focus")).toHaveAttribute("aria-pressed","true");
  await id("room-focus").click();
  await activity("walking");
  await activity("greet");
  expect(await fish()).toBe(stock);
  await page.emulateMedia({reducedMotion:"reduce"});
  await activity("idle");
  await expect.poll(async()=>Math.abs((await xy())[0]-initial[0])).toBeLessThan(.6);
  expect(errors).toEqual([]);
});