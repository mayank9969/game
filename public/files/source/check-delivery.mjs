import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import binary from '@sparticuz/chromium';
import assert from 'node:assert/strict';

const root=fileURLToPath(new URL('..',import.meta.url)),local=process.argv[2]!=='host';
const serve=local?root:root+'../dist/';
const files=new Set(),errors=[];
const http=createServer(async(req,res)=>{
  const url=new URL(req.url,'http://127.0.0.1/');
  let path=resolve(serve,'.'+decodeURIComponent(url.pathname));
  try{
    if(!path.startsWith(resolve(serve)+'/')&&path!==resolve(serve))throw Error('Outside review directory');
    if((await stat(path)).isDirectory())path+='/index.html';
    const bytes=await readFile(path);
    res.setHeader('Content-Type',({'.html':'text/html','.jpg':'image/jpeg','.png':'image/png','.glb':'model/gltf-binary','.json':'application/json'})[extname(path)]??'application/octet-stream');
    res.end(bytes);files.add(path);
  }catch{res.statusCode=404;res.end('missing');errors.push(url.pathname);}
});
await new Promise(resolve=>http.listen(0,'127.0.0.1',resolve));
const lib=root+'.tools/lib';
const browser=await chromium.launch({executablePath:await binary.executablePath(),args:binary.args,env:{...process.env,...(existsSync(lib)?{LD_LIBRARY_PATH:lib}:{})}});
try{
  const page=await browser.newPage({viewport:{width:1120,height:745}});
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('requestfailed',r=>errors.push(r.url()));
  const url=`http://127.0.0.1:${http.address().port}/${local?'demo/':''}?qa=1`;
  await page.goto(url);
  await page.waitForFunction(()=>window.trial?.state.ready,null,{timeout:18000});
  console.log('Ready',local?'standalone':'host',await page.title());
  await page.waitForFunction(()=>window.trial.tick>=7);
  const count=[...files].filter(p=>p.endsWith('.glb')).length;
  assert.equal(count,13);assert.equal([...files].filter(p=>p.endsWith('.png')).length,10);
  const elapsed=await page.evaluate(()=>{const t=window.trial;return {frames:t.tick,elapsed:t.now}});
  console.log('Live updates:',elapsed);
  await page.getByRole('button',{name:'Demos',exact:true}).click();
  await page.getByRole('button',{name:'Encounter',exact:true}).click();
  await page.waitForFunction(()=>window.trial.state.cue==='encounter');
  await page.waitForFunction(()=>!window.trial.state.cue,null,{timeout:35000});
  await page.getByRole('button',{name:'Capture success',exact:true}).click();
  await page.waitForFunction(()=>window.trial.state.caught,null,{timeout:45000});
  await page.getByRole('button',{name:'Reset demo'}).click();
  await page.getByRole('button',{name:'Capture failure',exact:true}).click();
  await page.waitForFunction(()=>window.trial.state.cue==='failure');
  await page.waitForFunction(()=>!window.trial.state.cue,null,{timeout:45000});
  assert(await page.evaluate(()=>!window.trial.state.caught&&window.trial.actors.cindlet.root.visible));
  await page.getByRole('button',{name:'Inspect',exact:true}).click();
  await page.getByRole('button',{name:'Mosskip',exact:true}).click();
  await page.getByRole('button',{name:'Trial files',exact:true}).click();
  const links=await page.locator('.sheet a[href]').evaluateAll(nodes=>nodes.map(a=>a.href));
  for(const link of links){
    const rel=new URL(link).pathname;
    const info=await stat(resolve(serve,'.'+rel));assert(info.size>0);
  }
  assert.deepEqual(errors,[]);
  console.log(`PASS: ${count} exported GLBs and 10 portraits loaded; real clock encounter, capture success, reset and failure played. ${links.length} file links resolved.`);
}finally{await browser.close();http.close();}