import {review} from './browser.mjs';
import {base} from './export.mjs';
const tasks=process.argv.slice(2);
await review(async(page,url)=>{
  await page.goto(url+'demo/viewer.html?qa=1');
  await page.waitForFunction(()=>window.trial?.state.ready);
  await page.evaluate(async()=>{await document.fonts.ready;window.trial.frozen=true;});
  await page.setViewportSize({width:1152,height:720});
  for(const task of tasks){
    const info=await page.evaluate(task=>{
      const [mode,what,when,ally,wild]=task.split(':'),n=Number(when)||0;
      const e=window.trial;e.resize();e.reset();e.mode(mode);
      if(ally)e.pilot(ally);if(wild)e.pilot(wild,true);
      if(mode==='explore'){
        if(what==='jump')e.travelTo(0,n);
        else if(what==='walk'){e.walk.input.add('KeyW');for(let i=0;i<n;i++)e.walk.step(.04,true,e.state.ally==='riftwing');}
        else if(what==='turn')e.walk.yaw=n;
        else if(what)e.play(what);
      }
      if(mode==='inspect'){
        e.select(Number(what)||0);if(when)e.animation(when);
      }
      if(mode==='demos'&&what)e.play(what);
      e.now=.139;e.animTime=0;e.frame(0);e.frame(.047)
      if(e.state.cue)e.frame(n-.047);else e.frame(.315)
      const a=e.actors[e.state.ally],s=e.state;
      const p=a.root.position.clone();
      const result={mode:s.mode,cue:s.cue,t:e.cueTime,id:a.id,visible:a.root.visible,pose:a.action?.getClip().name,foot:p.toArray(),screen:p.project(e.camera).toArray(),lens:e.camera.position.toArray()}
      return JSON.stringify(result,(key,v)=>typeof v==='number'?Number(v.toFixed(2)):v);
    },task);
    await page.waitForTimeout(380);
    await page.screenshot({path:base+`.tools/still-${task.replaceAll(':','_')}.jpg`,quality:90});
    console.log(task,info);
  }
});