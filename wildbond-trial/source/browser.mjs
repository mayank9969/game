import { chromium } from 'playwright-core';
import binary from '@sparticuz/chromium';
import { createServer } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { existsSync } from 'node:fs';
import { base } from './export.mjs';
export async function review(callback,settings={}){
  const lib=base+'.tools/lib';
  const server=await createServer({root:base,configFile:false,publicDir:false,plugins:[react(),tailwindcss()],
    server:{host:'127.0.0.1',port:5192,open:false,hmr:false,watch:null},
    optimizeDeps:{entries:['demo/viewer.html','source/studio.html'],include:['react','react-dom','react-dom/client','lucide-react','three','three/addons/loaders/GLTFLoader.js']},logLevel:'error'});
  await server.listen();
  let browser;
  try{
    browser=await chromium.launch({executablePath:await binary.executablePath(),args:binary.args,env:{...process.env,...(existsSync(lib)?{LD_LIBRARY_PATH:lib}:{})}});
    const page=await browser.newPage({viewport:{width:1400,height:880},...settings});
    page.on('pageerror',e=>console.error('Browser error:',e));
    page.on('console',m=>{if(['warning','error'].includes(m.type())&&!m.text().includes('ReadPixels'))console.log(m.text().slice(0,450));});
    await callback(page,server.resolvedUrls.local[0]);
  }finally{await browser?.close();await server.close();}
}