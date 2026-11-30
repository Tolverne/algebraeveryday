import React,{useState} from 'react';
import {transformationEngine,type WorkingRow,type Evidence} from '../../../packages/transformation-engine/src/index.ts';
import {formatSolution} from '../../../packages/math-engine/src/linear.ts';
const examples=[
 {label:'Correct two-step',prompt:'3x+5=17',rows:'3x=12\nx=4'},
 {label:'Error carried forward candidate',prompt:'3x+5=17',rows:'3x=22\nx=22/3'},
 {label:'Answer only',prompt:'2x+3=7',rows:'x=2'},
 {label:'Combined written method',prompt:'2x+3=7',rows:'x=(7-3)/2\nx=2'},
 {label:'Reversed sides and repeated row',prompt:'2x+3=7',rows:'4=2x\n4=2x\n2=x'},
 {label:'Expansion and collection',prompt:'2(x+3)+x=15',rows:'2x+6+x=15\n3x+6=15\n3x=9\nx=3'},
 {label:'Arithmetic slip',prompt:'2x+3=7',rows:'2x=7-3\n2x=5\nx=5/2'},
 {label:'Unsupported row',prompt:'2x+3=7',rows:'x/x=1\nx=2'},
];
function EvidenceView({items,rows}:{items:readonly Evidence[];rows:readonly WorkingRow[]}){
 return <div className="evidence-list">{items.map((e,i)=>{
  const row=rows.find(r=>r.id===e.rowId);
  return <small key={i}>{e.rowId} [{e.span.start},{e.span.end}): <mark>{row?.text.slice(e.span.start,e.span.end)||'(empty)'}</mark> · {e.localization}</small>;
 })}</div>;
}
export function TransformationInspector({suggestion}:{suggestion:string}){
 const [prompt,setPrompt]=useState(examples[0].prompt),[working,setWorking]=useState(examples[0].rows);
 const lines=working.split('\n').slice(0,30);
 const rows:WorkingRow[]=lines.map((text,i)=>({id:'row-'+(i+1),text}));
 const original={id:'question',text:prompt};
 const data=transformationEngine.analyzeSequence(original,rows);
 return <section className="card"><h2>7 · Transformation laboratory (M2.2a)</h2>
 <p>Compare consecutive written equations. Local validity and equivalence to the original question are independent. Diagnostics are possible explanations, not proof of intent or awarded marks.</p>
 <label className="label">Example pathway<select aria-label="Transformation example" defaultValue="0" onChange={e=>{const ex=examples[Number(e.target.value)];setPrompt(ex.prompt);setWorking(ex.rows);}}>{examples.map((ex,i)=><option key={i} value={i}>{ex.label}</option>)}</select></label>
 <label className="label">Original question<input aria-label="Transformation question" value={prompt} maxLength={256} onChange={e=>setPrompt(e.target.value)}/></label>
 <label className="label">Working (one equation per row)<textarea aria-label="Transformation working" value={working} maxLength={7709} rows={5} onChange={e=>setWorking(e.target.value)}/></label>
 <button onClick={()=>setWorking(w=>w? w+'\n'+suggestion:suggestion)} disabled={lines.length>=30||!suggestion}>Append top recognition candidate as text</button>
 <p>Only the first 30 rows are analysed. Blank or unsupported rows block the adjacent comparisons; they are never silently skipped. The recognition candidate is a manual test input, not a trusted transcription.</p>
 <div data-testid="transformation-results" className="transition-list">{data.transitions.map((t,i)=><article className={'transition '+t.status} key={t.toId} data-testid={'transition-'+(i+1)}>
 <div className="heading"><strong>{i===0?'Question':'Row '+i} → Row {i+1}</strong><strong>{t.status==='valid'?'Valid local step':t.status==='invalid'?'Solution set changed':'Undetermined'}</strong></div>
 <p className="transition-equations">{i===0?prompt:lines[i-1]} → {lines[i]||'(blank)'}</p>
 <p>Original question: <strong>{t.originalRelation}</strong>{t.currentSolution&&<> · {formatSolution(t.currentSolution)}</>}</p>
 <small>Orientation: {t.orientation}</small>
 {t.operations.map((o,j)=><div key={j} className="transition-detail"><strong>{o.code}</strong> <small>({o.support})</small><p>{o.message}</p><EvidenceView items={o.evidence} rows={[original,...rows]}/></div>)}
 {t.diagnostics.map((d,j)=><div key={j} className="transition-detail"><strong>{d.code}</strong><p>{d.message}</p><EvidenceView items={d.evidence} rows={[original,...rows]}/></div>)}
 {t.issue&&<div className="transition-detail"><strong>{t.issue.code}</strong><p>{t.issue.message}</p><EvidenceView items={[t.issue.evidence]} rows={[original,...rows]}/></div>}
 </article>)}</div>
 <p>Version: {data.version}. Mark allocation is in section 8; this section shows transition evidence only.</p></section>;
}
