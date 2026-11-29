import { defineConfig, type Plugin } from 'vite';
import { resolve } from 'node:path';
import { pwaAssets } from './scripts/pwa-assets.ts';

const aliases = new Map([['/teacher','/apps/teacher/index.html'],['/teacher/','/apps/teacher/index.html'],['/recognition-lab','/apps/recognition-lab/index.html'],['/recognition-lab/','/apps/recognition-lab/index.html']]);
const legacyRoutes: Plugin = {
  name: 'algebra-routes',
  configureServer(server) { server.middlewares.use((req,res,next) => {
    const target = aliases.get((req.url ?? '').split('?')[0]);
    if (target) { res.writeHead(302,{Location:target}); res.end(); } else next();
  }); },
  configurePreviewServer(server) { server.middlewares.use((req,res,next) => {
    const target = aliases.get((req.url ?? '').split('?')[0]);
    if (target) { res.writeHead(302,{Location:target}); res.end(); } else next();
  }); }
};
export default defineConfig({
  plugins: [legacyRoutes,pwaAssets()],
  build: { rollupOptions: { input: {
    student: resolve(import.meta.dirname,'index.html'),
    teacher: resolve(import.meta.dirname,'apps/teacher/index.html'),
    lab: resolve(import.meta.dirname,'apps/recognition-lab/index.html'),
  } } }
});
