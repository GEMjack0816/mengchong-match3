import { expect, test, type Page } from "@playwright/test";

test.use({ hasTouch:true, isMobile:true, viewport:{width:390,height:844},reducedMotion:"reduce" });

async function room(page:Page) {
  await page.goto("/");
  await page.getByRole("button",{name:"知道啦"}).tap();
  await page.getByTestId("open-house").tap();
}
async function snapshot(page:Page){
  const download=page.waitForEvent("download");
  await page.getByTestId("save-house-shot").tap();
  expect((await download).suggestedFilename()).toMatch(/\.png$/);
  const result=await page.getByTestId("house-shot-preview").evaluate(async el=>{
    const img=el as HTMLImageElement;
    await img.decode();
    const c=document.createElement("canvas");
    c.width=96;c.height=80;
    const ctx=c.getContext("2d")!;
    ctx.drawImage(img,0,0,96,80);
    const data=ctx.getImageData(0,0,96,80).data;
    const bins=new Set<number>();
    for(let i=0;i<data.length;i+=4)bins.add((data[i]>>4)*256+(data[i+1]>>4)*16+(data[i+2]>>4));
    return {w:img.naturalWidth,colors:bins.size,pixels:c.toDataURL()};
  });
  expect(result.w).toBe(1600);
  expect(result.colors).toBeGreaterThan(80);
  await page.getByRole('button',{name:'收起合影预览'}).click();
  return result.pixels;
}
test("3D room projects six clickable pets, changes scenery and exports the actual camera",async({page})=>{
  const errors:string[]=[];
  page.on("pageerror",e=>errors.push(e.message));
  await room(page);
  await expect(page.getByTestId("room-3d")).toHaveAttribute("data-ready","true");
  for(let i=0;i<6;i++){
    const pet=page.getByTestId("live-pet-"+i);
    await pet.tap({timeout:3000});
    await expect(pet).toHaveAttribute("aria-pressed","true");
  }
  const photos=new Set<string>();
  for(const theme of ["mint","starry","cream","strawberry"]){
    await page.getByTestId("theme-"+theme).tap();
    photos.add(await snapshot(page));
  }
  expect(photos.size).toBe(4);
  await page.getByTestId("live-pet-0").tap();
  await page.getByTestId("room-focus").tap();
  const front=await snapshot(page);
  const r=await page.getByTestId("room-3d").boundingBox();
  await page.mouse.move(r!.x+15,r!.y+r!.height*.5);
  await page.mouse.down();
  await page.mouse.move(r!.x+r!.width-8,r!.y+r!.height*.5,{steps:6});
  await page.mouse.up();
  expect(await snapshot(page)).not.toEqual(front);
  await page.getByTestId("next-pet").tap();
  await expect(page.getByTestId("live-pet-1")).toHaveAttribute("aria-pressed","true");
  await page.getByTestId("room-focus").tap();
  await page.getByTestId("room-mode").tap();
  await expect(page.getByTestId("room-art")).toBeVisible();
  await page.getByTestId("room-mode").tap();
  await expect(page.getByTestId("room-3d")).toHaveAttribute("data-ready","true");
  expect(errors).toEqual([]);
});
test("when WebGL2 is unavailable the illustrated room still opens and responds",async({page})=>{
  await page.addInitScript(()=>{
    const get=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(this:HTMLCanvasElement,name:string,...args:unknown[]){
      return name==="webgl2"?null:Reflect.apply(get,this,[name,...args]);
    } as typeof get;
  });
  await room(page);
  await expect(page.getByTestId("room-art")).toBeVisible();
  await page.getByTestId("live-pet-3").tap();
  await expect(page.getByTestId("live-pet-3")).toHaveAttribute("aria-pressed","true");
});
