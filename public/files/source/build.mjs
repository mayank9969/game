import { roster } from './roster.mjs';
import { motions } from './motion.mjs';
import { exportModel, save, io, base, json } from './export.mjs';

const subset=process.argv.slice(2);
for(const {id,pilot} of roster){
  if(subset.length&&!subset.includes(id))continue;
  const model=(await import('./'+id+'.mjs'))[id]();
  const clips=pilot?motions(id,model):[];
  const path=await exportModel(model,clips);
  if(!pilot)continue;
  const tracks=[];
  // Studio's single-track import ignores extra takes, so include standalone binaries too.
  for(const {key,duration,loop} of clips){
    const one=await io.read(base+path),name=id+'_'+key;
    for(const clip of one.getRoot().listAnimations())if(clip.getName()!==name){
      for(const channel of clip.listChannels())channel.dispose();
      for(const sampler of clip.listSamplers()){
        sampler.getInput()?.dispose();sampler.getOutput()?.dispose();sampler.dispose();
      }
      clip.dispose();
    }
    const single=`animations/${id}/${name}.glb`;
    await save(single,await io.writeBinary(one));
    tracks.push({name,seconds:duration,loop,single,embedded:path,fps:30,start:0,end:Math.round(duration*30),inPlace:true});
  }
  await json('animations/'+id+'/clips.json',tracks);
}