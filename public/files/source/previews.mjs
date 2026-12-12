import {review} from './browser.mjs';
import {base} from './export.mjs';
await review(async(page,url)=>{
  await page.setViewportSize({width:2000,height:1160});
  await page.goto(url+'source/lineup.html');
  await page.waitForFunction(()=>window.printReady,null,{timeout:12000});
  const shot=async file=>page.screenshot({path:base+'previews/'+file+'.jpg',quality:95});
  await shot('lineup');
  await page.setViewportSize({width:1536,height:960});
  await page.goto(url+'demo/viewer.html?qa=1');
  await page.waitForFunction(()=>window.trial?.state.ready);
  await page.evaluate(async()=>{
    await document.fonts.ready;
    const e=window.trial;e.frozen=true;e.animTime=.237;e.frame(.025);
  });
  await page.waitForTimeout(1050);await shot('inspection');
  await page.addStyleTag({content:'.trial > *:not(.viewport){display:none!important}'});
  await page.setViewportSize({width:1420,height:1070});
  for(const [index,id,time,zoom] of [[0,'mosskip',.424,.665],[2,'cindlet',.57,.64],[4,'riftwing',.221,.712]]){
    await page.evaluate(({index,zoom,time})=>{
      const e=window.trial;e.resize();e.select(index);e.zoom=e.zoomGoal=zoom;e.animTime=time;e.selectTime=-1;
      e.angleGoal=e.angle=index===4?-.439:index===2?-.669:-.392;
      if(index===4)e.pitch=e.pitchGoal=.53;
      e.frame(.024);e.frame(.023);
    },{index,zoom,time});
    await shot(id);
  }
  await page.setViewportSize({width:1600,height:962});
  await page.evaluate(()=>{
    const e=window.trial;e.resize();e.mode('explore');e.travelTo(0,11.587);e.walk.pitch=.248;e.frame(.1);e.frame(.062);e.frame(.152);
  });
  await shot('island');
  await page.evaluate(()=>{
    const e=window.trial;e.travelTo(-2.599,31.032);e.walk.yaw=.411;e.walk.pitch=.205;e.walk.distance=18.63;e.frame(.17);e.frame(.11);
  });
  await shot('field-camp');
  await page.evaluate(()=>{
    const e=window.trial;e.mode('demos');e.play('success');e.frame(.45);e.frame(.387);
  });
  await shot('capsule-arc');
  await page.evaluate(()=>{const e=window.trial;e.frame(1.686)});
  await shot('field-capsule');
});