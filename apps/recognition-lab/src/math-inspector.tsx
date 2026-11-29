import React,{useState} from 'react';
import {mathParser,type Expr} from '../../../packages/math-parser/src/index.ts';
import {evaluateConstant} from '../../../packages/math-engine/src/evaluate.ts';
import {LinearInspector} from './linear-inspector.tsx';
import {linearEngine,formatLinear} from '../../../packages/math-engine/src/linear.ts';
import {formatRational} from '../../../packages/math-engine/src/index.ts';
function Tree({expr}:{expr:Expr}){
 const label=expr.kind==='literal'?expr.raw+' → '+formatRational(expr.value):expr.kind==='variable'?'x':expr.kind==='group'?'(group)':expr.kind==='unary'?'unary '+expr.op:expr.op+(expr.implicit?' (implicit)':'');
 const children=expr.kind==='group'?[expr.expression]:expr.kind==='unary'?[expr.operand]:expr.kind==='binary'?[expr.left,expr.right]:[];
 return <li><strong>{label}</strong> <small>[{expr.span.start}, {expr.span.end})</small>{children.length>0&&<ul>{children.map((c,i)=><Tree key={i} expr={c}/>)}</ul>}</li>;
}
function Constant({expr}:{expr:Expr}){
 const value=evaluateConstant(expr);return <p>{value.ok?'Exact value: '+formatRational(value.value):value.code==='variable'?'Contains a variable':value.message}</p>;
}
function ExpressionLinear({expr}:{expr:Expr}){const a=linearEngine.reduce(expr);return <p>{a.ok?'Linear form: '+formatLinear(a.form):a.issue.code+': '+a.issue.message}</p>;}
export function MathInspector({suggestion}:{suggestion:string}){
 const [text,setText]=useState('2(x+3)=14'),[mode,setMode]=useState<'equation'|'expression'>('equation');
 const result=mode==='equation'?mathParser.parseEquation(text):mathParser.parseExpression(text);
 return <section className="card"><h2>6 · Mathematics inspector (M2.1b)</h2><p>Test mathematical parsing independently of recognition. Exact linear equation analysis, no automatic marking. Source spans use zero-based character offsets.</p>
 <div className="controls"><select aria-label="Math input type" value={mode} onChange={e=>setMode(e.target.value as typeof mode)}><option value="equation">Equation</option><option value="expression">Expression</option></select><button onClick={()=>{setMode('equation');setText(suggestion);}}>Use top recognition candidate</button></div>
 <label className="label">Mathematical input<input aria-label="Mathematical input" value={text} maxLength={256} onChange={e=>setText(e.target.value)}/></label>
 <div data-testid="math-result">{result.ok?<><p><strong>Parsed successfully</strong> · {result.parserVersion}</p><p>Tokens: {result.tokens.map(t=>t.implicit?'[×]':t.text).join(' ')}</p>{result.ast.kind==='equation'?<div className="math-columns"><div><strong>Left side</strong><ul><Tree expr={result.ast.left}/></ul><Constant expr={result.ast.left}/></div><div><strong>Right side</strong><ul><Tree expr={result.ast.right}/></ul><Constant expr={result.ast.right}/></div></div>:<><ul><Tree expr={result.ast}/></ul><Constant expr={result.ast}/><ExpressionLinear expr={result.ast}/></>}</>:<p className="warntext">{result.issue.code}: {result.issue.message} [{result.issue.span.start}, {result.issue.span.end})</p>}</div>
 {mode==='equation'&&<LinearInspector text={text} setText={setText}/>}
 </section>;
}
