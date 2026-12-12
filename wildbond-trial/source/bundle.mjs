// Build from the extracted trial alone, without editing or depending on any host config.
import { build } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { copyFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const base=fileURLToPath(new URL('..',import.meta.url));
await build({root:base+'demo',publicDir:false,configFile:false,
  plugins:[react(),tailwindcss(),viteSingleFile()],
  build:{outDir:base+'.tools/local',emptyOutDir:false,rollupOptions:{input:base+'demo/viewer.html'}}});
await copyFile(base+'.tools/local/viewer.html',base+'demo/index.html');
console.log('Wrote the standalone trial viewer.');