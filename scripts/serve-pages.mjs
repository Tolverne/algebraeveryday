// Static-host simulator: no SPA fallback, Vite middleware, external server or dependencies.
import {createServer} from 'node:http';
import {createReadStream} from 'node:fs';
import {stat} from 'node:fs/promises';
import {resolve,sep,extname} from 'node:path';
const root=resolve(import.meta.dirname,'../dist-pages'),base='/algebraeveryday/';
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.svg':'image/svg+xml'};
const server=createServer(async(req,res)=>{
 const url=new URL(req.url??'/','http://localhost');
 if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405);res.end();return;}
 if(url.pathname===base.slice(0,-1)){res.writeHead(301,{Location:base+url.search});res.end();return;}
 if(!url.pathname.startsWith(base)){res.writeHead(404);res.end('Outside project path');return;}
 try{
   const relative=decodeURIComponent(url.pathname.slice(base.length));
   let path=resolve(root,relative);
   if(path!==root&&!path.startsWith(root+sep))throw new Error('Outside root');
   let info=await stat(path);
   if(info.isDirectory()){
     if(!url.pathname.endsWith('/')){res.writeHead(301,{Location:url.pathname+'/'+url.search});res.end();return;}
     path=resolve(path,'index.html');info=await stat(path);
   }
   if(!info.isFile())throw new Error('Not a file');
   res.writeHead(200,{'Content-Type':mime[extname(path)]??'application/octet-stream','Content-Length':info.size,'Cache-Control':'no-cache'});
   if(req.method==='HEAD')res.end();else createReadStream(path).pipe(res);
 }catch{res.writeHead(404);res.end('Not found');}
});
server.listen(4175,'127.0.0.1',()=>console.log('Pages simulation: http://127.0.0.1:4175'+base));
