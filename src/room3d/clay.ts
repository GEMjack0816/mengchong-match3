import { flock, plushTexture } from "./plush";
import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

export type Vec = [number, number, number];
export const sides = [-1, 1] as const;
export const TAU = Math.PI * 2;
export function part(parent: T.Object3D, x=0, y=0, z=0) {
  const group = new T.Group();
  group.position.set(x,y,z);
  parent.add(group);
  return group;
}

// Build each moving part in local space. Bake primitive transforms and colours
// into a single indexed mesh, so even tiny details don't cost a draw per frame.
export class Clay {
  private positions: number[] = [];
  private normals: number[] = [];
  private colors: number[] = [];
  private indices: number[] = [];

  // Smooth colour changes on the head follow the ellipsoid, including in profile.
  face(fur:string,kind:number) {
    const geo=new T.SphereGeometry(1,84,60);
    const pos=geo.getAttribute("position");
    const offset=this.colors.length;
    const cream=new T.Color(kind===3?"#daffac":"#fff7e7");
    const tint=new T.Color(fur);
    for(let i=0;i<pos.count;i++){
      const y=pos.getY(i);
      pos.setX(i,pos.getX(i)*(1-y*.09));
      pos.setZ(i,pos.getZ(i)*(1-y*.09));
    }
    geo.computeVertexNormals();
    this.add(geo,fur,[0,0,0],[.816,.666,.654],[0,0,0]);
    if(kind!==1 && kind!==3 && kind!==5)return;
    const shade=new T.Color();
    for(let i=0;i<pos.count;i++){
      const x=Math.abs(pos.getX(i)),y=pos.getY(i),z=pos.getZ(i);
      const line=kind===3?-.208+.06*Math.cos(x*3):kind===5?-.203+.49*x*x:
        -.312+.3*Math.exp(-x*x*14);
      const delta=Math.min(line-y, z-.14);
      shade.copy(tint).lerp(cream,T.MathUtils.smoothstep(delta,-.051,.051));
      shade.toArray(this.colors,offset+i*3);
    }
  }

  // Only apply fibres to the coat, before adding embroidered details.
  pile(density:number) {
    flock(this.positions,this.normals,this.colors,this.indices,0,density);
  }

  private mat: T.Material;
  constructor(mat: T.Material) { this.mat = mat; }

  private add(g: T.BufferGeometry, color: string, center: Vec, scale: Vec, angles: Vec) {
    const m = new T.Matrix4().compose(new T.Vector3(...center),
      new T.Quaternion().setFromEuler(new T.Euler(...angles)), new T.Vector3(...scale));
    g.applyMatrix4(m);
    const p = g.getAttribute("position"), n = g.getAttribute("normal");
    const rgb = new T.Color(color);
    const start = this.positions.length / 3;
    for(let i=0;i<p.count;i++){
      this.positions.push(p.getX(i),p.getY(i),p.getZ(i));
      this.normals.push(n.getX(i),n.getY(i),n.getZ(i));
      this.colors.push(rgb.r,rgb.g,rgb.b);
    }
    if (g.index) for(const i of g.index.array) this.indices.push(i+start);
    else for(let i=0;i<p.count;i++) this.indices.push(i+start);
    g.dispose();
  }

  ball(c:string, pos:Vec, radii:Vec, rot:Vec=[0,0,0], taper=0) {
    const n = Math.max(...radii) > .42 ? 30 : Math.max(...radii) > .14 ? 18 : 12;
    const g = new T.SphereGeometry(1,n,Math.ceil(n*.7));
    if(taper) {
      const p = g.getAttribute("position");
      for(let i=0;i<p.count;i++){
        const k = 1-taper*p.getY(i);
        p.setX(i, p.getX(i)*k);
        p.setZ(i, p.getZ(i)*k);
      }
      g.computeVertexNormals();
    }
    this.add(g,c,pos,radii,rot);
  }
  dot(c:string, pos:Vec, r:number) { this.ball(c,pos,[r,r,r]); }
  box(c:string, pos:Vec, size:Vec, r=.04, rot:Vec=[0,0,0]) {
    const geometry = r ? new RoundedBoxGeometry(...size, r>.12 ? 3:1, r) : new T.BoxGeometry(...size);
    this.add(geometry,c,pos,[1,1,1],rot);
  }
  cylinder(c:string, pos:Vec, top:number, bottom:number, height:number, rot:Vec=[0,0,0], depth=1) {
    this.add(new T.CylinderGeometry(top,bottom,height,48),c,pos,[1,1,depth],rot);
  }
  ring(c:string,pos:Vec,r:number,thick:number,stretch:Vec=[1,1,1],rot:Vec=[Math.PI/2,0,0]) {
    this.add(new T.TorusGeometry(r,thick,10,64),c,pos,stretch,rot);
  }
  cord(c:string, points:Vec[], r:number, caps=true) {
    const curve = new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    this.add(new T.TubeGeometry(curve,Math.max(12,points.length*3),r,8,false),c,[0,0,0],[1,1,1],[0,0,0]);
    if(caps) { this.dot(c, points[0], r); this.dot(c, points[points.length-1], r); }
  }
  heart(c:string,x:number,y:number,z:number,r:number,tilt=0) {
    for (const d of sides) this.ball(c,[x+d*r*.35,y,z],[r*.55,r*.88,r*.29],[tilt,0,-d*.63],-.16);
  }
  flower(c:string,x:number,y:number,z:number,r:number) {
    for(let i=0;i<5;i++) {
      const a=i*TAU/5;
      this.ball(c,[x+Math.sin(a)*r*.6,y+Math.cos(a)*r*.6,z],[.4*r,.52*r,.26*r],[0,0,-a]);
    }
    this.ball("#ffb228",[x,y,z+r*.16],[r*.36,r*.36,r*.31]);
  }
  bow(c:string,x:number,y:number,z:number,r:number) {
    for(const d of sides) this.ball(c,[x+d*r*.62,y,z],[r*.57,r*.7,r*.27],[0,0,d*1.2],-.26);
    this.ball("#ffb554",[x,y,z+r*.14],[r*.41,r*.38,r*.35]);
  }
  mesh(parent:T.Object3D) {
    const g = new T.BufferGeometry();
    for(const [key,data] of [["position",this.positions],["normal",this.normals],["color",this.colors]] as const)
      g.setAttribute(key,new T.Float32BufferAttribute(data,3));
    g.setIndex(this.indices);
    const mesh=new T.Mesh(g,this.mat);
    mesh.castShadow=mesh.receiveShadow=!(this.mat instanceof T.MeshBasicMaterial);
    parent.add(mesh);
    this.positions=[];this.normals=[];this.colors=[];this.indices=[];
    return mesh;
  }
}

export function release(group:T.Object3D) {
  group.traverse(child=>{ if(child instanceof T.Mesh) child.geometry.dispose(); });
  group.removeFromParent();
}

export class Paint {
  clay = new T.MeshStandardMaterial({vertexColors:true,roughness:.83});
  velvet = new T.MeshStandardMaterial({vertexColors:true,roughness:.97});
  glass = new T.MeshPhongMaterial({vertexColors:true,shininess:64,specular:0x746275});
  lit = new T.MeshBasicMaterial({vertexColors:true});
  private nap = plushTexture(this.velvet);
  private contact = new T.MeshBasicMaterial({transparent:true,depthWrite:false,color:0x69364f});
  constructor() {
    const c=document.createElement("canvas");
    c.width=c.height=96;
    const ctx=c.getContext("2d")!;
    const g=ctx.createRadialGradient(48,48,0,48,48,48);
    g.addColorStop(0,"#ffffffb0");g.addColorStop(.47,"#ffffff65");g.addColorStop(1,"#ffffff00");
    ctx.fillStyle=g;ctx.fillRect(0,0,96,96);
    this.contact.map=new T.CanvasTexture(c);
  }
  shadow(parent:T.Object3D,x:number,y:number,z:number,w:number,d:number) {
    const shade=new T.Mesh(new T.PlaneGeometry(w,d),this.contact);
    shade.position.set(x,y,z);
    shade.rotation.x=-Math.PI/2;
    parent.add(shade);
    return shade;
  }
  dispose() {
    this.nap.dispose();
    this.contact.map?.dispose();
    this.contact.dispose(); this.clay.dispose(); this.velvet.dispose(); this.glass.dispose(); this.lit.dispose();
  }
}
