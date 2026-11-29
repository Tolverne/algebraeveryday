import type {InkRow,Stroke,Point} from '../../contracts/src/index.ts';
import type {LabCase,TruthSymbol} from './templates.ts';
export const MAX_FILE=16*1024*1024;
export const MAX_CASES=250;
const err=(m:string):never=>{throw new Error('Invalid sample: '+m);};
function obj(v:unknown):Record<string,unknown>{if(!v||typeof v!=='object'||Array.isArray(v))return err('object expected');return v as Record<string,unknown>;}
function arr(v:unknown,max:number,min=0):unknown[]{if(!Array.isArray(v)||v.length>max||v.length<min)return err('array size');return v;}
function num(v:unknown,min:number,max:number):number{if(typeof v!=='number'||!Number.isFinite(v)||v<min||v>max)return err('coordinate or time outside bounds');return v;}
function ident(v:unknown):string{if(typeof v!=='string'||!/^[A-Za-z0-9_-]{1,100}$/.test(v))return err('invalid ink identifier');return v;}
function string(v:unknown,max:number):string{if(typeof v!=='string'||v.length>max)return err('invalid text');return v;}
function row(v:unknown):InkRow{
 const r=obj(v),width=num(r.width,1,2000),height=num(r.height,1,2000),ids=new Set<string>();let total=0;
 const strokes:Stroke[]=arr(r.strokes,128).map(raw=>{
   const s=obj(raw),id=ident(s.id);if(ids.has(id))return err('duplicate stroke');ids.add(id);
   const input=s.input;if(input!=='pen'&&input!=='touch'&&input!=='mouse')return err('input type');
   let last=-1;const points:Point[]=arr(s.points,20000,1).map(rawPoint=>{
     if(++total>20000)return err('too many points in row');
     const p=obj(rawPoint),t=num(p.t,0,Number.MAX_SAFE_INTEGER);if(t<last)return err('stroke time order');last=t;
     return {x:num(p.x,0,width),y:num(p.y,0,height),t,...(p.pressure===undefined?{}:{pressure:num(p.pressure,0,1)})};
   });return {id,input,points};
 });
 const revision=num(r.revision,0,Number.MAX_SAFE_INTEGER);if(!Number.isSafeInteger(revision))return err('revision');
 return {id:ident(r.id),revision,width,height,strokes};
}
export function parseSamples(text:string):LabCase[]{
 if(text.length>MAX_FILE||new TextEncoder().encode(text).length>MAX_FILE)return err('file too large');
 let parsed:unknown;try{parsed=JSON.parse(text);}catch{return err('JSON expected');}
 const d=obj(parsed);if(d.version!==1)return err('unsupported version');
 if(d.format==='algebra-everyday-ink-sample'){
   // Deliberately discard question, solution, timestamp and other metadata.
   const rows=arr(d.rows,MAX_CASES).map(row);return rows.filter(r=>r.strokes.length).map((r,i)=>({id:'import-'+i,source:'local',row:r,truth:null,symbols:[]}));
 }
 if(d.format!=='algebra-everyday-recognition-dataset')return err('unsupported file format');
 return arr(d.cases,MAX_CASES).map((raw,i)=>{
   const c=obj(raw),r=row(c.row),ids=new Set(r.strokes.map(s=>s.id)),used=new Set<string>();
   const symbols:TruthSymbol[]=arr(c.symbols,128).map(v=>{
     const s=obj(v),label=string(s.label,8),strokeIds=arr(s.strokeIds,128,1).map(ident);
     for(const sid of strokeIds){if(!ids.has(sid)||used.has(sid))return err('invalid or overlapping symbol labels');used.add(sid);}
     if(!label.trim())return err('empty symbol label');return {label,strokeIds};
   });
   const truth=c.truth===null?null:string(c.truth,256);
   // Imported samples never get synthetic provenance simply because a file claims it.
   return {id:'import-'+i,source:'local',row:r,truth,symbols,...(c.writer===undefined?{}:{writer:string(c.writer,40)})};
 });
}
export function exportDataset(cases:readonly LabCase[]):string{
 if(cases.length>MAX_CASES)return err('too many cases');
 const data=JSON.stringify({format:'algebra-everyday-recognition-dataset',version:1,cases:cases.map(({row,truth,symbols,writer})=>({row,truth,symbols,...(writer?{writer}:{})}))});
 parseSamples(data);return data;
}
