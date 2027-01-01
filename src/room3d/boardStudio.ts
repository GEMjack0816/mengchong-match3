// Art pipeline only. The game ships the rendered poses; the 3D renderer
// remains lazy-loaded until the player enters the room.
import * as T from "three";
import { Clay, Paint, release } from "./clay";
import { makePet, type Puppet } from "./pets";
import type { AccessoryId } from "../game/types";
import { poses, type Pose } from "../game/plushTiles";

export const costumes:AccessoryId[]=["none","bow","scarf","crown","sunglasses","strawberry","moonHat","sakuraClip","rainbowBow"];
const size=128;
const renderSize=360;
const gl=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
gl.setSize(renderSize,renderSize,false);
gl.setClearColor(0,0);
gl.shadowMap.enabled=true;
gl.shadowMap.type=T.PCFSoftShadowMap;
const paint=new Paint();
const scene=new T.Scene();
const key=new T.DirectionalLight("#fff0e5",2.32);
key.position.set(-3.3,5,4);
key.castShadow=true;
Object.assign(key.shadow.camera,{left:-1.6,right:1.6,top:2.6,bottom:-.6,near:1,far:12});
key.shadow.mapSize.set(1024,1024);
key.shadow.normalBias=.013;
key.shadow.bias=-.00018;
const rim=new T.DirectionalLight("#fff4d9",3.35);
rim.position.set(3,4,-4);
const edge=new T.DirectionalLight("#ffd9ee",1.95);
edge.position.set(-5,-.35,-4.8);
scene.add(key,rim,edge,new T.HemisphereLight("#fffaff","#ffced6",1.67));
const camera=new T.OrthographicCamera(-1,1,1,-1,.1,20);
camera.position.set(0,1.34,7);
camera.lookAt(0,.99,0);

// The regular mouth can be hidden independently in the studio. These
// sculpts live on the same head joint, including the duck's two-part bill.
function expressions(model:Puppet,t:number,wear:AccessoryId) {
  const bear=t===2,frog=t===3,duck=t===4;
  const y=frog?-.09:duck?-.18:-.263,z=bear?.704:.665;
  const mouths=new Map<Pose,T.Mesh>();
  for(const kind of ["sleepy","yawn","cheer","pout"] as const){
    const c=new Clay(paint.clay);
    const pout=kind==="pout",joy=kind==="cheer",small=kind==="sleepy";
    const h=small?.071:joy?.122:.167,w=small?.072:joy?.204:.136;
    if(duck){
      const gap=pout?.035:h*.81;
      c.ball("#ff9224",[0,y+gap,.69],[pout?.169:.241,.065,.149]);
      c.ball("#f87317",[0,y-gap,.686],[.168,.057,.135]);
    }
    if(pout){
      c.ball("#fb7182",[0,y-.019,z+.024],[.096,.069,.065]);
      c.cord("#532334",[[-.147,y-.036,z+.059],[-.063,y+.021,z+.09],[0,y+.04,z+.1],[.063,y+.021,z+.09],[.147,y-.036,z+.059]],.031);
      for(const d of [-1,1]){
        const eyeY=frog?.413:0,eyeX=frog?.37:.333;
        if(wear!=="sunglasses"){
          c.ball("#643544",[d*eyeX,eyeY+.204,frog?.51:.562],[.109,.026,.029],[0,d*.35,-d*.42]);
          c.dot("#fffcf3",[d*(eyeX+.048),eyeY-.062,frog?.632:.672],.037);
        }
        c.ball("#ff808a",[d*.489,frog?.033:-.165,.518],[.159,.098,.067],[.1,d*.68,0]);
        c.ball("#ffd7c4",[d*.452,frog?.062:-.139,.589],[.042,.015,.014],[0,d*.62,.09]);
      }
    }else{
      c.ball("#532034",[0,y,z+.035],[w,h,.055],[0,0,0],joy?-.49:0);
      c.ball("#ff7487",[0,y-h*.48,z+.079],[w*(joy?.51:.65),h*(joy?.31:.39),.019]);
    }
    const mesh=c.mesh(model.face);
    mesh.visible=false;
    mouths.set(kind,mesh);
  }
  return mouths;
}

function pose(model:Puppet,pet:number,frame:Pose,wear:AccessoryId,mouths:ReturnType<typeof expressions>) {
  const {body,face,arms,eyes,feet,tail}=model;
  // Short seated proportions keep the full silhouette, toes and raised ears
  // in one cell. Move joints before rendering rather than warping the image.
  model.highlight.visible=false;
  model.shade.visible=false;
  const yawn=frame==="yawn",sleepy=frame==="sleepy",joy=frame==="cheer",pout=frame==="pout";
  const snug=frame==="snugL"||frame==="snugR";
  const partner=frame==="meetL"||frame==="snugL"?-1:frame==="meetR"||frame==="snugR"?1:0;
  const leap=frame==="leap",happy=frame==="laugh"||leap||joy,wink=frame==="wink";
  for(const [key,mouth] of mouths)mouth.visible=key===frame;
  model.smile!.visible=!mouths.has(frame);
  const tilt=frame==="tiltL"?1:frame==="leanL"?.48:frame==="tiltR"?-1:frame==="leanR"?-.48:0;
  const flick=snug?.39:pout?.655:yawn?.445:sleepy?.248:joy?-.17:frame==="earsUp"?-.25:frame==="earsOut"?.57:frame==="earsBack"?.21:0;
  for(const [i,ear] of model.ears.entries()){
    const side=i*2-1;
    const strength=pet===4?1.45:pet===3?1.22:pet===0?.89:1;
    const sweep=flick*(i===0&&frame==="earsBack"?-.68:1);
    ear.rotation.set(sweep*.52,0,(pet===4?1:-side)*strength*(sweep+(leap?-.13:0)));
  }
  const look=frame==="left"?-1:frame==="right"?1:0;
  const angle=[.075,-.084,.052,-.048,.044,-.064][pet];
  body.rotation.y=partner ? angle*.23+partner*.14 : angle+look*.1;
  face.position.x=partner*(snug?.088:.034);
  face.position.y=pet===0?.995:1.065;
  face.scale.set(pet===0?1.225:1.135,pet===0?.91:1.09,1);
  const nod=pout?.135:yawn?-.224:sleepy?.137:wear==="sunglasses" && frame==="blink" ? .12 : 0;
  face.rotation.set(-.083-(happy?.095:0)+nod,look*.31-tilt*.115+(wink?-.12:0),wink?-.14:look*.073+angle*.31+tilt*.297);
  if(partner){
    face.rotation.set(snug?-.134:-.065,partner*(snug?.123:.414),-partner*(snug?.235:.19));
  }
  tail.scale.setScalar(.9);
  tail.rotation.x=happy?.35:0;
  for(let j=0;j<2;j++){
    const d=j*2-1;
    eyes[j].open.position.x=snug?0:partner*.038;
    eyes[j].open.visible=!snug&&!yawn&&frame!=="blink"&&!happy&&!(wink&&j===1);
    eyes[j].closed.visible=!eyes[j].open.visible;
    eyes[j].closed.rotation.z=frame==="blink"||yawn?Math.PI:0;
    eyes[j].open.scale.set(pout?1.29:1.2,frame==="drowsy"||sleepy?.53:pout?1.28:1.19,1.13);
    eyes[j].closed.scale.setScalar(1.22);
    feet[j].position.set((leap?.106:.046)*d,leap?.055:-.01,.03);
    arms[j].position.set(d*.494,leap?.73:.61,.32);
    const wave=happy||wink&&j===1;
    arms[j].rotation.set(wave?-.58:-.24,0,d*(leap?2.28:wave?1.52:.05));
    if(snug){
      arms[j].position.set(d*.435,.58,.438);
      arms[j].rotation.set(-.57,0,-d*.33);
    }else if(joy){
      arms[j].position.set(d*.663,.816,.494);
      arms[j].rotation.set(-.48,0,d*2.25);
    }else if(yawn&&j===0){
      arms[j].position.set(-.292,.744,.624);
      arms[j].rotation.set(-.75,0,-2.26);
    }else if(pout){
      arms[j].position.set(d*.257,.506,.47);
      arms[j].rotation.set(-.72,0,-d*.7);
    }
  }
}

export function renderSheet(wear:AccessoryId) {
  const strip=document.createElement("canvas");
  strip.width=renderSize;
  strip.height=renderSize*poses.length;
  const pen=strip.getContext("2d",{willReadFrequently:true})!;
  const sheet=document.createElement("canvas");
  sheet.width=6*size;
  sheet.height=poses.length*size;
  const ctx=sheet.getContext("2d")!;
  ctx.imageSmoothingQuality="high";
  for(let t=0;t<6;t++){
    const model=makePet(scene,paint,t,wear,"happy",undefined,true);
    // Lower the collar to sit just under the chin of the seated toy.
    if(wear==="none"){
      const detail=new Clay(paint.clay);
      const ribbon=["#ff467c","#16b2bd","#ffbb2c","#ffb43e","#08baa6","#7968f1"][t];
      if(t===1||t===5) {
        detail.ball(ribbon,[0,.37,.49],[.327,.086,.071]);
        detail.dot("#ffb022",[0,.319,.558],.102);
      } else if(t!==3) detail.bow(ribbon,0,.349,.541,.227);
      else detail.flower("#fffde2",.218,.34,.515,.112);
      detail.mesh(model.body);
    }
    key.intensity=t===2 ? 3.28 : 2.32;
    const extent=3.04;
    camera.zoom=2/extent;
    camera.position.y=1.4;
    pen.clearRect(0,0,strip.width,strip.height);
    camera.updateProjectionMatrix();
    const mouths=expressions(model,t,wear);
    poses.forEach((frame,row)=>{
      pose(model,t,frame,wear,mouths);
      gl.render(scene,camera);
      pen.drawImage(gl.domElement,0,row*renderSize);
    });
    // Fit the union, not each pose independently, to keep the feet planted.
    const rgba=pen.getImageData(0,0,strip.width,strip.height).data;
    let x0=renderSize,y0=renderSize,x1=0,y1=0;
    for(let i=0;i<rgba.length;i+=4){
      if(rgba[i+3]<48)continue;
      const x=(i/4)%renderSize, y=Math.floor(i/4/renderSize)%renderSize;
      x0=Math.min(x,x0); x1=Math.max(x,x1); y0=Math.min(y,y0); y1=Math.max(y,y1);
    }
    if(x0<1||y0<1||x1>=renderSize-1||y1>=renderSize-1||x0>=x1)throw Error("Clipped pose "+t+" "+wear);
    const w=x1+1-x0,h=y1+1-y0,scale=(size-6)/Math.max(w,h);
    poses.forEach((_,row)=>{
      const cx=(t+.5)*size, bottom=(row+.5)*size+h*scale/2;
      ctx.save();
      ctx.translate(cx,bottom-4);
      ctx.scale(1,.12);
      const contact=ctx.createRadialGradient(0,0,0,0,0,55);
      contact.addColorStop(0,"#270b24bb");
      contact.addColorStop(.54,"#3d162f87");
      contact.addColorStop(1,"#38132000");
      ctx.fillStyle=contact;
      ctx.fillRect(-55,-55,110,110);
      ctx.restore();
      ctx.drawImage(strip,x0,row*renderSize+y0,w,h,cx-w*scale/2,bottom-h*scale,w*scale,h*scale);
    });
    release(model.root);
  }
  return sheet.toDataURL("image/webp",.902);
}
