import { review } from './browser.mjs';
import { base } from './export.mjs';
const choices=[
  [-13.27,4.706,30.68,-12.84,3.378,21,49],
  [-13.1,4.34,29.3,-12.6,3.21,21,52],
  [-13.1,4.87,30.1,-12.57,3.95,21,51],
  [-13,4.21,29.68,-12.27,3.31,21,56],
  [-13.21,4.73,29.67,-12.9,3.93,21,55],
  [-13.1,4.4,30,-12.7,3.42,21,46],
];
await review(async(page,url)=>{
  await page.setViewportSize({width:900,height:582});await page.goto(url+'demo/viewer.html?qa=1');
  await page.waitForFunction(()=>window.trial?.state.ready);
  await page.evaluate(async()=>{await document.fonts.ready;window.trial.frozen=true;});
  for(const [i,choice] of choices.entries()){
    await page.evaluate(c=>{
      const e=window.trial;const {bgCamera:cam,target,backdrop}=e.garden;
      cam.position.set(...c.slice(0,3));cam.lookAt(...c.slice(3,6));cam.fov=c[6];cam.updateProjectionMatrix();
      e.island.scene.fog.density=.0087;
      e.island.update(cam,1,true);e.renderer.setRenderTarget(target);e.renderer.render(e.island.scene,cam);e.renderer.setRenderTarget(null);
      backdrop.material.uniforms.delta.value.set(2.33/900,2.33/582);
      e.animTime=.988;e.frame(.012);
    },choice);
    await page.waitForTimeout(308);
    await page.screenshot({path:base+`.tools/still-cam${i}.jpg`,quality:92});
  }
});