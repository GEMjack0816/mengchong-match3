import * as T from "three";

// Fixed in part-local space, so the nap doesn't swim when a pet turns.
// Mipmaps let the coarse and fine fibres fade at different distances.
export function plushTexture(material:T.MeshStandardMaterial) {
  const canvas=document.createElement("canvas");
  const n=canvas.width=canvas.height=256;
  const ctx=canvas.getContext("2d")!;
  const random=seeded(417);
  ctx.fillStyle="#808080";
  ctx.fillRect(0,0,n,n);
  ctx.lineCap="round";
  for(let i=0;i<24400;i++) {
    const x=random()*n,y=random()*n;
    const a=Math.sin(x*Math.PI/32)*.42+Math.cos(y*Math.PI/16)*.35+(random()-.5)*2.6;
    const length=1+random()*4;
    ctx.lineWidth=.6+random()*1.1;
    ctx.strokeStyle=random()>.5?"#ffffff86":"#00000091";
    // Duplicate only strokes which can cross a texture boundary.
    for(const u of [x,x<n/2?x+n:x-n]) for(const v of [y,y<n/2?y+n:y-n]){
      if(u< -7||u>n+7||v< -7||v>n+7) continue;
      ctx.beginPath();
      ctx.moveTo(u,v);
      ctx.lineTo(u+Math.sin(a)*length,v+Math.cos(a)*length);
      ctx.stroke();
    }
  }
  const map=new T.CanvasTexture(canvas);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  material.onBeforeCompile=shader=>{
    shader.uniforms.nap={value:map};
    const varying="varying vec3 napPosition; varying vec3 napAxis;\n";
    shader.vertexShader=varying+shader.vertexShader.replace("#include <begin_vertex>",`
      #include <begin_vertex>
      napPosition=position;
      napAxis=normal;
    `);
    shader.fragmentShader=varying+"uniform sampler2D nap;\n"+shader.fragmentShader.replace("#include <opaque_fragment>",`
      vec3 w=pow(abs(napAxis), vec3(4.0));
      w/=max(dot(w,vec3(1.)),.0001);
      vec3 uvw=napPosition*1.04;
      float tuft=dot(w, vec3(texture2D(nap,uvw.zy).r, texture2D(nap,uvw.xz).r, texture2D(nap,uvw.xy).r))-.5;
      float clump=texture2D(nap,(uvw.xy+uvw.z*vec2(.37,.68))*.32).r-.5;
      float fuzz=pow(1.0-clamp(dot(normalize(vViewPosition),normal),0.0,1.0),1.62);
      outgoingLight *= .97 + .56*tuft + .21*clump;
      outgoingLight += (diffuseColor.rgb*.26+vec3(.20,.159,.135))*fuzz*(1.+tuft);
      #include <opaque_fragment>
    `);
  };
  return map;
}

function seeded(seed:number) {
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}

// Scatter short, tapered fibres by surface area. Append to the same batch as
// the plush surface, inheriting its normals, coat markings and moving joints.
export function flock(pos:number[],norm:number[],rgb:number[],indices:number[],from:number,density:number) {
  const end=indices.length;
  const rand=seeded(67+from);
  const a=new T.Vector3(),b=a.clone(),c=a.clone(),n=a.clone(),p=a.clone(),t=a.clone(),u=a.clone();
  for(let i=from;i<end;i+=3) {
    const ia=3*indices[i],ib=3*indices[i+1],ic=3*indices[i+2];
    a.fromArray(pos,ia);
    b.fromArray(pos,ib).sub(a);
    c.fromArray(pos,ic).sub(a);
    const count=Math.floor(n.crossVectors(b,c).length()*.5*density+rand());
    for(let k=0;k<count;k++) {
      let x=rand(),y=rand();
      if(x+y>1){x=1-x;y=1-y;}
      p.copy(a).addScaledVector(b,x).addScaledVector(c,y);
      n.fromArray(norm,ia).multiplyScalar(1-x-y)
        .addScaledVector(t.fromArray(norm,ib),x).addScaledVector(t.fromArray(norm,ic),y).normalize();
      // Leave space for embroidered mouths, eyes and nose.
      if(p.z>.46 && p.y<.22 && Math.abs(p.x)<.59)continue;
      t.set(rand()-.5,rand()-.5,rand()-.5).cross(n).normalize();
      u.crossVectors(n,t);
      const length=.012+rand()*.022, width=.004+rand()*.009;
      const start=pos.length/3;
      for(let j=-1;j<=1;j++) {
        const tip=j===0;
        const h=tip?length:-.002, drift=tip?.015:0;
        pos.push(p.x+n.x*h+t.x*width*j+u.x*drift,p.y+n.y*h+t.y*width*j+u.y*drift-(tip?.008:0),
          p.z+n.z*h+t.z*width*j+u.z*drift);
        norm.push(n.x,n.y,n.z);
        const tint=tip?1.17:.94;
        for(let d=0;d<3;d++)rgb.push(tint*(rgb[ia+d]*(1-x-y)+rgb[ib+d]*x+rgb[ic+d]*y));
      }
      indices.push(start,start+1,start+2,start+2,start+1,start);
    }
  }
}
