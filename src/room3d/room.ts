import type * as T from "three";
import type { DayPeriod, FurnitureId, RoomThemeId } from "../game/types";
import { Clay, Paint, part, sides, TAU } from "./clay";

const palettes = {
  strawberry:["#ffcad2","#ffdfdf","#f49aa6","#ea6888","#fbc0be","#ffc5d5","#fff1d1","#ffdaaa"],
  cream:["#ffdda9","#fff3d5","#edb47c","#d68048","#ffe6b4","#b8deeb","#fff4cd","#edc297"],
  mint:["#a0e1cf","#c2f6d8","#70c4ae","#29988d","#abdbd2","#ffc1aa","#fff4bd","#f0c59e"],
  starry:["#59578d","#6564a1","#8c7bc4","#745ec2","#9285da","#b8adfd","#ffd776","#b2a3cc"],
};
const white="#fff3d7", caramel="#bd7043", wood="#db9161", moss="#4aa574";
const sky={dawn:"#ffbbad",day:"#86d2ff",dusk:"#ff926a",night:"#393167"};

function plant(a: Clay,x:number,z:number,k=1) {
  a.cylinder("#faf0d6",[x,.38*k,z],.46*k,.32*k,.7*k);
  a.ring("#f4b478",[x,.68*k,z],.438*k,.048*k);
  a.cylinder("#835742",[x,.708*k,z],.39*k,.39*k,.035);
  for(let i=0;i<7;i++) {
    const t=TAU*i/7;
    a.ball([moss,"#72c978","#98d37d"][i%3],[x+Math.sin(t)*.286*k,(1.1+.14*(i%3))*k,z+Math.cos(t)*.28*k],[.21*k,.53*k,.093*k],[.45,t,-Math.sin(t)*.22],.32);
  }
}
function sofa(a:Clay,x:number,z:number,col:string,cushion:string,accent:string,k=1){
  for(const d of sides) {
    a.cylinder(caramel,[x+1.5*k*d,.186*k,z+.54*k],.123*k,.088*k,.36*k);
    a.cylinder(caramel,[x+1.5*k*d,.186*k,z-.54*k],.123*k,.088*k,.36*k);
  }
  a.box(col,[x,.502*k,z],[3.87*k,.577*k,1.73*k],.246*k);
  a.box(col,[x,1.24*k,z-.741*k],[3.83*k,1.669*k,.61*k],.29*k,[-.14,0,0]);
  for (const d of sides) {
    a.box(cushion,[x+d*.735*k,1.386*k,z-.467*k],[1.48*k,1.244*k,.534*k],.262*k,[-.174,0,0]);
    a.dot(col,[x+d*.735*k,1.43*k,z-.211*k],.075*k);
    a.box(cushion,[x+d*.736*k,.809*k,z+.20*k],[1.472*k,.36*k,1.367*k],.156*k);
    a.box(col,[x+d*1.698*k,.952*k,z+.026*k],[.55*k,.973*k,1.8*k],.261*k);
  }
  a.box(white,[x-.996*k,1.342*k,z+.146*k],[.814*k,.811*k,.339*k],.16*k,[-.26,.34,.18]);
  a.heart(accent,x-.935*k,1.379*k,z+.347*k,.235*k,-.24);
  a.ball(accent,[x+1.12*k,1.24*k,z+.122*k],[.373*k,.367*k,.183*k],[-.28,-.4,0]);
  a.dot("#ffb476",[x+1.073*k,1.27*k,z+.291*k],.076*k);
}
function nest(a:Clay,x:number,z:number,c:string,trim:string,k=1) {
  a.ball(c,[x,.392*k,z],[1.43*k,.365*k,1.046*k]);
  a.ring(c,[x,.565*k,z],1.13*k,.23*k,[1,.752,1]);
  a.ball(trim,[x,.53*k,z],[1.107*k,.161*k,.804*k]);
  a.ball(c,[x,.763*k,z-.588*k],[1.168*k,.635*k,.416*k]);
  for(const d of sides) a.dot(c,[x+d*.82*k,1.207*k,z-.574*k],.285*k);
  a.bow("#f45f7f",x,.503*k,z+.997*k,k*.223);
}

export function makeRoom(parent:T.Object3D,paint:Paint,theme:RoomThemeId,period:DayPeriod) {
  const room=part(parent);
  const [wall,stripe,trim,accent,sofaColor,panel,ribbon,floor]=palettes[theme];
  const a=new Clay(paint.clay);
  const glow=new Clay(paint.lit);
  const night=period==="night";
  // Hardwood boards, skirting and painted beadboard around the three walls.
  a.box(caramel,[0,-.169,1.41],[14,.23,13.8],0);
  for(let j=0;j<16;j++) for(let i=-2;i<=2;i++){
    a.box((j+i)%3===0?floor:theme==="starry"?"#ab99c9":"#efbc93",
      [i*3.55+((j%3)-1)*1.1,-.087,j*.812-4.275],[3.55,.17,.81],.022);
  }
  a.box(wall,[0,3.56,-4.866],[13.2,7.6,.32],0);
  for(let i=-10;i<=10;i++){
    a.box(stripe,[i*.65,4.11,-4.697],[.292,5.9,.023],0);
    a.box(trim,[i*.65,.68,-4.645],[.647,1.34,.177],.033);
    if(i%2===1 || i%2===-1) for(const y of [2.3,3.64,4.98,6.32]) {
      if(theme==="starry") glow.dot("#ffe197",[i*.65,y,-4.650],.053);
      else a.heart(panel,i*.65,y,-4.67,.083);
    }
  }
  for(const y of [.12,1.425]) a.box(white,[0,y,-4.521],[13.02,.178,.225],.049);
  for(const d of sides){
    a.box(stripe,[d*6.48,3.77,1.81],[.25,8,13.5],0);
    a.box(trim,[d*6.32,.67,1.81],[.168,1.36,13.5],.05);
    for(const y of [.12,1.425]) a.box(white,[d*6.21,y,1.81],[.212,.17,13.5],.04);
    for(let i=0;i<11;i++) a.box(wall,[d*6.34,4.55,-4.21+i*.894],[.046,6.1,.38],0);
  }

  // Deep inset window: distant sky, separate panes, sill and tied drapes.
  const wx=2.31;
  a.box(wood,[wx,3.18,-4.584],[3.883,3.318,.241],.12);
  glow.box(sky[period],[wx,3.2,-4.44],[3.61,3.01,.066],0);
  if(night){
    glow.dot("#ffe592",[wx+.75,3.92,-4.401],.331);
    glow.dot(sky.night,[wx+.887,4.024,-4.342],.316);
    for (let i=0;i<25;i++)
      glow.dot(i%2?"#fffbd2":"#c7dbff",[wx+Math.sin(i*32.12)*1.51,2.52+(i*47%107)*.018,-4.366],.014+(i%4)*.008);
  } else {
    glow.dot("#fff2a5",[wx+.892,3.91,-4.401],.363);
    for(const j of [-1,1]) for(const i of [-1,0,1]) glow.ball(white,[wx+j*.775+i*.262,3.797-j*.346,-4.36],[.287,i?.13:.253,.06]);
  }
  for(let i=0;i<6;i++){
    const x=wx-1.437+i*.566;
    a.box(night?"#4a5987":"#86c596",[x,1.978,-4.36],[.523,.407+(i%2)*.333,.105],.042);
    glow.box("#ffdb87",[x,2.044,-4.288],[.104,.164,.043],.014);
  }
  for(const d of [-1,0,1]){
    a.box(white,[wx+d*1.83,3.18,-4.237],[d?.153:.104,3.12,.187]);
    a.box(white,[wx,3.18+d*1.536,-4.243],[3.761,d?.152:.091,.163]);
  }
  a.box(wood,[wx,1.557,-4.134],[4.453,.234,.834],.084);
  a.box(caramel,[wx,4.966,-4.06],[4.77,.092,.093]);
  for(const d of sides){
    a.dot("#f5b34f",[wx+d*2.38,4.966,-4.06],.131);
    for(const j of [-1,0,1]) {
      const x=wx+d*(1.704+j*.249);
      a.ball(j===0?trim:panel,[x,3.826,-4.027],[.217,1.221,.175],[0,0,d*.235],-.277);
      a.ball(j===0?trim:panel,[x+d*.099,2.351,-4.024],[.233,.742,.193],[0,0,-d*.167],.229);
    }
    a.ring(ribbon,[wx+d*1.855,2.911,-4.032],.423,.057,[1,.551,1]);
    a.bow(ribbon,wx+d*1.834,2.915,-3.8,.155);
  }
  // Wall-mounted miniature prints and shelf.
  for(const d of sides){
    const x=-2.868+d*.826;
    a.box(wood,[x,3.579,-4.51],[1.465,1.4,.17],.07);
    a.box(white,[x,3.579,-4.397],[1.312,1.263,.098],.042);
    a.box(d===-1?trim:panel,[x,3.579,-4.331],[1.137,1.09,.047],.02);
    if(d===-1) a.flower("#fff2dc",x,3.58,-4.23,.402);
    else {
      a.ball(white,[x,3.415,-4.237],[.285,.212,.11]);
      for(const j of [-1,0,1]) a.ball(white,[x+j*.274,3.819-Math.abs(j)*.097,-4.237],[.102,.135,.083],[0,0,-j*.308]);
    }
  }
  a.box(wood,[-2.726,2.528,-4.181],[3.84,.15,.815],.07);
  for(let i=0;i<5;i++) a.box([accent,white,moss,"#ffba43",panel][i],[-2.68+i*.19,2.784,-4.191],[.174,.333+(i%3)*.133,.315],.021,[0,0,i===4?-.34:0]);
  // Garland, pendant and buttery pools of warm light.
  const wire=(x:number)=>4.98-.538*Math.cos((x+2.413)*1.047);
  const knots=Array.from({length:28},(_,i)=>-6.4+i*.45);
  a.cord(caramel,knots.map(x=>[x,wire(x),-3.643]),.017);
  for(const x of knots.filter((_,i)=>i%2)) {
    a.cylinder(caramel,[x,wire(x)-.044,-3.644],.047,.048,.12);
    glow.dot("#fff1ac",[x,wire(x)-.155,-3.643],.099);
  }
  a.cylinder(caramel,[-.257,5.04,-3.498],.027,.027,3.5);
  a.cylinder(accent,[-.257,3.364,-3.498],.202,.535,.522);
  a.ring(ribbon,[-.257,3.108,-3.498],.526,.043);
  glow.dot("#fff6b0",[-.257,3.088,-3.498],.235);

  sofa(a,-2.512,-2.998,sofaColor,ribbon,accent);
  nest(a,3.065,-2.872,panel,white);
  plant(a,-5.23,-2.278,1.12);
  plant(a,5.064,-3.72,.796);
  // Scalloped woven rug and chain stitch.
  a.cylinder(trim,[0,.039,1.04],4.55,4.55,.078,[0,0,0],.7);
  for(let i=0;i<38;i++){
    const t=i*TAU/38;
    a.ball(trim,[4.423*Math.sin(t),.061,1.04+3.06*Math.cos(t)],[.4,.074,.35]);
  }
  a.ring(white,[0,.097,1.04],4.29,.058,[1,.695,1]);
  a.ring(accent,[0,.097,1.04],4.146,.074,[1,.692,1]);
  for(let i=0;i<80;i++){
    const t=i*TAU/80;
    a.ball(white,[3.976*Math.sin(t),.111,1.04+2.745*Math.cos(t)],[.083,.015,.023],[0,t,0]);
  }
  // Embroidered daisies between the two rows, with each petal lying on the nap.
  for(const [x,z,r] of [[-3.43,.88,.23],[3.37,1.1,.199],[-1.52,.72,.175],[1.53,.72,.175],[-1.24,3.15,.143],[1.24,3.15,.143]]){
    for(let i=0;i<5;i++) {
      const t=i*TAU/5;
      a.ball(white,[x+r*.69*Math.sin(t),.096,z+r*.69*Math.cos(t)],[.4*r,.015,.63*r],[0,t,0]);
    }
    a.ball("#ffb544",[x,.113,z],[r*.44,.021,r*.44]);
  }
  a.cylinder(ribbon,[-3.76,2.763,-4.16],.217,.167,.336);
  for(let i=-1;i<=1;i++) {
    a.cord(moss,[[-3.76,2.9,-4.16],[-3.76+.18*i,3.208-.108*Math.abs(i),-4.154]],.018);
    a.flower(i?accent:"#ffb845",-3.76+.18*i,3.208-.108*Math.abs(i),-4.104,.134);
  }
  a.mesh(room);glow.mesh(room);
  paint.shadow(room,-2.52,.014,-2.82,6.4,3.41);
  paint.shadow(room,3,.013,-2.78,4.26,3.32);
  paint.shadow(room,-5.19,.012,-2.28,1.98,1.37);
  return room;
}

export function makeFurniture(parent:T.Object3D,paint:Paint,id:FurnitureId) {
  const g=part(parent);
  const a=new Clay(paint.clay);
  const pink="#fc8ba4";
  switch(id) {
    case "strawberryRug":
      for(const d of [-1,0,1]) a.ball(white,[d*.423,.023,0],[.45,.037,d?.346:.48]);
      a.ring(pink,[0,.063,0],.466,.021,[1.24,.719,1]);
      break;
    case "creamBed":nest(a,0,0,pink,white,.55); break;
    case "matchaPlant":plant(a,0,0,.68);break;
    case "starCurtain":sofa(a,0,0,"#ffbd7f",white,pink,.485);break;
    case "cloudLamp":
      a.cylinder(wood,[0,.065,0],.312,.38,.129);
      a.cylinder(caramel,[0,.802,0],.056,.056,1.514);
      a.cylinder("#ffd38b",[0,1.482,0],.249,.485,.582);
      a.ring(white,[0,1.202,0],.468,.038);a.bow(pink,0,1.199,.477,.147);break;
    case "dessertTable":
      for(const d of sides) a.box(wood,[.384*d,.224,0],[.114,.463,.514],.045);
      a.cylinder(white,[0,.516,0],.694,.687,.143);
      for(let i=0;i<3;i++) {
        a.ball([pink,moss,"#9f73db"][i],[.092*i,.644+i*.168,0],[.225,.133,.225]);
        a.ring(white,[.092*i,.644+i*.168,0],.213,.022);
      }break;
    case "pawCushion":
      a.box(wood,[0,.071,0],[1.15,.141,.75],.064);
      for(const d of sides) {
        const h=d===1?1.462:.733;
        a.cylinder("#eab67e",[.313*d,h/2,0],.139,.139,h);
        a.cylinder(white,[.313*d,h,0],.427,.429,.136);
        a.ring(pink,[.313*d,h+.076,0],.39,.063);
      }
      a.cylinder(caramel,[-.025,1.24,.131],.014,.014,.381);
      a.dot(pink,[-.025,1.028,.131],.114); break;
    case "honeyShelf":
      for(const d of sides) for(const s of sides) {
        a.cylinder(caramel,[d*.521,.524,s*.28],.048,.048,.841);
        a.dot("#846254",[d*.521,.096,s*.28],.092);
      }
      for(const h of [.268,.827]) {
        a.box(wood,[0,h,0],[1.291,.111,.766],.053);
        for (const d of [-1,0,1]) {
          a.ball(d?"#ffac3e":pink,[d*.381,h+.214,0],[.181,.211,.181]);
          a.cylinder(white,[d*.381,h+.389,0],.149,.149,.091);
        }
      }break;
  }
  a.mesh(g);
  paint.shadow(g,0,.002,0,2.05,1.06);
  return g;
}
