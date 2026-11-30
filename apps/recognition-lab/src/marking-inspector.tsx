import React,{useState} from 'react';
import {markingEngine,questionFromPrompt,type MarkingRow} from '../../../packages/marking-engine/src/index.ts';
const examples=[
 {label:'Correct two-step',prompt:'2x+3=7',rows:'2x=4\nx=2'},
 {label:'Error carried forward',prompt:'2x+3=7',rows:'2x=10\nx=5'},
 {label:'Answer only',prompt:'2x+3=7',rows:'x=2'},
 {label:'Combined method',prompt:'2x+3=7',rows:'x=(7-3)/2'},
 {label:'Correct method, wrong final answer',prompt:'2x+3=7',rows:'2x=4\nx=4'},
 {label:'Reversed sides and repeats',prompt:'2x+3=7',rows:'4=2x\n4=2x\n2=x'},
 {label:'One-step explicit method',prompt:'3x=12',rows:'x=12/3'},
 {label:'Division first',prompt:'2x+3=7',rows:'x+3/2=7/2\nx=2'},
 {label:'Uncertain transcription',prompt:'2x+3=7',rows:'2x=4\nx=2',uncertain:[1]},
 {label:'Unsupported working',prompt:'2x+3=7',rows:'x/x=1\nx=2'},
 {label:'Future question family',prompt:'2(x+3)=14',rows:'2x+6=14\n2x=8\nx=4'},
];
export function MarkingInspector({suggestion}:{suggestion:string}){
 const [prompt,setPrompt]=useState(examples[0].prompt),[working,setWorking]=useState(examples[0].rows),[uncertain,setUncertain]=useState<number[]>([]);
 const allLines=working===''?[]:working.split('\n');
 const tooMany=allLines.length>30;
 const lines=allLines.slice(0,30);
 const rows:MarkingRow[]=lines.map((text,i)=>({id:'row-'+(i+1),text,state:uncertain.includes(i)?'ambiguous':'confirmed'}));
 const question=questionFromPrompt(prompt);
 const result=question&&!tooMany?markingEngine.mark(question,rows):null;
 return <section className="card"><h2>8 · Marking laboratory (M2.2b)</h2>
 <p>Development-only marking for supported one-step and two-step equations. Text is treated as confirmed unless you flag uncertainty. No marks are assigned to uncertain working. Student practice remains unmarked.</p>
 <label className="label">Example pathway<select aria-label="Marking example" defaultValue="0" onChange={e=>{const ex=examples[Number(e.target.value)];setPrompt(ex.prompt);setWorking(ex.rows);setUncertain(ex.uncertain??[]);}}>{examples.map((ex,i)=><option key={i} value={i}>{ex.label}</option>)}</select></label>
 <label className="label">Original question<input aria-label="Marking question" value={prompt} maxLength={256} onChange={e=>setPrompt(e.target.value)}/></label>
 <label className="label">Working (one equation per row)<textarea aria-label="Marking working" value={working} maxLength={7709} rows={5} onChange={e=>{const next=e.target.value;setWorking(next);if(uncertain.length)setUncertain(next===''?[]:next.split('\n').slice(0,30).map((_,i)=>i));}}/></label>
 <button disabled={lines.length>=30||!suggestion} onClick={()=>{setUncertain(old=>[...old,lines.length]);setWorking(w=>w?w+'\n'+suggestion:suggestion);}}>Append recognition candidate (unconfirmed)</button>
 {rows.length>0&&<div className="strokechoices">{rows.map((r,i)=><label key={r.id}><input type="checkbox" checked={uncertain.includes(i)} onChange={e=>setUncertain(old=>e.target.checked?[...old,i]:old.filter(n=>n!==i))}/> Row {i+1} uncertain</label>)}</div>}
 <p>Maximum 30 rows; longer work is not graded. Editing a sequence containing uncertain rows requires reconfirmation of the edited sequence. Empty attempt earns zero; blank rows inside working require clarification. Appended recognition candidates are uncertain until explicitly confirmed.</p>
 {tooMany?<div data-testid="marking-result" className="transition undetermined"><strong>Pending / ungraded</strong><p>Reduce working to at most 30 rows before marking.</p></div>:!result?<div data-testid="marking-result" className="transition undetermined"><strong>Unsupported question</strong><p>Use a supported one-step or two-step question; brackets and variables on both sides are future rubrics.</p></div>:<div data-testid="marking-result" className={'transition '+(result.status==='graded'?'valid':'undetermined')}>
 <div className="heading"><div><small>{result.rubricId} · {result.rubricVersion}</small><h3 data-testid="marking-score">{result.marks===null?'Pending / ungraded':result.marks+' / '+result.maxMarks}</h3></div><strong>{result.status}</strong></div>
 <div className="tablewrap"><table><thead><tr><th>Criterion</th><th>Evidence / decision</th><th>Marks</th></tr></thead><tbody>{result.criteria.map(c=><tr key={c.id} data-testid={'criterion-'+c.id}><td><strong>{c.id}</strong> {c.description}</td><td>{c.message}{c.ecf&&<strong> ECF</strong>}{c.evidence.map((ev,i)=><small key={i} className="criterion-evidence"> {ev.rowId}: <mark>{rows.find(r=>r.id===ev.rowId)?.text.slice(ev.span.start,ev.span.end)}</mark></small>)}</td><td>{c.marks===null?'—':c.marks}/1</td></tr>)}</tbody></table></div>
 <h3>Feedback</h3>{result.feedback.length===0&&<p>No demonstrated working to annotate.</p>}
 {result.feedback.map((fb,i)=><div className="transition-detail" key={i}><strong>{fb.code}</strong> {fb.marks>0&&'+'+fb.marks+(fb.ecf?' (ECF)':'')}<p>{fb.message}</p><div className="evidence-list">{fb.evidence.map((ev,j)=><small key={j}>{ev.rowId}: <mark>{rows.find(r=>r.id===ev.rowId)?.text.slice(ev.span.start,ev.span.end)||'(row)'}</mark></small>)}</div></div>)}
 <p>Engine {result.engineVersion}. Text evidence only in this lab; original ink annotations are available when validated anchors are supplied.</p></div>}
 </section>;
}
