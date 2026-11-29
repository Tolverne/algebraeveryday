import { defineConfig, type Plugin } from 'vite';
import { resolve } from 'node:path';
import { pwaAssets } from './scripts/pwa-assets.ts';

const aliases = new Map([['teacher','apps/teacher/index.html'],['recognition-lab','apps/recognition-lab/index.html']]);
function routes(base:string):Plugin{
  return {
    name:'algebra-routes',enforce:'post',
    configureServer(server){
      server.middlewares.use((req,res,next)=>{
        const path=(req.url??'').split('?')[0];
        const key=path.replace(/^\//,'').replace(/\/$/,'');
        const target=aliases.get(key);
        if(target){res.writeHead(302,{Location:base+target});res.end();}else next();
      });
    },
    configurePreviewServer(server){
      // Preserve legacy localhost URLs without the trailing slash; static Pages
      // directory URLs are handled by the host itself, not this middleware.
      server.middlewares.use((req,res,next)=>{
        const path=(req.url??'').split('?')[0];
        const relative=path.startsWith(base)?path.slice(base.length):'';
        if(aliases.has(relative)){res.writeHead(302,{Location:base+relative+'/'});res.end();}else next();
      });
    },
    // A static host has no Vite middleware. Publish real directory index pages.
    generateBundle(_options,bundle){
      for(const [route,target] of aliases){
        const html=bundle[target];
        if(!html||html.type!=='asset')this.error('Missing built HTML: '+target);
        this.emitFile({type:'asset',fileName:route+'/index.html',source:html.source});
      }
    }
  };
}
export default defineConfig(({mode})=>{
  const base=mode==='pages'?'/algebraeveryday/':'/';
  return {
    base,
    plugins:[routes(base),pwaAssets(base)],
    build:{rollupOptions:{input:{
      student:resolve(import.meta.dirname,'index.html'),
      teacher:resolve(import.meta.dirname,'apps/teacher/index.html'),
      lab:resolve(import.meta.dirname,'apps/recognition-lab/index.html'),
    }}}
  };
});
