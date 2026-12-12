import { Document, NodeIO } from '@gltf-transform/core';
import { Vector3, Matrix4, Ray, DoubleSide, Color } from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalGeometry, v, rot, tau, clamp } from './sculpt.mjs';
export const base = fileURLToPath(new URL('../',import.meta.url));
export const io = new NodeIO();
export async function save(path,bytes){
  await mkdir(dirname(base+path),{recursive:true});await writeFile(base+path,bytes);
}
export const json = (path,data)=>save(path,JSON.stringify(data,null,2)+'\n');

// Deterministic cosine-weighted rays. Bake only short-range occlusion; daylight is live.
function bake(parts,radius){
  const p=[],i=[];
  for(const part of parts){const offset=p.length/3;for(const a of part.I)i.push(offset+a);for(const a of part.P)p.push(a);}
  const tree=new MeshBVH(normalGeometry(p,i)), ray=new Ray(),Z=new Vector3(0,0,1),Y=new Vector3(0,1,0);
  const N=new Vector3(),T=new Vector3(),B=new Vector3();
  const samples=Array.from({length:32},(_,k)=>{
    const s=(k+.5)/32,a=k*tau*.61803398875;
    return [Math.sqrt(s)*Math.cos(a),Math.sqrt(s)*Math.sin(a),Math.sqrt(1-s)];
  });
  for(const part of parts){
    const {P,I,C,Ns}=part, oc=new Float32Array(P.length/3);
    if(part.material.glow>.2) continue;
    for(let j=0;j<oc.length;j++){
      N.fromArray(Ns,j*3); T.crossVectors(Math.abs(N.y)<.85?Y:Z,N).normalize();B.crossVectors(N,T);
      ray.origin.fromArray(P,j*3).addScaledVector(N,.0015*radius);
      for(const [a,b,c] of samples){
        ray.direction.copy(N).multiplyScalar(c).addScaledVector(T,a).addScaledVector(B,b);
        const hit=tree.raycastFirst(ray,DoubleSide,.0005*radius,radius);
        if(hit) oc[j]+=(1-hit.distance/radius)**1.6/samples.length;
      }
    }
    const sm=oc.slice(),d=oc.map(()=>1);
    for(let l=0;l<I.length;l+=3)for(let k=0;k<3;k++){
      const a=I[l+k],b=I[l+(k+1)%3];sm[a]+=oc[b]*.18;d[a]+=.18;
    }
    for(let l=0;l<C.length;l++)C[l]*=1-.72*sm[Math.floor(l/3)]/d[Math.floor(l/3)];
  }
}

export class Writer {
  materials=new Map(); joints=new Map();
  constructor(id){
    this.id=id;this.doc=new Document();this.buf=this.doc.createBuffer();
    this.scene=this.doc.createScene(id);this.doc.getRoot().setDefaultScene(this.scene);
    this.scene.setExtras({unit:'trial stud',up:'+Y',front:'+Z'});
  }
  attr(type,data,T=Float32Array){
    return this.doc.createAccessor().setType(type).setArray(new T(data)).setBuffer(this.buf);
  }
  material(m){
    const key=m.name+'_'+m.hex;
    if(!this.materials.has(key)){
      const rgb=new Color(m.hex).toArray();
      const out=this.doc.createMaterial(m.name).setBaseColorFactor([...rgb,m.alpha??1])
        .setRoughnessFactor(m.rough).setMetallicFactor(m.metal).setEmissiveFactor(rgb.map(x=>x*m.glow));
      if(m.alpha!=null)out.setAlphaMode('BLEND');
      if(m.twoSided)out.setDoubleSided(true);
      this.materials.set(key,out);
    }
    return this.materials.get(key);
  }
  skin(bones){
    const skin=this.doc.createSkin(this.id+'_rig'),inv=[];
    for(const [index,{name,parent,center}] of bones.entries()){
      const node=this.doc.createNode(name), P=this.joints.get(parent);
      node.setTranslation(v(center).sub(v(P?.center??[0,0,0])).toArray());
      if(!parent)skin.setSkeleton(node);else if(!P)throw Error('Missing joint parent '+parent);
      (P?.node??this.scene).addChild(node);
      this.joints.set(name,{node,index,center});skin.addJoint(node);
      inv.push(...new Matrix4().makeTranslation(...center).invert().toArray());
    }
    return skin.setInverseBindMatrices(this.attr('MAT4',inv));
  }
  mesh(model,{ao=0,vertex=false}={}){
    const parts=model.parts;
    for(const part of parts)part.Ns=normalGeometry(part.P,part.I).attributes.normal.array;
    if(ao)bake(parts,ao);
    const groups=new Map();
    for(const {P,I,Ns,C,W,material} of parts){
      const useVC=vertex&&!material.glow&&!material.alpha;
      const m=useVC?{name:'Painted',hex:'#ffffff',rough:.94,metal:0,glow:0}:material;
      let seq=0;
      const key=()=>m.name+'_'+m.hex+'_'+seq;
      while((groups.get(key())?.I.length??0)+I.length>54000 && groups.has(key()))seq++;
      if(!groups.has(key()))groups.set(key(),{m,P:[],I:[],N:[],C:[],J:[],W:[]});
      const g=groups.get(key());const offset=g.P.length/3;
      const rgb=useVC?new Color(material.hex).toArray():[1,1,1];
      for(const a of I)g.I.push(a+offset);
      for(let i=0;i<P.length;i++){
        g.P.push(P[i]);g.N.push(Ns[i]);g.C.push(Math.round(clamp(C[i]*rgb[i%3])*255));
      }
      for(const skin of W){
        const entries=typeof skin==='string'?[[skin,1]]:Object.entries(skin).filter(([,w])=>w>1e-6);
        const sum=entries.reduce((x,[,w])=>x+w,0);
        if(!sum||entries.length>4)throw Error('Bad skin '+model.id);
        for(let j=0;j<4;j++){
          if(j<entries.length){const [key,w]=entries[j];g.J.push(this.joints.get(key).index);g.W.push(w/sum);}
          else {g.J.push(0);g.W.push(0);}
        }
      }
    }
    const mesh=this.doc.createMesh(model.id+'_surface');
    for(const {m,P,I,N,C,J,W} of groups.values()){
      const primitive=this.doc.createPrimitive().setMaterial(this.material(m))
        .setAttribute('POSITION',this.attr('VEC3',P)).setAttribute('NORMAL',this.attr('VEC3',N))
        .setIndices(this.attr('SCALAR',I,P.length/3>65535?Uint32Array:Uint16Array));
      if(C.some(a=>a!==255))primitive.setAttribute('COLOR_0',this.attr('VEC3',C,Uint8Array).setNormalized(true));
      if(J.length)primitive.setAttribute('JOINTS_0',this.attr('VEC4',J,Uint8Array))
        .setAttribute('WEIGHTS_0',this.attr('VEC4',W));
      mesh.addPrimitive(primitive);
    }
    return mesh;
  }
  place(mesh,name,center=[0,0,0],angles=[0,0,0],size=[1,1,1],parent=this.scene){
    const node=this.doc.createNode(name).setMesh(mesh).setTranslation(center).setRotation(rot(angles).toArray()).setScale(size);
    parent.addChild(node);return node;
  }
  clip({key,duration,loop,sample}){
    const name=this.id+'_'+key;
    const clip=this.doc.createAnimation(name).setExtras({loop,inPlace:true});
    const steps=Math.round(duration*30), frames=Array.from({length:steps+1},(_,i)=>i/steps);
    const time=this.attr('SCALAR',frames.map(t=>duration*t));
    const poses=frames.map(t=>sample(t===1&&loop?0:t));
    for(const [joint,{node}] of this.joints){
      const rest=node.getTranslation();
      for(const [field,type,path] of [['r','VEC4','rotation'],['t','VEC3','translation'],['s','VEC3','scale']]){
        if(!poses.some(p=>p[joint]?.[field]))continue;
        const data=poses.flatMap(p=>{
          const a=p[joint]?.[field];
          if(field==='r')return rot(a??[0,0,0]).toArray();
          if(field==='s')return a??[1,1,1];
          return rest.map((x,i)=>x+(a?.[i]??0));
        });
        const sampler=this.doc.createAnimationSampler().setInput(time).setOutput(this.attr(type,data)).setInterpolation('LINEAR');
        clip.addSampler(sampler).addChannel(this.doc.createAnimationChannel().setSampler(sampler).setTargetNode(node).setTargetPath(path));
      }
    }
  }
  async write(path){await save(path,await io.writeBinary(this.doc));}
}

export async function exportModel(model,clips=[],folder='creatures',ao=.46){
  const out=new Writer(model.id);
  const rig=model.bones.length&&out.skin(model.bones);
  const mesh=out.place(out.mesh(model,{ao}),model.id);
  if(rig)mesh.setSkin(rig);
  for(const clip of clips)out.clip(clip);
  const path=`exports/${folder}/${model.id}.glb`;
  await out.write(path);
  console.log('Wrote',path,clips.length,'clips');return path;
}