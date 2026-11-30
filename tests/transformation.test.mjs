import {test} from 'node:test';
import assert from 'node:assert/strict';
import {transformationEngine as engine} from '../packages/transformation-engine/src/index.ts';
const row=(text,id='row')=>({id,text});
const compare=(a,b)=>engine.compare(row(a,'previous'),row(b,'current'));
const op=(a,b,code,support)=>{const r=compare(a,b);assert.equal(r.status,'valid',JSON.stringify(r));assert.ok(r.operations.some(o=>o.code===code&&(!support||o.support===support)),JSON.stringify(r));return r;};
const diag=(a,b,code)=>{const r=compare(a,b);assert.equal(r.status,'invalid',JSON.stringify(r));assert.ok(r.diagnostics.some(d=>d.code===code),JSON.stringify(r));return r;};
test('exact local additive and scaling transformations, including signed and rational coefficients',()=>{
 for(const [a,b,code] of [['3x+5=17','3x=12','add-constant'],['3x=12','x=4','scale-both-sides'],['x-5=7','x=12','add-constant'],['-2x=8','x=-4','scale-both-sides'],['(2/3)x=4','x=6','scale-both-sides'],['5x+3=2x+12','3x+3=12','add-variable-term'],['x/3=4','x=12','scale-both-sides']])op(a,b,code,'consistent');
 op('2x+3=7','2x+3-3=7-3','add-constant','explicit');
 op('2x=4','(2x)/2=4/2','scale-both-sides','explicit');
});
test('side-preserving rewrites, repeated lines and swapped orientation',()=>{
 op('2(x+3)+x=15','2x+6+x=15','expand-brackets');
 op('2x+6+x=15','3x+6=15','collect-like-terms');
 op('2x=7-3','2x=4','simplify-arithmetic');
 op('2x=4','2x=4','repeat','explicit');
 op('2x=4','4=2x','swap-sides','explicit');
 assert.equal(op('2x+3=7','4=2x','add-constant').orientation,'swapped');
 assert.equal(op('4=2x','2=x','scale-both-sides').orientation,'as-written');
});
test('answer-only versus explicit combined method and equivalent unexplained jump',()=>{
 op('2x+3=7','x=2','equivalent-unexplained','unexplained');
 op('2x+3=7','x=(7-3)/2','combined-inverse-operations','explicit');
 op('2x-3=7','x=(7+3)/2','combined-inverse-operations','explicit');
 op('2x+3=7','x=4/2','equivalent-unexplained','unexplained');
 op('2x+3=7','(7-3)/2=x','combined-inverse-operations','explicit');
});
test('diagnostics are possible hypotheses and localize changed expressions',()=>{
 diag('3x+5=17','3x=22','wrong-inverse-additive');
 diag('3x+5=17','3x=17','one-sided-operation');
 diag('3x=12','x=9','subtract-instead-of-divide');
 const wrong=diag('3x=12','x=12/2','wrong-divisor');
 const ev=wrong.diagnostics.find(d=>d.code==='wrong-divisor').evidence[0];assert.equal('x=12/2'.slice(ev.span.start,ev.span.end),'2');
 const slip=diag('2x=7-3','2x=5','arithmetic-slip');assert.deepEqual(slip.diagnostics[0].evidence[0].span,{start:3,end:4});
 diag('2x=4','2x=-4','sign-error');
 const other=compare('2x+3=7','5x+6=8');assert.equal(other.status,'invalid');assert.equal(other.operations.length,0);assert.ok(other.diagnostics.length);
});
test('local validity and original correctness are independent across a sequence',()=>{
 const r=engine.analyzeSequence(row('3x+5=17','q'),[row('3x=22','a'),row('x=22/3','b'),row('x=4','c')]);
 assert.deepEqual(r.transitions.map(t=>[t.status,t.originalRelation]),[['invalid','not-equivalent'],['valid','not-equivalent'],['invalid','equivalent']]);
 assert.equal(r.transitions[1].operations[0].code,'scale-both-sides');
});
test('unsupported and blank rows block adjacent comparisons, not later recovery',()=>{
 const r=engine.analyzeSequence(row('2x+3=7','q'),[row('x/x=1','a'),row('2x=4','b'),row('x=2','c'),row('','d'),row('x=2','e')]);
 assert.deepEqual(r.transitions.map(t=>t.status),['undetermined','undetermined','valid','undetermined','undetermined']);
 assert.equal(r.transitions[0].issue.code,'variable-denominator');assert.equal(r.transitions[1].issue.rowId,'a');assert.equal(r.transitions[1].originalRelation,'equivalent');
 assert.equal(compare('2x=4','2x/0=1').issue.code,'division-by-zero');
 assert.equal(compare('2x=4','x(x+1)=2').status,'undetermined');
});
test('degenerate solution sets never imply invented method; changed sets invalid',()=>{
 op('x=x','2=2','equivalent-unexplained','unexplained');
 op('x=x+1','0=2','equivalent-unexplained','unexplained');
 assert.equal(compare('2x=4','0=0').status,'invalid');
 assert.equal(compare('2x=4','0=1').status,'invalid');
});
test('evidence maps exact symbols or falls back to real row anchors, never fabricated ink',()=>{
 const text='x=12/2',anchor={rowId:'current',strokeIds:[...text].map((_,i)=>'s'+i)};
 const transcript={text,score:1,symbols:[...text].map((text,i)=>({text,score:1,anchor:{rowId:'current',strokeIds:['s'+i]}}))};
 const r=engine.compare(row('3x=12','previous'),{id:'current',text,transcript,rowAnchor:anchor});
 const ev=r.diagnostics.find(d=>d.code==='wrong-divisor').evidence[0];
 assert.equal(ev.localization,'symbol');assert.deepEqual(ev.anchors[0].strokeIds,['s5']);
 const bad=engine.compare(row('3x=12','previous'),{id:'current',text,transcript:{...transcript,text:'wrong'},rowAnchor:anchor});
 assert.equal(bad.diagnostics.find(d=>d.code==='wrong-divisor').evidence[0].localization,'row');
 const textOnly=compare('3x=12',text).diagnostics.find(d=>d.code==='wrong-divisor').evidence[0];
 assert.equal(textOnly.localization,'text');assert.deepEqual(textOnly.anchors,[]);
});
