import type * as T from "three";
import type { AccessoryId, ExpressionId, RarePetId } from "../game/types";
import { Clay, Paint, part, sides, TAU } from "./clay";

const coats = ["#fff5ed","#ff9a48","#af6136","#83dd98","#ffdb40","#b29aff"];
const bellies = ["#ffdbdc","#fff2d4","#ffdda6","#f4ffc7","#ffef92","#fff7fa"];
const earLinings = ["#ff98ad","#ff927d","#733d30","","","#8864c8"];
const rareColors = { sakuraFold:"#ffc6db", starUnicorn:"#fbecff",honeyPudding:"#ffbb42",auroraFox:"#76d9fd" };
export const rareKinds = { sakuraFold:1, starUnicorn:0,honeyPudding:2,auroraFox:5 };
const ink="#401e31";
const milk="#fff7e7";

function costume(a:Clay, kind:AccessoryId, frog:boolean, rare?:RarePetId) {
  if(kind==="scarf") {
    a.ring("#f55279",[0,-.53,0],.44,.093,[1,.93,1]);
    a.box("#f55279",[.27,-.68,.416],[.18,.37,.073],.042,[0,0,.29]);
  }
  if(kind==="sunglasses") {
    const y=frog?.398:.014, x=frog?.37:.335, z=frog?.606:.66;
    for(const d of sides) {
      a.box("#211936",[d*x,y,z],[.51,.327,.118],.06,[0,d*(frog?.055:.27),0]);
      a.cord("#ac93c0",[[d*x,y+.083,z+.067],[d*(x-.083),y-.014,z+(frog?.067:.086)]],.017);
    }
    a.box("#2d2644",[0,y+.044,z+.04],[frog?.3:.24,.054,.058]);
  }
  if(kind==="crown"){
    a.cylinder("#ffad26",[0,.629,0],.31,.26,.17);
    for(let i=0;i<5;i++){
      const x=.26*Math.sin(i*TAU/5),z=.26*Math.cos(i*TAU/5);
      a.cylinder("#ffc437",[x,.77,z],.025,.135,.19);
      a.dot("#fff49d",[x,.875,z],.055);
    }
    a.dot("#f95585",[0,.651,.29],.061);
  }
  if(kind==="strawberry"){
    const y=frog?.753:.43;
    a.ball("#fd3d61",[.39,y,.42],[.21,.24,.164],[.03,.3,-.43],-.25);
    for(const d of sides) a.ball("#58b24b",[.42+d*.09,y+.198,.475],[.13,.063,.09],[0,0,-d*.29]);
    for(const d of [-1,0,1]) a.dot("#fff3a7",[.41+.088*d,y-.005-.088*(d===0?1:0),.57],.024);
  }
  if(kind==="bow") a.bow("#fc4e83",.42,frog?.68:.455,.39,.235);
  if(kind==="sakuraClip"||rare==="sakuraFold") a.flower("#ff699b",.38,frog?.729:.45,.39,.235);
  if(kind==="rainbowBow") a.bow("#63d3ee",0,-.579,.48,.21);
  if(kind==="moonHat"){
    a.ball("#7654ba",[0,.59,0],[.447,.336,.389],[0,0,-.23],.38);
    a.ball("#ffdf84",[.084,.73,.326],[.108,.109,.047]);
    a.dot(milk,[.181,.881,0],.112);
  }
  if(rare==="starUnicorn"){
    a.cylinder("#ffc96d",[0,.77,.14],.018,.156,.56);
    a.ball("#ffadd7",[.2,.573,.307],[.27,.12,.11],[0,0,-.51]);
  }
  if(rare==="honeyPudding") {
    a.ball("#a64a22",[0,.545,0],[.46,.158,.37]);
    a.dot("#e82b52",[0,.777,0],.159);
    a.cord("#34854c",[[0,.871,0],[.03,1.02,0],[.12,1.055,0]],.021);
  }
  if(rare==="auroraFox") a.heart("#f786eb",0,.31,.582,.144);
}

export function makePet(parent:T.Object3D,paint:Paint,t:number,wear:AccessoryId,expression:ExpressionId,rare?:RarePetId,articulate=false) {
  const fur=rare?rareColors[rare]:coats[t], cream=bellies[t];
  const bunny=t===0, cat=t===1, bear=t===2, frog=t===3, duck=t===4, fox=t===5;
  const root=part(parent);
  const body=part(root);
  const face=part(body,0,1.245,.048);
  const a=new Clay(paint.velvet);
  const shade=paint.shadow(root,0,.012,.045,1.93,1.28);

  // Plump pear body, hips, turned-out feet and a chest patch.
  a.ball(fur,[0,.555,-.06],[.546,.577,.478],[0,0,0],.14);
  a.ball(cream,[0,.49,.192],[.408,.417,.258]);
  for(const d of sides)a.ball(fur,[.357*d,.328,.02],[.27,.259,.31]);
  a.pile(195);
  // Tiny running stitches around the belly patch.
  for(let j=-5;j<=5;j++){
    const angle=j*.225;
    a.ball(duck?"#e0a643":"#df9d80",[.347*Math.sin(angle),.49-.355*Math.cos(angle),.333],
      [.025,.008,.009],[0,0,angle]);
  }
  const feet=sides.map(d=>{
    const foot=part(body);
    const boot=new Clay(paint.velvet);
    boot.ball(duck?"#ff8d29":fur,[.368*d,.188,.313],duck?[.236,.104,.312]:[.211,.196,.247],[-.35,d*.34,0]);
    if(!duck && !frog) {
      boot.ball(bear?"#f9ad80":"#ffb2b2",[d*.399,.19,.546],[.091,.07,.034],[-.48,d*.3,0]);
      for(const j of [-1,0,1]) boot.dot("#ffd0c9",[d*.404+.066*j,.287-.019*Math.abs(j),.508-.02*d*j],.026);
    }
    boot.mesh(foot);
    return foot;
  });
  if (wear==="none" && !rare) {
    if(bunny || cat || fox) {
      a.ring(bunny?"#fd7493":fox?"#6765bb":"#5dbfbe",[0,.82,0],.455,.074,[1,.95,1]);
      if(bunny) a.bow("#ff739c",0,.664,.478,.166);
      else a.dot("#f8b331",[0,.653,.46],.088);
    }
    if(bear) a.bow("#faab48",0,.657,.457,.165);
    if(duck) a.bow("#7ec4e0",0,.642,.455,.151);
  }
  a.mesh(body);
  const tail=part(body,0,.32,-.326);
  if(cat || fox){
    a.cord(fur,[[0,0,0],[.46,-.08,-.23],[.79,.035,-.31],[.91,.27,-.264],[.862,.44,-.173]],fox?.199:.119);
    a.ball(milk,[.855,.487,-.16],fox?[.177,.232,.18]:[.12,.125,.125],[.4,0,.29],fox?.4:0);
  } else a.ball(fur,[0,.04,-.146],[.207,.206,.223]);
  a.pile(320);
  a.mesh(tail);
  const arms=sides.map(d=>{
    const shoulder=part(body,d*.443,.745,.18);
    a.ball(fur,[0,-.124,.144],[.154,.238,.161],[-.48,0,0]);
    a.ball(cat||fox?milk:fur,[0,-.27,.227],[.164,.157,.163]);
    a.pile(245);
    a.mesh(shoulder);
    return shoulder;
  });

  // Head, inner ears, fluffy cheeks and tufts are solids, even in profile.
  // The studio poses the ear roots separately. Keep the room's single head
  // mesh when the parts never move independently.
  const ears:T.Group[]=[];
  function movable(x:number,y:number,build:(piece:Clay)=>void) {
    if(!articulate){build(a);return;}
    const joint=part(face,x,y,0);
    const piece=new Clay(paint.velvet);
    build(piece);
    piece.pile(610);
    piece.mesh(joint).position.set(-x,-y,0);
    ears.push(joint);
  }
  a.face(fur,t);
  if(bunny) {
    for(const d of sides){
      const angle=d>0?-.29:.17;
      movable(d*.27,.44,p=>{
        p.ball(fur,[d*.349,.757,-.049],[.21,d>0?.552:.612,.187],[.09,0,angle]);
        p.ball("#ffa6bb",[d*.361,.833,.065],[.126,d>0?.399:.457,.093],[.09,0,angle]);
      });
    }

  }
  if(cat || fox || bear){
    for(const d of sides){
      const angle=-d*(bear?.56:fox?.46:.515);
      const h=bear?.27:fox?.463:.377;
      const y=bear?.471:fox?.56:.485;
      const ear=rare==="sakuraFold"?.7:.98;
      movable(d*.409,.333,p=>{
        p.ball(fur,[d*.543,y,-.07],[bear?.291:.251,h*ear,.213],[0,0,angle],bear?0:.33);
        p.ball(earLinings[t],[d*.566,y+.036,.044],[.163,h*.69*ear,.119],[0,0,angle],bear?0:.32);
      });
      if(fox) {
        a.ball(milk,[d*.66,-.189,.109],[.231,.103,.156],[.02,0,d*.31],.04);
        a.ball(milk,[d*.661,-.236,.092],[.193,.116,.17],[0,0,d*.6]);
      }
      if(cat) for(let k=0;k<2;k++)
        a.ball("#cd5821",[d*.721,-.108-k*.109,.267],[.088,.028,.091],[0,-d*.17,d*.14]);
    }
    if(cat && !rare) for(const d of [-1,0,1])
      a.ball("#d85b1d",[d*.169,.433,Math.abs(d)?.445:.49],[.056,d?.125:.174,.045],[-.68,d*.18,-d*.16]);
    if(bear) {
      a.ball("#ffe2b4",[0,-.186,.548],[.255,.19,.129]);
      for(const d of sides) a.ball("#ffd69c",[d*.352,.204,.541],[.09,.037,.044],[-.36,d*.4,d*.22]);
    }
  }
  if(frog) {
    for(const d of sides) {
      a.ball(fur,[d*.371,.382,.162],[.331,.328,.31]);
      a.ball("#fffbeb",[d*.37,.415,.344],[.196,.196,.203]);
      a.dot("#359565",[d*.083,.061,.642],.024);
      movable(0,.66,p=>p.ball("#59b65a",[d*.095,.733,.028],[.078,.14,.05],[.09,0,-d*.93]));
    }
    a.cord("#448b42",[[0,.63,0],[0,.71,.015]],.022);
  }
  const mouth=articulate?new Clay(paint.velvet):a;
  if(duck) {
    movable(0,.59,p=>{
      for(const d of [-1,0,1]) p.ball("#ffbf23",[d*.103,.673,0],[.069,d?.128:.17,.09],[0,0,-d*.52]);
    });
    mouth.ball("#f66c20",[0,-.191,.645],[.207,.084,.139]);
    mouth.ball("#ff9528",[0,-.13,.671],[.253,.078,.191]);
  }
  a.pile(610);
  if(bunny && wear==="none") a.flower("#fff9e6",.435,.461,.39,.196);
  for(const d of sides){
    const cheekY=frog?.053:-.173;
    const x=frog?.505:.51;
    a.ball(bear?"#fb9083":"#ff94aa",[d*x,cheekY,.482],[.126,.066,.036],[.21,d*.65,.05*d]);
    a.ball("#ffdfd3",[d*(x-.023),cheekY+.016,.531],[.029,.012,.017],[0,d*.64,.08]);
  }
  if(!frog && !duck){
    const z=bear?.68:.654;
    a.ball(bunny?"#ba5261":bear?"#452330":"#74323f",[0,-.114,z],[bear?.099:.071,bear?.061:.045,.041],[0,0,0],-.26);
    mouth.cord(ink,[[0,-.136,z],[0,-.179,z]],.014);
    for(const d of sides) mouth.cord(ink,[[0,-.171,z],[d*.037,-.213,z-.003],[d*.092,-.217,z-.007],[d*.136,-.18,z-.017]],.016);
  }
  if(frog) mouth.cord("#356444",[[-.20,-.09,.637],[-.091,-.148,.643],[0,-.153,.647],[.091,-.148,.643],[.20,-.09,.637]],.022);
  const smile=articulate?mouth.mesh(face):undefined;
  costume(a,wear,frog,rare);
  a.mesh(face);

  const eyes=sides.map(d=>{
    const pivot=part(face,d*(frog?.37:.333),frog?.413:.003,frog?.542:.592);
    pivot.rotation.y=d*(frog?.02:.306);
    if(frog) pivot.rotation.x=-.15;
    const shine=new Clay(paint.lit);
    const open=part(pivot);
    if(expression==="love"){
      a.heart("#e72866",0,0,0,.133);
      a.mesh(open);
    } else {
      const glass=new Clay(paint.glass);
      glass.ball("#271624",[0,0,0],[.116,.135,.072]);
      glass.mesh(open);
      shine.ball("#875040",[.012,-.068,.052],[.065,.031,.008],[-.41,0,0]);
      shine.dot("#ffffff",[-.036,.048,.063],.036);
      shine.dot("#fffced",[.041,-.044,.061],.014);
      if(expression==="sparkle"){
        shine.ball("#fff5b2",[.018,-.024,.07],[.054,.011,.009]);
        shine.ball("#fff5b2",[.018,-.024,.07],[.011,.063,.009]);
      }
      shine.mesh(open);
    }
    const closed=part(pivot);
    a.cord(ink,[[-.094,0,.025],[-.04,.044,.032],[.024,.049,.032],[.093,0,.025]],.021);
    a.mesh(closed);
    return {open,closed};
  });
  const ring = new Clay(paint.lit);
  ring.ring("#fff9bb",[0,.018,0],.739,.021,[1,.8,1]);
  const highlight=ring.mesh(root);
  return { root,body,face,eyes,ears,smile,arms,feet,tail,shade,highlight,expression };
}

export type Puppet = ReturnType<typeof makePet>;
