import React,{useEffect,useMemo,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import type {InkRow,Stroke} from '../../../packages/contracts/src/index.ts';
import {strokePath} from '../../../packages/digital-ink/src/index.ts';
import {ADAPTERS,inspect,normalize,demoCases,type AdapterId,type LabCase} from '../../../packages/recognition/src/index.ts';
import {benchmark} from '../../../packages/recognition/src/benchmark.ts';
import {parseSamples,exportDataset,MAX_FILE,MAX_CASES} from '../../../packages/recognition/src/samples.ts';
import {MarkingInspector} from './marking-inspector.tsx';
import {TransformationInspector} from './transformation-inspector.tsx';
import {MathInspector} from './math-inspector.tsx';
import './style.css';

const colors=['#326b9c','#ae6842','#577e47','#9662a1','#21827c','#ac4569'];
const pct=(n:number|null)=>n===null?'—':(100*n).toFixed(1)+'%';
const ms=(n:number|null)=>n===null?'—':n.toFixed(2)+' ms';
function Ink({stroke,color='#233d34'}:{stroke:Stroke;color?:string}){
 return stroke.points.length===1?<circle cx={stroke.points[0].x} cy={stroke.points[0].y} r="2.6" fill={color}/>:<path d={strokePath(stroke)} fill="none" stroke={color} strokeWidth="2.7" strokeLinecap="round" strokeLinejoin="round"/>;
}
function App(){
 const [cases,setCases]=useState<LabCase[]>(()=>demoCases());
 const [selected,setSelected]=useState(0),[adapter,setAdapter]=useState<AdapterId>('cloud');
 const [showGroups,setShowGroups]=useState(true),[replay,setReplay]=useState<number|null>(null),[playing,setPlaying]=useState(false);
 const [chosen,setChosen]=useState<string[]>([]),[symbol,setSymbol]=useState(''),[notice,setNotice]=useState('');
 const [scope,setScope]=useState<'synthetic'|'local'>('synthetic');
 const [results,setResults]=useState<ReturnType<typeof benchmark>[]|null>(null);
 const fileRef=useRef<HTMLInputElement>(null),serial=useRef(0);
 const current=cases[selected];
 const result=useMemo(()=>inspect(current.row,adapter),[current.row,adapter]);
 const normalized=useMemo(()=>normalize(current.row.strokes),[current.row]);
 useEffect(()=>{if(!playing)return;const t=window.setInterval(()=>setReplay(n=>Math.min((n??0)+1,current.row.strokes.length)),220);return()=>clearInterval(t);},[playing,current]);
 useEffect(()=>{if(replay===current.row.strokes.length)setPlaying(false);},[replay,current]);
 function select(i:number){setSelected(i);setReplay(null);setPlaying(false);setChosen([]);setSymbol('');}
 function update(patch:Partial<LabCase>){setCases(old=>old.map((c,i)=>i===selected?{...c,...patch}:c));setResults(null);}
 async function load(files:FileList){
   try{
     const added:LabCase[]=[];
     for(const file of Array.from(files)){
       if(file.size>MAX_FILE)throw new Error('File exceeds 16 MiB.');
       added.push(...parseSamples(await file.text()).map(c=>({...c,id:'local-'+(++serial.current)})));
       if(added.length+cases.length>MAX_CASES)throw new Error('Lab limit: 250 rows. Clear samples first.');
     }
     if(!added.length)throw new Error('No nonempty rows found.');
     setCases(old=>[...old,...added]);select(cases.length);setScope('local');setResults(null);setNotice(added.length+' rows imported locally. Label what was actually written, including mistakes.');
   }catch(e){setNotice(e instanceof Error?e.message:'Import failed');}
 }
 function labelGroup(){
   if(!chosen.length||!symbol.trim())return;
   if(current.symbols.some(s=>s.strokeIds.some(id=>chosen.includes(id)))){setNotice('A selected stroke already has a label. Remove its old label first.');return;}
   update({symbols:[...current.symbols,{label:symbol.trim(),strokeIds:chosen}]});setChosen([]);setSymbol('');
 }
 function download(){
   try{const local=cases.filter(c=>c.source==='local');if(!local.length)throw new Error('Import local samples before exporting labels.');
     const blob=new Blob([exportDataset(local)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='algebra-recognition-dataset.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);setNotice('Local dataset exported. Keep private; do not commit student work.');
   }catch(e){setNotice(e instanceof Error?e.message:'Export failed');}
 }
 const activeCases=cases.filter(c=>c.source===scope);
 const visible=replay===null?current.row.strokes:current.row.strokes.slice(0,replay);
 return <div className="lab"><header><div><span className="eyebrow">ALGEBRA EVERYDAY / M1.R</span><h1>Recognition laboratory</h1><p>Inspect the ink. Test the recogniser. Measure the errors.</p></div><nav><a href={import.meta.env.BASE_URL}>Student practice</a><a href={import.meta.env.BASE_URL+'teacher/'}>Teacher</a></nav></header>
 <div className="warning">Experimental only · No mathematical marking · Similarity scores are not calibrated probabilities. All processing is on this device; imported samples and labels are held in memory until export.</div>
 <section className="importbar"><div><strong>{cases.length} rows loaded</strong><small> {cases.filter(c=>c.source==='local').length} local · {cases.filter(c=>c.source==='synthetic').length} synthetic</small></div><button onClick={()=>fileRef.current?.click()}>Import ink JSON / dataset</button><input ref={fileRef} type="file" multiple accept=".json,application/json" hidden onChange={e=>{if(e.target.files?.length)void load(e.target.files);e.target.value='';}}/><button onClick={download}>Export labelled dataset</button><button onClick={()=>{if(confirm('Remove imported samples and unsaved labels from this lab?')){setCases(demoCases());select(0);setScope('synthetic');setResults(null);}}}>Reset to demos</button></section>
 <div role="status" className="notice">{notice}</div>
 <div className="layout"><aside><h2>Samples</h2><p>Choose a single working row.</p><div className="samplelist">{cases.map((c,i)=><button key={c.id} className={selected===i?'active':''} onClick={()=>select(i)}><span>{c.source==='synthetic'?'Demo':'Local'} {i+1}</span><small>{c.truth??'Unlabelled'} · {c.row.strokes.length} strokes</small></button>)}</div></aside>
 <main><section className="card"><div className="heading"><h2>1 · Original ink</h2><label><input type="checkbox" checked={showGroups} onChange={e=>setShowGroups(e.target.checked)}/> Segmentation overlay</label></div>
 <svg data-testid="original-ink" className="ink" viewBox={'0 0 '+current.row.width+' '+current.row.height}>
 {visible.map(s=><Ink key={s.id} stroke={s} color={chosen.includes(s.id)?'#d58223':undefined}/>)}
 {showGroups&&replay===null&&result.groups.map((g,i)=><g key={i}><rect x={g.group.bounds.x-4} y={g.group.bounds.y-4} width={g.group.bounds.width+8} height={g.group.bounds.height+8} fill="none" stroke={colors[i%colors.length]} strokeWidth="1.4" strokeDasharray="4 3"/><text x={g.group.bounds.x} y={Math.max(10,g.group.bounds.y-7)} fontSize="12" fill={colors[i%colors.length]}>{i+1}: {g.alternatives[0].text}</text></g>)}</svg>
 <div className="controls"><button onClick={()=>{setReplay(0);setPlaying(true);}}>Replay strokes</button><button onClick={()=>setPlaying(false)}>Pause</button><button onClick={()=>{setPlaying(false);setReplay(null);}}>Show all</button><input aria-label="Replay stroke count" type="range" min="0" max={current.row.strokes.length} value={replay??current.row.strokes.length} onChange={e=>{setPlaying(false);setReplay(Number(e.target.value));}}/><small>{visible.length}/{current.row.strokes.length}</small></div></section>
 <section className="card"><h2>2 · Normalisation</h2><p>Translation and isotropic scale; original stroke IDs and inverse transform retained.</p><div className="normal"><svg viewBox="-0.58 -0.58 1.16 1.16"><rect x="-.5" y="-.5" width="1" height="1" stroke="#b8c6be" fill="none" strokeWidth=".006"/>{normalized.strokes.map((s,i)=><polyline key={s.id} points={s.points.map(p=>p.x+','+p.y).join(' ')} fill="none" stroke={colors[i%colors.length]} strokeWidth=".009" strokeLinecap="round"/>)}</svg><div><strong>Original bounds</strong><p>{normalized.bounds.width.toFixed(1)} × {normalized.bounds.height.toFixed(1)}</p><strong>Scale</strong><p>{normalized.scale.toFixed(2)}</p></div></div></section>
 <section className="card"><div className="heading"><h2>3 · Recognition</h2><label>Adapter <select aria-label="Recognition adapter" value={adapter} onChange={e=>setAdapter(e.target.value as AdapterId)}>{ADAPTERS.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label></div><p>{ADAPTERS.find(a=>a.id===adapter)?.description}</p>
 <div className="prediction"><div><small>TOP TRANSCRIPT</small><strong data-testid="prediction">{result.recognition.candidates[0]?.text??'—'}</strong></div><div><small>STATUS</small><strong>{result.recognition.status}</strong></div><div><small>CPU TIME</small><strong>{ms(result.milliseconds)}</strong></div></div>
 {result.warnings.map(w=><p className="warntext" key={w}>{w}</p>)}
 <p>Row alternatives: {result.recognition.candidates.map(c=>c.text+' ('+c.score.toFixed(2)+')').join(' · ')||'none'}</p>
 <div className="tablewrap"><table><thead><tr><th>Group</th><th>Strokes</th><th>Top 3 (similarity)</th><th>Margin</th><th>Label</th></tr></thead><tbody>{result.groups.map((g,i)=><tr key={i}><td style={{color:colors[i%colors.length]}}>{i+1}</td><td>{g.group.strokes.map(s=>s.id).join(', ')}</td><td>{g.alternatives.map(a=>a.text+' '+a.score.toFixed(2)).join(' · ')}</td><td>{g.margin.toFixed(3)}</td><td><button onClick={()=>{setChosen(g.group.strokes.map(s=>s.id));setSymbol('');}}>Select</button></td></tr>)}</tbody></table></div></section>
 <section className="card"><h2>4 · Ground truth</h2><p>Enter exactly what was written, not the correct mathematical answer. Label stroke groups independently of the recogniser when segmentation is wrong.</p><label className="label">Row transcription<input aria-label="Row transcription" value={current.truth??''} maxLength={256} onChange={e=>update({truth:e.target.value||null})}/></label><label className="label">Optional anonymous writer code<input value={current.writer??''} maxLength={40} placeholder="e.g. adult-01 (no names)" onChange={e=>update({writer:e.target.value||undefined})}/></label>
 <div className="strokechoices">{current.row.strokes.map((s,i)=><label key={s.id}><input type="checkbox" checked={chosen.includes(s.id)} onChange={e=>setChosen(old=>e.target.checked?[...old,s.id]:old.filter(x=>x!==s.id))}/> Stroke {i+1}</label>)}</div>
 <div className="controls"><input aria-label="Symbol label" placeholder="Symbol" maxLength={8} value={symbol} onChange={e=>setSymbol(e.target.value)}/><button onClick={labelGroup} disabled={!chosen.length||!symbol.trim()}>Add symbol label</button></div><div className="labels">{current.symbols.map((s,i)=><span key={i}>{s.label} · {s.strokeIds.length} stroke(s) <button aria-label={'Remove symbol label '+(i+1)} onClick={()=>update({symbols:current.symbols.filter((_,j)=>j!==i)})}>×</button></span>)}</div></section>
 <section className="card"><div className="heading"><h2>5 · Compare adapters</h2><select aria-label="Benchmark data" value={scope} onChange={e=>{setScope(e.target.value as 'synthetic'|'local');setResults(null);}}><option value="synthetic">Synthetic demos</option><option value="local">Local labelled rows</option></select></div><p>{scope==='synthetic'?'Perturbed versions of the same hand-authored templates. Smoke test only, not independent handwriting accuracy.':'Only labelled local rows; no automatic writer-disjoint split. Keep evaluation writers separate from future training.'}</p><button className="primary" onClick={()=>setResults(ADAPTERS.map(a=>benchmark(activeCases,a.id)))}>Run benchmark</button>
 {results&&<><div className="tablewrap"><table data-testid="benchmark"><thead><tr><th>Metric</th>{results.map(r=><th key={r.adapter}>{r.adapter}</th>)}</tr></thead><tbody>{[['Labelled rows',...results.map(r=>r.count)],['Exact row accuracy',...results.map(r=>pct(r.exactRate))],['Character error rate',...results.map(r=>pct(r.characterErrorRate))],['Accepted coverage',...results.map(r=>pct(r.coverage))],['Wrong among accepted',...results.map(r=>pct(r.selectiveError))],['Group recall',...results.map(r=>pct(r.groupRecall))],['Group precision',...results.map(r=>pct(r.groupPrecision))],['Aligned symbol accuracy',...results.map(r=>pct(r.alignedSymbolAccuracy))],['P95 CPU time',...results.map(r=>ms(r.p95Ms))]].map(([name,...values])=><tr key={name}><th>{name}</th>{values.map((v,i)=><td key={i}>{v}</td>)}</tr>)}</tbody></table></div><details><summary>Per-row results</summary>{results.map(r=><div key={r.adapter}><h3>{r.adapter}</h3>{r.details.map(d=><p key={d.id}>{d.truth} → {d.prediction||'—'} · {d.status} · {d.exact?'exact':'different'}</p>)}</div>)}</details></>}
 </section><MathInspector suggestion={result.recognition.candidates[0]?.text??''}/><TransformationInspector suggestion={result.recognition.candidates[0]?.text??''}/><MarkingInspector suggestion={result.recognition.candidates[0]?.text??''}/></main></div></div>;
}
createRoot(document.getElementById('root')!).render(<App/>);
