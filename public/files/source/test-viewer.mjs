import {review} from './browser.mjs';
import {json,base} from './export.mjs';
import assert from 'node:assert/strict';
const summary={};
await review(async(page,url)=>{
  const errors=[];
  page.on('pageerror',err=>errors.push(String(err)));
  page.on('response',resp=>{if(resp.status()>=400)errors.push(`${resp.status()} ${resp.url()}`)});
  await page.setViewportSize({width:968,height:616});
  await page.goto(url+'demo/viewer.html?qa=1');
  await page.waitForFunction(()=>window.trial?.state.ready);
  await page.evaluate(async()=>{await document.fonts.ready;window.trial.frozen=true;});
  summary.browser=await page.evaluate(()=>navigator.userAgent);
  const button=name=>page.getByRole('button',{name,exact:true});
  const click=async name=>{await button(name).click({timeout:5000})};
  await click('Cindlet');await click('Select animation: Idle');
  await page.screenshot({path:base+'.tools/controls.jpg',quality:90});
  await click('Play Travel');await click('Pause animation');
  assert.equal(await page.evaluate(()=>window.trial.state.paused),true);
  await click('Camera views');await page.getByRole('button',{name:/^Back/}).click({timeout:5000});
  await click('Avatar scale');await click('Neutral lighting');
  assert(await page.evaluate(()=>{const e=window.trial;e.frame(.4);return e.state.animation==='travel'&&e.state.compare&&e.state.neutral&&e.angleGoal< -3}));
  await click('Reset view');await click('Trial files');
  assert(await page.getByText('Model .glb').isVisible());await click('Close');
  await click('Help');await click('Close');
  await click('Mute sound');await click('Enable sound');
  await click('Demos');await click('Select companion: Mosskip');await click('Riftwing');await click('Capture failure');
  assert(await page.evaluate(()=>window.trial.state.cue==='failure'&&window.trial.state.ally==='riftwing'));
  await click('Skip');await click('Capture success');await click('Reset demo');
  await click('Explore');await click('Field Camp');await click('Stream & Bridge');
  await page.keyboard.down('w');await page.evaluate(()=>window.trial.frame(.126));await page.keyboard.up('w');
  assert(await page.evaluate(()=>window.trial.walk.player.z<13));
  await click('Recall');await click('Skip');await click('Send out');await click('Reset demo');
  console.log('DOM input OK');
  summary.controls='Pass: nineteen types of DOM action including release, skip, reset and shortcuts';
  await page.setViewportSize({width:390,height:844});
  await page.evaluate(()=>{
    const e=window.trial;e.reset();e.mode('demos');e.resize();e.pilot('mosskip');e.pilot('cindlet',true);e.play('success');e.frame(2.58);
    if(e.island.chunks.find(c=>c.tag==='tall_grass').mesh.visible)throw Error('Battle camera occlusion');
    if(!e.actors.field_capsule.root.visible)throw Error('Missing capsule');
  });
  await page.waitForTimeout(390);await page.screenshot({path:base+'.tools/portrait-capture.jpg',quality:92,timeout:90000});
  summary.portrait='390 x 844: capsule visible, original tall-grass patch culled';
  // Reduced resolution for deterministic multistate checks; each frame still uses the real renderer.
  await page.setViewportSize({width:432,height:270});
  summary.inspection=await page.evaluate(()=>{
    const e=window.trial,results=[];e.resize();e.reset();e.mode('inspect');
    for(let i=0;i<10;i++){
      e.select(i);e.frame(.36);
      const live=Object.values(e.actors).filter(a=>a.root.visible);if(live.length!==1)throw Error('Not one in inspect: '+i);
      const a=live[0],names=Object.keys(a.clips);
      for(const key of names){e.animation(key);e.frame(.16);if(a.action.getClip().name!==a.id+'_'+key)throw Error(a.id+key);}
      e.toggle('compare');e.toggle('neutral');
      for(const angle of [0,-Math.PI/2,-Math.PI]){
        e.view(angle);e.frame(.493);
        if(!a.root.visible||!e.actors.scale_figure.root.visible||!e.garden.studioFloor.visible||Math.abs(Math.cos(e.angle-angle)-1)>.01)throw Error('Inspection tools '+a.id);
      }
      e.toggle('neutral');e.toggle('compare');
      results.push({id:a.id,modelVisible:true,neutralScaleAndThreeViews:true,actions:names});
    }
    return results;
  });
  assert.equal(summary.inspection.flatMap(o=>o.actions).length,30);
  console.log('Roster and motion menu OK');
  summary.followers=await page.evaluate(()=>{
    const e=window.trial;e.reset();e.mode('explore');
    const report=[];
    for(const id of ['mosskip','cindlet','riftwing']){
      e.reset();e.pilot(id);const w=e.walk;w.input.add('KeyW');
      const a=e.actors[id],tick=(n,frames=false)=>{for(let i=0;i<n;i++)if(frames)e.frame(.1);else w.step(.025,true,id==='riftwing')};
      tick(5,true);if(!a.root.visible||a.action?.getClip().name!==id+'_travel')throw Error('Travel '+id);
      w.clear();tick(7,true);if(a.action?.getClip().name!==id+'_idle')throw Error('Idle '+id);
      w.input.add('KeyD');tick(14);const turned=Math.abs(w.petHeading-Math.PI);w.clear();tick(28);
      if(turned<.123||Math.cos(w.petHeading-Math.PI/2)<.93)throw Error(`Follower turn ${id}: ${turned}, ended ${w.petHeading}`);
      w.reset(0,41);w.input.add('KeyW');w.input.add('KeyD');tick(33);w.input.delete('KeyD');tick(18);w.clear();
      const distance=Math.hypot(w.player.x-6.908,w.player.z-37.176);
      if(distance<3.34)throw Error('Rock penetration');
      w.reset(0,15);w.input.add('KeyW');tick(67);e.frame(.1);
      const bridge=[w.player.y,w.pet.y];if(bridge.some(y=>y<.98))throw Error('Bridge surface');
      tick(38);e.frame(.16);
      if(w.player.z>-9||w.pet.z>-4)throw Error('Bridge progress');
      w.pet.set(75,0,44);e.frame(.06);if(w.pet.distanceTo(w.player)>7)throw Error('Catch-up '+id);
      tick(6,true);
      if(e.state.cue!=='encounter')throw Error('Grass entry '+id);
      e.skip();e.frame(.1);if(e.state.mode!=='demos'||e.state.cue)throw Error('Encounter skip');
      e.mode('explore');w.input.add('KeyW');tick(5,true);if(e.state.cue)throw Error('Encounter repeat trap');
      report.push({id,walkIdleTurn:true,bridgeHeights:bridge,rockClearance:distance,catchUp:true,grassEntryAndResume:true});
    }
    return report;
  });
  console.log('Three followers OK');
  summary.sequences=await page.evaluate(()=>{
    const e=window.trial;e.reset();e.mode('demos');e.pilot('mosskip');e.pilot('cindlet',true);
    const ally=e.actors.mosskip,wild=e.actors.cindlet,cap=e.actors.field_capsule;
    const report={};
    const clean=key=>{
      const live=Object.values(e.actors).filter(a=>a.root.visible);
      if(e.state.caught||e.state.cue||!e.state.deployed||e.battle.cutGrass.visible||e.fx.group.visible||cap.root.visible||!e.camera.position.toArray().every(Number.isFinite)||live.length!==2||!ally.root.visible||!wild.root.visible)throw Error('Bad reset '+key);
    };
    for(const [k,times] of Object.entries({encounter:[.24,.8,1.2,2.33,3.63,4.09],attack:[.18,.529,.78,1.18],hit:[.16,.59],guard:[.56,1.35],tired:[.91,1.61],recall:[.31,.67,1.39],send:[.32,.861,1.68],heal:[.322,1.76],failure:[.23,.85,1.42,1.98,2.54,3.15,3.79,4.263,5.01],success:[.23,.85,1.42,1.98,2.54,3.15,3.79,4.263,4.9,5.56]})){
      const samples=[];e.reset();e.play(k);
      for(const time of times){
        e.frame(time-e.cueTime);
        samples.push({t:time,ally:ally.root.visible?ally.action?.getClip().name:'hidden',wild:wild.root.visible?wild.action?.getClip().name:'hidden',capsule:cap.root.visible,fx:e.fx.group.visible,card:e.state.caught});
        if(time<times[times.length-1]&&e.state.cue!==k)throw Error('Early exit '+k);
        if(k==='encounter'&&time<.6&&(!e.battle.cutGrass.visible||wild.root.visible))throw Error('Encounter timing');
        if((k==='failure'||k==='success')&&time>1.86&&time<3.5&&(wild.root.visible||!cap.root.visible))throw Error('Capsule visibility');
      }
      if(e.state.cue||cap.root.visible||e.fx.group.visible||!wild.root.visible||ally.root.visible===(k==='recall')||e.state.caught!==(k==='success'))throw Error('End state '+k);
      e.reset();e.play(k);e.frame(times[0]);e.play(k==='heal'?'attack':'heal');if(e.state.cue!==k)throw Error('Unsafe interrupt');e.reset();clean(k);
      report[k]={samples,completed:true,blockedContradiction:true,resetDuringCue:true};
    }
    for(const k of ['failure','success','encounter'])for(const time of [1,2.66,3.74,4.52]){
      e.play(k);e.frame(time);e.reset();clean(k+' '+time);
    }
    for(const id of ['mosskip','cindlet','riftwing']){
      e.pilot(id,true);const target=e.actors[id];
      for(const outcome of ['success','failure']){
        e.play(outcome);e.frame(2.453);if(target.root.visible)throw Error('Target hidden');e.skip();e.frame(0);
        if(!target.root.visible||cap.root.visible||e.state.caught!==(outcome==='success'))throw Error('Skip target '+id);e.reset();
      }
    }
    return report;
  });
  console.log('10 sequence outcomes and interrupt resets OK');
  summary.browserErrors=errors;
  assert.equal(errors.length,0,errors.join('; '));
});
await json('source/viewer-checks.json',summary);