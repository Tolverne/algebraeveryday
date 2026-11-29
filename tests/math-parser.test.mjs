import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mathParser,transcriptSpans,anchorsForSpan} from '../packages/math-parser/src/index.ts';
import {rational,formatRational} from '../packages/math-engine/src/index.ts';
import {evaluateConstant} from '../packages/math-engine/src/evaluate.ts';
function expression(text){const r=mathParser.parseExpression(text);assert.equal(r.ok,true,JSON.stringify(r));return r.ast;}
function equation(text){const r=mathParser.parseEquation(text);assert.equal(r.ok,true,JSON.stringify(r));return r.ast;}
const value=text=>{const r=evaluateConstant(expression(text));assert.equal(r.ok,true,JSON.stringify(r));return formatRational(r.value);};
test('Fraction.js wrapper exact arithmetic, positive denominators and BigInt literals',()=>{
 const a=rational.fromLiteral('0.1'),b=rational.fromLiteral('0.2');
 assert.deepEqual(rational.add(a,b),{numerator:'3',denominator:'10'});
 assert.deepEqual(rational.div(rational.fromLiteral('-2'),rational.fromLiteral('-6')),{numerator:'1',denominator:'3'});
 assert.equal(value('9007199254740993123456789+1'),'9007199254740993123456790');
 assert.equal(value('0.000000000000000000000001'),'1/1000000000000000000000000');
 assert.throws(()=>rational.div(a,rational.fromLiteral('0')),/zero/);
 assert.throws(()=>rational.fromLiteral('NaN'));
});
test('parse preserves grouping, implicit multiplication and original spans',()=>{
 const s=' 2(x+3) = 14 ',a=equation(s);
 assert.equal(a.left.kind,'binary');assert.equal(a.left.op,'*');assert.equal(a.left.implicit,true);
 assert.deepEqual(a.left.operatorSpan,{start:2,end:2});assert.equal(a.left.right.kind,'group');
 assert.equal(s.slice(a.left.right.span.start,a.left.right.span.end),'(x+3)');
 assert.equal(s.slice(a.equalsSpan.start,a.equalsSpan.end),'=');
 assert.equal(a.right.raw,'14');
});
test('unicode operators and exact arithmetic precedence',()=>{
 assert.equal(value('−2 × (3 + 4) ÷ 5'),'-14/5');
 assert.equal(value('1/2+1/3'),'5/6');
 assert.equal(value('2(3+4)'),'14');
 assert.equal(value('6/2(1+2)'),'9');
 assert.equal(value('0.1+0.2'),'3/10');
 assert.equal(value('-(2-7)'),'5');
 assert.equal(value('2--3'),'5');
});
test('valid written equations are retained rather than solved or simplified',()=>{
 for(const s of ['2x=4','4=2x','x=22/3','-2x=8','2(x+3)=14','x=0','x=x','x=x+1','x(x+1)=2','x/0=1','x/x=1'])assert.equal(mathParser.parseEquation(s).ok,true,s);
});
test('malformed, unsafe or out-of-scope grammar is rejected before evaluation',()=>{
 for(const s of ['','x','x=','=x','x==2','x=2=3','2x=(3','x=3)','x=2^2','x=sqrt(4)','x=alert(1)','x=[1]','x=1;2','x=1e3','x=2 3','x=2.3.4','x=2#','x=2,3','x=2/**/3','x='+ '('.repeat(33)+'1'+')'.repeat(33),'x='+ '1'.repeat(257)])assert.equal(mathParser.parseEquation(s).ok,false,s);
});
test('undefined arithmetic returns a diagnostic; variable is not guessed',()=>{
 const a=evaluateConstant(expression('2/(3-3)'));assert.equal(a.ok,false);assert.equal(a.code,'division-by-zero');assert.deepEqual(a.span,{start:2,end:7});
 const b=evaluateConstant(expression('2x+3'));assert.equal(b.ok,false);assert.equal(b.code,'variable');
});
test('anchor mapping is exact or unavailable, including multi-digit source spans',()=>{
 const anchor=id=>({rowId:'r1',strokeIds:[id]});
 const t={text:'12x=6',score:1,symbols:[... '12x=6'].map((text,i)=>({text,score:1,anchor:anchor('s'+i)}))};
 const alignment=transcriptSpans(t);assert.ok(alignment);
 const a=equation(t.text);assert.deepEqual(anchorsForSpan(a.left.left.span,alignment).map(a=>a.strokeIds[0]),['s0','s1']);
 assert.equal(transcriptSpans({...t,text:'12 x=6'}),null);
});
