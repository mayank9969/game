import {review} from './browser.mjs';
import {save} from './export.mjs';
import {durations} from './motion.mjs';
await review(async(page,url)=>{
  await page.goto(url+'source/studio.html');
  await page.waitForFunction(()=>!!window.shoot);
  for(const id of ['mosskip','cindlet','riftwing']){
    for(const [clip,seconds] of Object.entries(durations)){
      const time=seconds*({idle:.26,travel:.14,hit:.2,guard:.5,tired:.96,attack:.509,entrance:.39,alert:.407,resistance:.331,happy:.31}[clip]);
      const shot=await page.evaluate(opts=>window.shoot(opts),{file:id,angle:clip==='attack'?63:28,pitch:id==='riftwing'?21:11,width:360,height:320,clip,time});
      await save(`.tools/${id}-${clip}.png`,Buffer.from(shot,'base64'));
    }
  }
});