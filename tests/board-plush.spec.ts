import { expect, test } from "@playwright/test";
import { poses } from "../src/game/plushTiles";
import type { AccessoryId } from "../src/game/types";

test.use({hasTouch:true,isMobile:true,viewport:{width:390,height:844}});
const outfits:AccessoryId[]=["none","bow","scarf","crown","sunglasses","strawberry","moonHat","sakuraClip","rainbowBow"];

test("every board outfit has six framed toys and all transparent poses",async({page})=>{
  await page.goto("/");
  const failures=await page.evaluate(async({outfits,rows})=>{
    const c=document.createElement("canvas");
    const ctx=c.getContext("2d",{willReadFrequently:true})!;
    const failures:string[]=[];
    for(const id of outfits){
      const img=new Image();
      img.src="/src/board-art/"+id+".webp";
      await img.decode();
      const n=img.naturalWidth/6;
      if(n<100||img.naturalHeight!==n*rows)failures.push(id+" size");
      c.width=c.height=n;
      for(let pet=0;pet<6;pet++){
        const frames=new Set<string>();
        for(let row=0;row<rows;row++){
          ctx.clearRect(0,0,n,n);
          ctx.drawImage(img,pet*n,row*n,n,n,0,0,n,n);
          const data=ctx.getImageData(0,0,n,n).data;
          let filled=0,clipped=0;
          for(let i=3;i<data.length;i+=4){
            if(data[i]<128)continue;
            filled++;
            const pos=Math.floor(i/4);
            if(pos<n||pos>=n*(n-1)||pos%n===0||pos%n===n-1)clipped++;
          }
          if(clipped||filled<.3*n*n) failures.push([id,pet,row,filled,clipped].join(":"));
          frames.add(c.toDataURL());
        }
        if(frames.size!==rows)failures.push(id+" duplicate "+pet);
      }
    }
    return failures;
  },{outfits,rows:poses.length});
  expect(failures).toEqual([]);
});

test("a touch selects a plush, neighbours turn inward and the swap clears pieces",async({page})=>{
  await page.addInitScript(()=>{
    const draw=CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage=function(this:CanvasRenderingContext2D,...args:Parameters<typeof draw>){
      const [sheet,,y,w]=args;
      if(this.canvas.dataset.testid==="board" && sheet instanceof HTMLImageElement && sheet.src.includes(".webp")){
        const key="pose"+y/w;
        if(!this.canvas.dataset[key])this.canvas.dataset[key]="seen";
      }
      Reflect.apply(draw,this,args);
    };
  });
  await page.goto("/");
  await page.getByRole("button",{name:"知道啦"}).tap();
  const board=page.getByTestId("board");
  await expect(page.getByTestId("goal-layers").locator("[data-plush]").first()).toBeVisible();
  const box=(await board.boundingBox())!;
  const tap=(i:number)=>page.touchscreen.tap(box.x+(i%8+.5)*box.width/8,box.y+(Math.floor(i/8)+.5)*box.height/8);
  const seen=(frame:typeof poses[number])=>expect(board).toHaveAttribute("data-pose"+poses.indexOf(frame),"seen");
  await seen("open");
  await tap(27);
  await seen("leap"); await seen("wink"); await seen("left"); await seen("right");
  await tap(27);
  type Client={__MC:{getHint():[number,number]}};
  const hint=await page.evaluate(()=>(window as unknown as Client).__MC.getHint());
  for(const cell of hint)await tap(cell);
  await seen("laugh");
  await expect.poll(async()=>Number(await page.getByTestId("score-value").textContent())).toBeGreaterThan(0);
});

test("if the sheet is missing the illustrated board still accepts a match",async({page})=>{
  let blocked=0;
  await page.route(/\/board-art\/none(?:-[\w-]+)?\.webp(?:\?.*)?$/,route=>{
    if(route.request().resourceType()!=="image")return route.continue();
    blocked++;
    return route.abort();
  });
  await page.goto("/");
  await page.getByRole("button",{name:"知道啦"}).tap();
  const board=page.getByTestId("board");
  await expect.poll(()=>blocked).toBeGreaterThan(0);
  await expect(page.getByTestId("goal-layers").locator("[data-plush]")).toHaveCount(0);
  await expect.poll(()=>board.evaluate(el=>{
    const c=el as HTMLCanvasElement;
    const ctx=c.getContext("2d")!;
    const data=ctx.getImageData(0,0,c.width,c.height).data;
    let bright=0;
    for(let i=0;i<data.length;i+=32)if(data[i]>220&&data[i+1]>167)bright++;
    return bright;
  })).toBeGreaterThan(500);
  const box=(await board.boundingBox())!;
  type Client={__MC:{getHint():[number,number]}};
  for(const i of await page.evaluate(()=>(window as unknown as Client).__MC.getHint())){
    await page.touchscreen.tap(box.x+(i%8+.5)*box.width/8,box.y+(Math.floor(i/8)+.5)*box.height/8);
  }
  await expect.poll(async()=>Number(await page.getByTestId("score-value").textContent())).toBeGreaterThan(0);
});
