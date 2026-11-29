import type {InkRow,Recognition,Recognizer,SymbolCandidate,Transcript} from '../../contracts/src/index.ts';
import {normalize,resample,segment,type Group,type XY} from './geometry.ts';
import {glyphStrokes,VOCABULARY} from './templates.ts';
export * from './geometry.ts';
export * from './templates.ts';
export type AdapterId='cloud'|'ordered';
export const ADAPTERS:readonly {id:AdapterId;name:string;description:string}[]=[
 {id:'cloud',name:'Point cloud',description:'Symmetric nearest-neighbour distance; ignores pen direction and stroke order.'},
 {id:'ordered',name:'Stroke sequence',description:'Resampled stroke paths, direction invariant, stroke-count and order sensitive.'},
];
type Shape=XY[][];
const shape=(g:Group):Shape=>normalize(g.strokes).strokes.map(s=>resample(s.points));
const templates=VOCABULARY.map(label=>{const strokes=glyphStrokes(label);return {label,shape:normalize(strokes).strokes.map(s=>resample(s.points))};});
const distance=(a:XY,b:XY)=>Math.hypot(a.x-b.x,a.y-b.y);
function directed(a:XY[],b:XY[]):number{return a.reduce((sum,p)=>sum+Math.min(...b.map(q=>distance(p,q))),0)/a.length;}
function cloud(a:Shape,b:Shape):number{
 const aa=a.flat(),bb=b.flat();return (directed(aa,bb)+directed(bb,aa))/2+Math.abs(a.length-b.length)*.035;
}
function ordered(a:Shape,b:Shape):number{
 if(a.length!==b.length)return cloud(a,b)+.18*Math.abs(a.length-b.length);
 const pair=(p:XY[],q:XY[])=>Math.min(p.reduce((n,x,i)=>n+distance(x,q[i]),0),p.reduce((n,x,i)=>n+distance(x,q[q.length-1-i]),0))/p.length;
 const direct=a.reduce((s,p,i)=>s+pair(p,b[i]),0)/a.length;
 const reversed=a.reduce((s,p,i)=>s+pair(p,b[b.length-1-i]),0)/a.length;
 return Math.min(direct,reversed+.015);
}
export type GroupPrediction={group:Group;alternatives:SymbolCandidate[];distance:number;margin:number};
export type Inspection={recognition:Recognition;groups:GroupPrediction[];warnings:string[];milliseconds:number};
export function inspect(row:InkRow,adapter:AdapterId):Inspection{
 const start=performance.now(),version='m1r-'+adapter+'-v1';
 const unsupported=(warnings:string[]):Inspection=>({recognition:{rowId:row.id,revision:row.revision,modelVersion:version,status:'unsupported',candidates:[]},groups:[],warnings,milliseconds:performance.now()-start});
 if(row.strokes.length>128||row.strokes.reduce((n,s)=>n+s.points.length,0)>20000)return unsupported(['Row exceeds experimental processing limits']);
 const segmentation=segment(row);
 if(!segmentation.groups.length)return unsupported(['Empty row']);
 const metric=adapter==='ordered'?ordered:cloud;
 const groups:GroupPrediction[]=segmentation.groups.map(group=>{
   const a=shape(group),scores=templates.map(t=>({label:t.label,d:metric(a,t.shape)})).sort((x,y)=>x.d-y.d);
   return {group,distance:scores[0].d,margin:scores[1].d-scores[0].d,alternatives:scores.slice(0,3).map(s=>({text:s.label,score:Math.max(0,1-s.d),anchor:{rowId:row.id,strokeIds:group.strokes.map(s=>s.id),bounds:group.bounds}}))};
 });
 // Beam of three row candidates; score is a similarity heuristic, NOT a probability.
 let beam:Transcript[]=[{text:'',score:0,symbols:[]}];
 for(const group of groups)beam=beam.flatMap(b=>group.alternatives.map(a=>({text:b.text+a.text,score:b.score+a.score,symbols:[...b.symbols,a]}))).sort((a,b)=>b.score-a.score).slice(0,3);
 beam=beam.map(b=>({...b,score:b.score/groups.length}));
 const warnings=[...segmentation.warnings];
 if(groups.some(g=>g.distance>.19||g.margin<.025))warnings.push('Low similarity or small candidate margin');
 if(!/^[0-9x()+\-/=]+$/.test(beam[0].text)||[...beam[0].text].filter(c=>c==='=').length!==1)warnings.push('Not a complete single-equality row (heuristic)');
 const status=segmentation.warnings.some(w=>w.includes('fraction'))?'unsupported':warnings.length?'ambiguous':'recognized';
 return {recognition:{rowId:row.id,revision:row.revision,modelVersion:version,status,candidates:beam},groups,warnings,milliseconds:performance.now()-start};
}
export class TemplateRecognizer implements Recognizer{
 private readonly adapter:AdapterId;
 constructor(adapter:AdapterId){this.adapter=adapter;}
 async recognize(row:InkRow,signal?:AbortSignal):Promise<Recognition>{
   if(signal?.aborted)throw new Error('Recognition cancelled');
   return inspect(row,this.adapter).recognition;
 }
}
