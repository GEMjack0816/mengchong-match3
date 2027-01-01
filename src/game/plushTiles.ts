import type { AccessoryId } from "./types";

// Shared with the art studio. Each column is a pet; each row is a pose.
export const poses=["open","blink","wink","laugh","left","right",
  "drowsy","leanL","tiltL","leanR","tiltR","earsUp","earsOut","earsBack","leap",
  "sleepy","yawn","cheer","pout","meetL","meetR","snugL","snugR"] as const;
export type Pose=typeof poses[number];
const urls=new Map<string,string>();
const sheets=new Map<AccessoryId,HTMLImageElement>();

export function registerPlushTiles(assets:Record<string,string>){
  for(const [key,url] of Object.entries(assets)){
    urls.set(key.split("/").pop()!.replace(/\.webp$/,""),url);
  }
  sheetFor("none");
}

// Vite emits URLs for regular builds. Only fetch outfits the player wears.
// Portable builds inline the same sheets so they work without a network.
export function sheetFor(wear:AccessoryId) {
  let img=sheets.get(wear);
  if(!img){
    const url=urls.get(wear);
    if(!url)return;
    img=new Image();
    img.decoding="async";
    img.src=url;
    sheets.set(wear,img);
  }
  return img;
}

export function drawPlush(ctx:CanvasRenderingContext2D,t:number,frame:Pose,wear:AccessoryId,size:number) {
  const sheet=sheetFor(wear);
  if(!sheet?.complete || !sheet.naturalWidth)return false;
  const side=sheet.naturalWidth/6;
  ctx.drawImage(sheet,t*side,poses.indexOf(frame)*side,side,side,-size/2,-size/2,size,size);
  return true;
}
