import { review } from './browser.mjs';
import { roster } from './roster.mjs';
import { save } from './export.mjs';

export const portraits={
  mosskip:[0,1.18,.06,2.76,19,13],
  pebblip:[0,1.411,.887,3.183,24,15],
  cindlet:[0,1.326,.623,2.753,25,13],
  cragjaw:[0,2.673,3.671,5.807,33,13],
  riftwing:[0,1.718,.5,4.531,31,22],
  lumenhart:[0,3.763,1.6,3.837,22,7],
  rinsecoon:[.192,1.686,.211,2.385,17,12],
  kettlecrow:[0,2.072,.634,2.511,42,11],
  red_panda:[0,1.632,1.307,2.479,19,15],
  roninlynx:[0,2.938,2.201,3.867,22,10],
};
await review(async(page,url)=>{
  await page.goto(url+'source/studio.html');
  await page.waitForFunction(()=>!!window.shoot);
  for(const {id} of roster){
    const [x,y,z,span,angle,pitch]=portraits[id];
    const opts={file:id,width:240,height:240,focus:[x,y,z],angle,pitch,span};
    const shot=await page.evaluate(opts=>window.shoot(opts),opts);
    await save(`previews/portraits/${id}.png`,Buffer.from(shot,'base64'));
    const angle2={cragjaw:49,red_panda:43,lumenhart:35,roninlynx:39,mosskip:19,riftwing:30,kettlecrow:37}[id]??24;
    const print=await page.evaluate(opts=>window.shoot(opts),{file:id,width:640,height:600,angle:angle2,pitch:id==='riftwing'?26:pitch});
    await save(`.tools/${id}-print.png`,Buffer.from(print,'base64'));
  }
});