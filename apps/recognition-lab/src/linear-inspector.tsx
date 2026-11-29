import React,{useState} from 'react';
import {mathParser} from '../../../packages/math-parser/src/index.ts';
import {linearEngine,formatLinear,formatSolution,type EquationAnalysis} from '../../../packages/math-engine/src/linear.ts';
import {generateLinearQuestion,FAMILIES,DEFAULT_CONFIG,type GeneratorConfig} from '../../../packages/question-generator/src/configurable.ts';
import {formatRational} from '../../../packages/math-engine/src/index.ts';
export function analyzeText(text:string){
 const parsed=mathParser.parseEquation(text);return parsed.ok?linearEngine.analyze(parsed.ast):parsed;
}
function EquationDetails({analysis}:{analysis:ReturnType<typeof analyzeText>}){
 if(!analysis.ok)return <p className="warntext">{analysis.issue.code}: {analysis.issue.message} [{analysis.issue.span.start}, {analysis.issue.span.end})</p>;
 return <dl className="linear-details"><dt>Left side</dt><dd>{formatLinear(analysis.left)}</dd><dt>Right side</dt><dd>{formatLinear(analysis.right)}</dd><dt>Difference (LHS − RHS)</dt><dd>{formatLinear(analysis.difference)} = 0</dd><dt>Canonical equation</dt><dd>{formatLinear(analysis.canonical)} = 0</dd><dt>Solution set</dt><dd><strong>{formatSolution(analysis.solution)}</strong> <small>({analysis.solution.kind})</small></dd></dl>;
}
export function LinearInspector({text,setText}:{text:string;setText:(text:string)=>void}){
 const [comparison,setComparison]=useState('x=4'),[config,setConfig]=useState<GeneratorConfig>(DEFAULT_CONFIG);
 const [seed,setSeed]=useState(42),[index,setIndex]=useState(0);
 const a=analyzeText(text),b=analyzeText(comparison);
 const equivalence=a.ok&&b.ok?linearEngine.compare(a,b).kind:'undetermined';
 const question=generateLinearQuestion(seed,index,config);
 return <>
 <div className="linear-panel"><h3>Exact linear analysis</h3><div data-testid="linear-analysis"><EquationDetails analysis={a}/></div>
 <label className="label">Compare with another equation<input aria-label="Compare equation" value={comparison} maxLength={256} onChange={e=>setComparison(e.target.value)}/></label>
 <div data-testid="comparison-analysis"><EquationDetails analysis={b}/></div>
 <p data-testid="equivalence"><strong>{equivalence==='equivalent'?'Equivalent — same solution set':equivalence==='not-equivalent'?'Not equivalent — different solution sets':'Undetermined — unsupported or incomplete equation'}</strong></p><p>Equivalence alone does not demonstrate a valid method or earn method marks. Both equations must belong to the supported domain.</p></div>
 <div className="linear-panel"><h3>Configurable question generator</h3><div className="generator-controls">
 <label className="label">Family<select aria-label="Question family" value={config.family} onChange={e=>{setConfig({...config,family:e.target.value as GeneratorConfig['family']});setIndex(0);}}><option value="mixed">Mixed</option>{FAMILIES.map(f=><option key={f} value={f}>{f.replace('linear-','')}</option>)}</select></label>
 <label className="label">Difficulty<select value={config.difficulty} onChange={e=>{setConfig({...config,difficulty:e.target.value as GeneratorConfig['difficulty']});setIndex(0);}}><option>easy</option><option>medium</option><option>hard</option></select></label>
 <label className="label">Solution type<select value={config.solutionMode} onChange={e=>{setConfig({...config,solutionMode:e.target.value as GeneratorConfig['solutionMode']});setIndex(0);}}><option>mixed</option><option>integer</option><option>rational</option></select></label>
 <label className="label">Seed<input aria-label="Generator seed" type="number" min="0" max="4294967295" value={seed} onChange={e=>{const n=Number(e.target.value);if(Number.isSafeInteger(n)&&n>=0&&n<=4294967295){setSeed(n);setIndex(0);}}}/></label></div>
 <p className="generated" data-testid="generated-question">{question.prompt}</p><p>Expected solution: <strong data-testid="generated-solution">{formatRational(question.solution)}</strong> · Question {index+1} · {question.version}</p>
 <p>Skills: {question.skills.join(' · ')}. Planned rubric: {question.maxMarks} marks (not yet assessed).</p>
 <div className="controls"><button disabled={index===0} onClick={()=>setIndex(i=>i-1)}>Previous generated question</button><button onClick={()=>setIndex(i=>i+1)}>Next generated question</button><button onClick={()=>setText(question.prompt)}>Analyze generated question</button></div>
 <p>Experimental generator only. Existing student questions and saved drafts retain their original generator version.</p></div>
 </>;
}
