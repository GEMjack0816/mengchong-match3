// Rebuild checked-in transparent game pieces from the room's Three.js models.
// Usage: npm run art:board [-- none]  (PW_CHANNEL defaults to Chrome).
import { createServer } from "vite";
import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";

const vite = await createServer({ server: { host:"127.0.0.1", port:5198, open:false }, logLevel:"error" });
let browser;
try {
  await vite.listen();
  browser = await chromium.launch({channel:process.env.PW_CHANNEL || "chrome"});
  const page = await browser.newPage();
  page.on("pageerror",e=>console.error(e));
  page.on("console",msg=>{if (msg.type()==="error") console.error(msg.text())});
  await page.route("**/studio.html",route=>route.fulfill({contentType:"text/html",body:"<!doctype html><title>Board studio</title>"}));
  await page.goto(new URL("studio.html",vite.resolvedUrls.local[0]).href);
  const costumes=await page.evaluate(async()=>{
    const studio=await import("/src/room3d/boardStudio.ts");
    window.renderSheet=studio.renderSheet;
    return studio.costumes;
  });
  const only=process.argv.slice(2);
  if (only.some(id=>!costumes.includes(id))) throw Error("Unknown outfit");
  await mkdir("src/board-art",{recursive:true});
  for(const outfit of only.length ? only : costumes) {
    const url=await page.evaluate(id=>window.renderSheet(id),outfit);
    if (!url.startsWith("data:image/webp;base64,")) throw Error("WebP unavailable");
    const data=Buffer.from(url.split(",")[1],"base64");
    await writeFile("src/board-art/"+outfit+".webp",data);
    console.log(outfit,data.length);
  }
} finally {
  await browser?.close();
  await vite.close();
}
