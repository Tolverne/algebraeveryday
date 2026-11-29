import {createHash} from 'node:crypto';
import {deflateSync} from 'node:zlib';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import type {Plugin} from 'vite';

// Deterministic PNG icon: a cream stylized 'a' and gold dot on a forest-green square.
function crc32(bytes:Buffer):number{
  let crc=0xffffffff;
  for(const b of bytes){crc^=b;for(let j=0;j<8;j++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}
  return (crc^0xffffffff)>>>0;
}
function chunk(type:string,data:Buffer):Buffer{
  const tag=Buffer.from(type),len=Buffer.alloc(4),crc=Buffer.alloc(4);
  len.writeUInt32BE(data.length);crc.writeUInt32BE(crc32(Buffer.concat([tag,data])));
  return Buffer.concat([len,tag,data,crc]);
}
function icon(size:number):Buffer{
  const raw=Buffer.alloc(size*(1+size*3));
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=x/size,v=y/size;
    const ellipse=((u-.43)/.19)**2+((v-.52)/.22)**2;
    const hole=((u-.43)/.105)**2+((v-.52)/.125)**2;
    const letter=(ellipse<=1&&hole>=1)||(u>=.53&&u<=.62&&v>=.30&&v<=.74);
    const dot=(u-.75)**2+(v-.68)**2<.058**2;
    const c=dot?[224,189,116]:letter?[246,249,243]:[40,91,69];
    const i=y*(1+size*3)+1+x*3;raw[i]=c[0];raw[i+1]=c[1];raw[i+2]=c[2];
  }
  const header=Buffer.alloc(13);header.writeUInt32BE(size,0);header.writeUInt32BE(size,4);header[8]=8;header[9]=2;
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]);
}
export function pwaAssets(base:string):Plugin{
  return {
    name:'algebra-offline-build',apply:'build',enforce:'post',
    generateBundle(_options,bundle){
      const icons=[192,512].map(size=>({name:'icon-'+size+'.png',source:icon(size)}));
      for(const item of icons)this.emitFile({type:'asset',fileName:item.name,source:item.source});
      const files=Object.keys(bundle).filter(name=>name==='index.html'||name.startsWith('assets/')).sort();
      // Include content hash (HTML may change without changing JS names).
      const hash=createHash('sha256');
      for(const name of files){const item=bundle[name];hash.update(name);hash.update(item.type==='asset'?item.source:item.code);}
      hash.update(readFileSync(resolve(import.meta.dirname,'../public/manifest.webmanifest')));
      for(const item of icons)hash.update(item.source);
      hash.update('ae-pwa-v2');
      hash.update(base);
      const version=hash.digest('hex').slice(0,20);
      const precache=[base,base+'manifest.webmanifest',base+'icon-192.png',base+'icon-512.png',...files.map(n=>base+n)];
      const prefix=base==='/'?'algebra-everyday-shell-':'algebra-everyday-shell-'+createHash('sha256').update(base).digest('hex').slice(0,12)+'-';
      const source=[
        "const CACHE = "+JSON.stringify(prefix+version)+";",
        "const PREFIX = "+JSON.stringify(prefix)+";",
        "const BASE = "+JSON.stringify(base)+";",
        "const ASSETS = "+JSON.stringify(precache)+";",
        "self.addEventListener('install',event=>{event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(ASSETS)));});",
        "self.addEventListener('activate',event=>{event.waitUntil((async()=>{for(const name of await caches.keys())if(name.startsWith(PREFIX)&&name!==CACHE&&name.length===PREFIX.length+20)await caches.delete(name);await self.clients.claim();})());});",
        "self.addEventListener('fetch',event=>{const req=event.request;const url=new URL(req.url);if(req.method!=='GET'||url.origin!==self.location.origin)return;const path=url.pathname;if(req.mode==='navigate'&&(path===BASE||path===BASE+'index.html')){event.respondWith(caches.open(CACHE).then(cache=>cache.match(BASE)).then(hit=>hit||fetch(req)));return;}if(ASSETS.includes(path)){event.respondWith(caches.open(CACHE).then(cache=>cache.match(path)).then(hit=>hit||fetch(req)));}});",
      ].join('\n');
      this.emitFile({type:'asset',fileName:'sw.js',source});
    }
  };
}
