import {review} from './browser.mjs';
import {base} from './export.mjs';
const args=process.argv.slice(2);
const run=args.length?args:['inspect','explore','demos','phone'];
const sizes={inspect:[1440,900],large:[1660,960],small:[1024,668],tablet:[820,980],phone:[390,844],mini:[360,699],wide:[1500,715],land:[785,392]};
await review(async(page,url)=>{
  await page.goto(url+'demo/viewer.html?qa=1');
  await page.waitForFunction(()=>window.trial?.state.ready||document.querySelector('.fallback'),null,{timeout:30000});
  if(await page.locator('.fallback').count())throw Error(await page.locator('.fallback').textContent());
  await page.evaluate(async()=>{await document.fonts.ready;window.trial.frozen=true;});
  for(const mode of run){
    const [width,height]=sizes[mode]??[1280,788];
    await page.setViewportSize({width,height});
    await page.evaluate(mode=>{
      const e=window.trial;e.resize();e.reset();
      if(['explore','demos'].includes(mode))e.mode(mode);
      else{
        e.mode('inspect');
        if(mode==='motion')document.querySelector('.motion-select')?.click();
        const index=Number(mode);
        if(index)e.select(index-1);
        if(mode==='avatar')e.toggle('compare');
        if(mode==='neutral')e.toggle('neutral');
      }
      e.frame(.452);
    },mode);
    await page.waitForTimeout(820);
    await page.screenshot({path:base+`.tools/screen-${mode}.jpg`,quality:92});
    console.log(mode,await page.evaluate(()=>{const e=window.trial;return [e.renderer.info.render.triangles,e.renderer.info.render.calls,document.querySelector('canvas').width]}));
  }
});