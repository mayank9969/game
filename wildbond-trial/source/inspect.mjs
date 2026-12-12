import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { validateBytes } from 'gltf-validator';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { AnimationMixer, Box3, Vector3, LoopOnce } from 'three';
import { io, base, json } from './export.mjs';
import { roster } from './roster.mjs';

const round=x=>Math.round(x*1e5)/1e5;
const loader=new GLTFLoader();
const results={};
function topology(geometry){
  const list=geometry.index.array,edges=new Map(),joints=geometry.attributes.skinIndex,weights=geometry.attributes.skinWeight;
  for(let i=0;i<list.length;i++){
    const a=list[i],b=list[i%3===2?i-2:i+1];
    const key=Math.min(a,b)*65536+Math.max(a,b);
    edges.set(key,(edges.get(key)??0)+1);
  }
  let open=0,multiple=0,weightedRoot=0;
  for(const n of edges.values()){if(n===1)open++;if(n>2)multiple++;}
  // GLTFLoader may interleave color, positions, normals and joints in shared buffers.
  if(joints)for(let j=0;j<joints.count;j++)for(let k=0;k<4;k++){
    if(joints.getComponent(j,k)===0&&weights.getComponent(j,k)>0)weightedRoot++;
  }
  return {open,multiple,weightedRoot};
}
async function check(file){
  const bytes=await readFile(base+file),validation=(await validateBytes(bytes,{uri:file,maxIssues:30})).issues;
  if(validation.messages.length)console.log(file,validation.messages.slice(0,3));
  const {scene,animations}=await loader.parseAsync(new Uint8Array(bytes).buffer,'');
  assert.equal(validation.numErrors,0,file);
  scene.updateMatrixWorld(true);
  const meshes=[],skins=[],bones=[];
  scene.traverse(o=>{if(o.isMesh){assert(o.material);meshes.push(o);}if(o.isSkinnedMesh)skins.push(o);if(o.isBone)bones.push(o);});
  assert(meshes.length>0);
  const geometry=new Set(meshes.map(m=>m.geometry));let open=0,multiple=0,weightedRoot=0,highest=0;
  for(const g of geometry){
    const counts=topology(g);
    open+=counts.open;multiple+=counts.multiple;weightedRoot+=counts.weightedRoot;
    highest=Math.max(highest,g.index.count/3);
  }
  assert(highest<20000);assert(!open&&!multiple&&!weightedRoot,JSON.stringify({file,open,multiple,weightedRoot}));
  const env=file.includes('environment/');
  const box=new Box3().setFromObject(scene,!env),size=box.getSize(new Vector3());
  assert(size.x*size.y*size.z>0);
  const entry=results[file]={bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex'),
    gltfValidator:{errors:validation.numErrors,warnings:validation.numWarnings,infos:validation.numInfos},
    threeLoader:'passed',topology:{openEdges:open,multiEdges:multiple,weightedRoot,largestPrimitive:highest},bindBounds:{min:box.min.toArray().map(round),max:box.max.toArray().map(round)},
    dimensions:size.toArray().map(round),meshInstances:meshes.length,triangles:meshes.reduce((s,m)=>s+m.geometry.index.count/3,0),
    riggedMeshes:skins.length,bones:bones.map(b=>b.name),clips:[]};
  const mix=new AnimationMixer(scene);
  for(const clip of animations){
    const action=mix.clipAction(clip).setLoop(LoopOnce,1);action.clampWhenFinished=true;action.reset().play();
    let minHeight=Infinity;
    const sample=t=>{
      mix.setTime(t*clip.duration);scene.updateMatrixWorld(true);
      const samples=[];
      for(const m of skins){
        m.skeleton.update();
        const p=new Vector3();
        for(let i=0;i<m.geometry.attributes.position.count;i++){
          m.getVertexPosition(i,p);assert(Number.isFinite(p.x+p.y+p.z));minHeight=Math.min(minHeight,p.y);
          if(i%19===0)samples.push(p.clone());
        }
      }
      return samples;
    };
    const start=sample(0);let peak=0,error=0;
    for(let f=1;f<=12;f++){
      let diff=0;
      sample(f/12).forEach((p,j)=>{diff=Math.max(diff,p.distanceTo(start[j]));});
      peak=Math.max(peak,diff);if(f===12)error=diff;
    }
    const loop=/_idle$|_travel$/.test(clip.name);
    const jointMotion=clip.tracks.filter(track=>!/^body\.|^root\./.test(track.name)&&track.values.some((x,i)=>Math.abs(x-track.values[i%track.getValueSize()])>.00001));
    if(skins.length){
      assert(peak>.003,clip.name+' stationary skin');assert(jointMotion.length>=2||env,clip.name+' too few articulated joints');
      if(loop)assert(error<.0001,clip.name+' loop mismatch');
      assert(!clip.tracks.some(t=>t.name.startsWith('root.')));
    }
    entry.clips.push({name:clip.name,seconds:round(clip.duration),loop,channels:clip.tracks.length,changingNonBodyChannels:jointMotion.length,
      maxSampledVertexDelta:round(peak),minimumSampledHeight:round(minHeight),loopEndError:loop?round(error):null});mix.stopAllAction();
  }
  return entry;
}

const manifest={title:'Wildbond Island | Asset and animation trial',format:'glTF 2.0 binary',coordinates:{unit:'1 design unit = 1 intended stud; no Studio measurement yet',up:'+Y',front:'+Z',root:'ground projection at (0,0,0); Riftwing includes air gap',dimensions:'X width, Y height, Z depth; rest mesh AABB without air gap'},creatures:[],environment:[]};
const native=JSON.parse(await readFile(base+'source/native-checks.json','utf8'));
for(const info of roster){
  const {id,pilot}=info;
  const file=`exports/creatures/${id}.glb`,r=await check(file);
  const doc=(await io.read(base+file)).getRoot();
  assert.equal(r.clips.length,pilot?10:0);assert.equal(r.riggedMeshes,pilot?r.meshInstances:0);
  for(const clip of r.clips){
    const single=`animations/${id}/${clip.name}.glb`,one=await check(single);
    assert.deepEqual(one.clips,[clip]);clip.studioTrack=single;
  }
  const mats=doc.listMaterials().map(m=>({name:m.getName(),linearBaseColor:m.getBaseColorFactor().map(round),roughness:m.getRoughnessFactor(),metallic:m.getMetallicFactor(),emissive:m.getEmissiveFactor().map(round)}));
  manifest.creatures.push({...info,source:`source/creatures/${id}.blend`,authoring:`source/${id}.mjs`,export:file,
    status:pilot?'Animation pilot':'Model review \u2014 animation pending',dimensions:r.dimensions,bounds:r.bindBounds,
    meshCount:doc.listMeshes().length,primitiveCount:r.meshInstances,triangleCount:r.triangles,materials:mats,textures:[],vertexColors:'Embedded COLOR_0 (pigment or short-range AO)',
    rig:{type:pilot?'skinned custom skeleton':'static',boneCount:r.bones.length,bones:r.bones},clips:r.clips,
    checks:{...r.gltfValidator,loader:r.threeLoader,...r.topology,clipSampling:pilot?'13 poses per clip, measured skinned displacement, stationary root, one-clip equivalents checked':'not applicable',native:native[id]??'unverified',report:'source/export-checks.json'},
    roblox:{import:'unverified',playback:pilot?'unverified':'not applicable',scale:'unverified'}});
  console.log(id,r.dimensions,r.triangles,r.clips.length,'clips',r.bones.length,'bones');
}
for(const name of (await readdir(base+'exports/environment')).filter(n=>n.endsWith('.glb'))){
  const file='exports/environment/'+name,r=await check(file);
  manifest.environment.push({export:file,source:`source/environment/${name.replace('.glb','.blend')}`,dimensions:r.dimensions,meshInstances:r.meshInstances,triangles:r.triangles,validator:r.gltfValidator,roblox:'unverified'});
  console.log(name,r.dimensions,r.triangles,r.meshInstances);
}
await json('source/export-checks.json',results);await json('manifest.json',manifest);
console.log('Validated and opened:',Object.keys(results).length,'binary files');