import {review} from './browser.mjs';
import {save} from './export.mjs';
const args=process.argv.slice(2);
await review(async(page,url)=>{
  await page.goto(url+'source/studio.html');
  await page.waitForFunction(()=>!!window.shoot);
  for(const file of args){
    const id=file.split('/').at(-1),folder=file.includes('/')?file.split('/')[0]:'creatures';
    for(const angle of [23,93,155,0]){
      const shot=await page.evaluate(opts=>window.shoot(opts),{file:id,folder,angle,pitch:angle?13:1,width:480,height:480});
      await save(`.tools/${id}-${angle}.png`,Buffer.from(shot,'base64'));
    }
  }
});