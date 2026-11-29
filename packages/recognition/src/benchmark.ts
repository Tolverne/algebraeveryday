import {inspect,type AdapterId} from './index.ts';
import type {LabCase} from './templates.ts';
export function canonical(text:string){return text.replace(/\s/g,'').replace(/−/g,'-').replace(/×/g,'*').replace(/÷/g,'/');}
export function editDistance(a:string,b:string):number{
 let prev=Array.from({length:b.length+1},(_,i)=>i);
 for(let i=1;i<=a.length;i++){const next=[i];for(let j=1;j<=b.length;j++)next.push(Math.min(prev[j]+1,next[j-1]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1)));prev=next;}return prev[b.length];
}
const key=(ids:readonly string[])=>[...ids].sort().join('|');
export function benchmark(cases:readonly LabCase[],adapter:AdapterId){
 const labeled=cases.filter(c=>c.truth!==null&&canonical(c.truth).length>0);
 let exact=0,accepted=0,acceptedWrong=0,errors=0,characters=0,truthGroups=0,matchedGroups=0,correctSymbols=0,predictedGroups=0;
 const times:number[]=[];
 const details=labeled.map(c=>{
   const r=inspect(c.row,adapter),truth=canonical(c.truth!),prediction=r.recognition.candidates[0]?.text??'';
   const ok=prediction===truth,accept=r.recognition.status==='recognized';
   if(ok)exact++;if(accept){accepted++;if(!ok)acceptedWrong++;}
   errors+=editDistance(truth,prediction);characters+=truth.length;times.push(r.milliseconds);
   if(c.symbols.length&&c.symbols.flatMap(s=>s.strokeIds).length===c.row.strokes.length){
     const expected=new Map(c.symbols.map(s=>[key(s.strokeIds),s.label]));truthGroups+=expected.size;predictedGroups+=r.groups.length;
     for(const g of r.groups){const label=expected.get(key(g.group.strokes.map(s=>s.id)));if(label!==undefined){matchedGroups++;if(label===g.alternatives[0].text)correctSymbols++;}}
   }
   return {id:c.id,truth,prediction,status:r.recognition.status,exact:ok,milliseconds:r.milliseconds};
 });
 const ratio=(n:number,d:number)=>d?n/d:null;times.sort((a,b)=>a-b);
 return {adapter,count:labeled.length,exact,exactRate:ratio(exact,labeled.length),characterErrorRate:ratio(errors,characters),coverage:ratio(accepted,labeled.length),acceptedWrong,selectiveError:ratio(acceptedWrong,accepted),groupRecall:ratio(matchedGroups,truthGroups),groupPrecision:ratio(matchedGroups,predictedGroups),alignedSymbolAccuracy:ratio(correctSymbols,matchedGroups),p95Ms:times.length?times[Math.ceil(times.length*.95)-1]:null,details};
}
