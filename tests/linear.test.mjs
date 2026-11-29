import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mathParser} from '../packages/math-parser/src/index.ts';
import {linearEngine,formatLinear,formatSolution} from '../packages/math-engine/src/linear.ts';
import {rational,formatRational} from '../packages/math-engine/src/index.ts';
import {questionFor,generateLinearQuestion,FAMILIES} from '../packages/question-generator/src/index.ts';
const parse=text=>{const p=mathParser.parseEquation(text);assert.equal(p.ok,true,JSON.stringify(p));return p.ast;};
const analyze=text=>linearEngine.analyze(parse(text));
const valid=text=>{const r=analyze(text);assert.equal(r.ok,true,JSON.stringify(r));return r;};
const pair=f=>[formatRational(f.a),formatRational(f.b)];
test('exact affine reduction preserves both sides and normalized canonical form',()=>{
 const r=valid('2(x+3)=14');
 assert.deepEqual(pair(r.left),['2','6']);assert.deepEqual(pair(r.right),['0','14']);
 assert.deepEqual(pair(r.difference),['2','-8']);assert.deepEqual(pair(r.canonical),['1','-4']);
 assert.equal(formatSolution(r.solution),'x = 4');
 assert.equal(formatLinear(r.difference),'2x - 8');
 const s=valid('-(2x-3)/4 + 0.1x=7/3');
 assert.deepEqual(pair(s.left),['-2/5','3/4']);assert.equal(formatSolution(s.solution),'x = -95/24');
});
test('unique solutions, identities and contradictions are distinct',()=>{
 for(const [text,expected] of [['3x=22','22/3'],['4=2x','2'],['-2x=-8','4'],['x=0','0'],['0.1x=0.3','3'],['x/(-2)=3','-6'],['(x-x)x+2x=6','3']]){
  const r=valid(text);assert.equal(r.solution.kind,'unique');assert.equal(formatRational(r.solution.value),expected,text);
 }
 for(const text of ['x=x','2(x+3)=2x+6','0=0']){const r=valid(text);assert.equal(r.solution.kind,'identity');assert.deepEqual(pair(r.canonical),['0','0']);}
 for(const text of ['x=x+1','2=5','0=-9']){const r=valid(text);assert.equal(r.solution.kind,'contradiction');assert.deepEqual(pair(r.canonical),['0','1']);}
});
test('domain diagnostics point to source and never silently cancel undefined operations',()=>{
 for(const [text,code,fragment] of [['x/x=1','variable-denominator','x'],['1/(x-x+2)=1','variable-denominator','(x-x+2)'],['x/(x-x)=0','division-by-zero','(x-x)'],['2/(3-3)=1','division-by-zero','(3-3)'],['0*(1/0)=0','division-by-zero','0'],['x(x+1)=2','nonlinear-product','x(x+1)'],['x*x-x*x=0','nonlinear-product','x*x']]){
  const r=analyze(text);assert.equal(r.ok,false,text);assert.equal(r.issue.code,code,text);assert.equal(text.slice(r.issue.span.start,r.issue.span.end),fragment,text);
 }
 const r=analyze('1=1/(2-2)');assert.equal(r.ok,false);assert.equal(r.side,'right');
});
test('solution-set equivalence includes reversed/scaled equations, degeneracy and unknown domain',()=>{
 for(const [a,b] of [['2(x+3)=14','4=x'],['2x=4','-3x=-6'],['x=x','0=0'],['x=x+1','2=5'],['3x=22','x=22/3']])assert.equal(linearEngine.compare(valid(a),valid(b)).kind,'equivalent');
 for(const [a,b] of [['3x=12','3x=22'],['x=x','x=0'],['0=1','0=0']])assert.equal(linearEngine.compare(valid(a),valid(b)).kind,'not-equivalent');
 assert.equal(linearEngine.compare(valid('x=1'),analyze('x/x=1')).kind,'undetermined');
 assert.equal(linearEngine.equalForms(valid('2x+1=3').left,valid('x+x+1=3').left),true);
});
test('exact large integers and fractional coefficients',()=>{
 const r=valid('9007199254740993123456789x=9007199254740993123456790');
 assert.equal(formatRational(r.solution.value),'9007199254740993123456790/9007199254740993123456789');
 assert.equal(formatSolution(valid('(2/3)x+1/7=5/7').solution),'x = 6/7');
});
test('configurable generator exact and reproducible across seven families and all settings',()=>{
 const ids=new Set();
 for(const family of [...FAMILIES,'mixed'])for(const difficulty of ['easy','medium','hard'])for(const solutionMode of ['integer','rational','mixed'])for(let i=0;i<20;i++){
  const config={family,difficulty,solutionMode},q=generateLinearQuestion(42,i,config);
  assert.deepEqual(q,generateLinearQuestion(42,i,config));assert.ok(!ids.has(q.id));ids.add(q.id);
  if(family!=='mixed')assert.equal(q.family,family);assert.equal(q.version,'m2.1b-v1');
  const r=valid(q.prompt);assert.equal(r.solution.kind,'unique',q.prompt);assert.ok(rational.equal(r.solution.value,q.solution),q.prompt);
  if(solutionMode==='integer')assert.equal(q.solution.denominator,'1');
  if(solutionMode==='rational')assert.notEqual(q.solution.denominator,'1');
 }
 assert.throws(()=>generateLinearQuestion(42,-1));assert.throws(()=>generateLinearQuestion(42,0,{family:'unknown',difficulty:'easy',solutionMode:'integer'}));
});
test('legacy question stream still uses original version, identity and exact solution',()=>{
 for(const mode of ['mixed','one-step','two-step'])for(let index=0;index<100;index++){
  const q=questionFor(20261129,index,mode);assert.equal(q.version,'m1.1-v1');assert.equal(q.id,'q-20261129-'+mode+'-'+index);
  assert.ok(rational.equal(valid(q.prompt).solution.value,q.solution));
 }
});
