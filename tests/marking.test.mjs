import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {markingEngine,questionFromPrompt,RUBRIC_VERSION} from '../packages/marking-engine/src/index.ts';
import {questionFor,generateLinearQuestion} from '../packages/question-generator/src/index.ts';
const rows=lines=>lines.map((text,i)=>({id:'r'+i,text,state:'confirmed'}));
const mark=(prompt,lines)=>{const q=questionFromPrompt(prompt);assert.ok(q,prompt);return markingEngine.mark(q,rows(lines));};
const scores=(r)=>r.criteria.map(c=>c.marks);
test('original golden marking matrix passes exactly',()=>{
 const fixtures=JSON.parse(readFileSync(new URL('./fixtures/linear-marking.json',import.meta.url),'utf8'));
 for(const f of fixtures){const r=mark(f.prompt,f.rows);assert.equal(r.marks,f.expected,JSON.stringify({fixture:f,result:r}));}
});
test('two-step method evidence, answer only, alternate order and final accuracy',()=>{
 for(const [p,w,expected] of [
 ['2x+3=7',['2x=4','x=2'],[1,1,1]],
 ['2x+3=7',['x=(7-3)/2'],[1,1,1]],
 ['2x-3=7',['(7+3)/2=x'],[1,1,1]],
 ['2x+3=7',['x=2'],[0,0,1]],
 ['2x+3=7',['2x+3=7','7=2x+3','x=2'],[0,0,1]],
 ['2x+3=7',['x+3/2=7/2','x=2'],[1,1,1]],
 ['2x+3=7',['2x=4'],[1,0,0]],
 ['2x+3=7',['2x=4','x=4'],[1,0,0]],
 ['2x+3=7',['4=2x','4=2x','2=x'],[1,1,1]],
 ['2x+3=7',['x=2','x=3'],[0,0,0]],
 ['-3x+5=5',['-3x=0','x=0'],[1,1,1]],
 ['(2/3)x+1/7=5/7',['(2/3)x=4/7','x=6/7'],[1,1,1]],
 ['2x+3=7',[],[0,0,0]],
 ])assert.deepEqual(scores(mark(p,w)),expected,JSON.stringify({p,w}));
});
test('one-step requires explicit method or demonstrated intermediate, not bare final value',()=>{
 for(const [p,w,expected] of [
 ['x+5=12',['x=7'],[0,1]],
 ['x+5=12',['x=12-5'],[1,1]],
 ['x+5=12',['x+5-5=12-5','x=7'],[1,1]],
 ['3x=12',['x=4'],[0,1]],
 ['3x=12',['12=3x','x=4'],[0,1]],
 ['3x=12',['x=12/3'],[1,1]],
 ['3x=12',['(3x)/3=12/3','x=4'],[1,1]],
 ['x/3=4',['x=4*3'],[1,1]],
 ['3x=0',['x=0'],[0,1]],
 ['x-5=7',['x=7+5'],[1,1]],
 ])assert.deepEqual(scores(mark(p,w)),expected,JSON.stringify({p,w}));
});
test('ECF is local method credit only; final accuracy refers to original',()=>{
 let r=mark('2x+3=7',['2x=10','x=5']);assert.deepEqual(scores(r),[0,1,0]);assert.equal(r.criteria[1].ecf,true);assert.equal(r.criteria[2].ecf,false);assert.ok(r.feedback.some(f=>f.code==='wrong-inverse-additive'));
 r=mark('2x+3=7',['2x=7','x=7/2']);assert.equal(r.marks,1);assert.equal(r.criteria[1].ecf,true);
 r=mark('2x+3=7',['2x=7-3','2x=5','x=5/2']);assert.deepEqual(scores(r),[1,1,0]);assert.equal(r.criteria[1].ecf,true);
 r=mark('2x+3=7',['2x=10','x=5','x=2']);assert.deepEqual(scores(r),[0,1,1]);assert.equal(r.criteria[2].ecf,false);
});
test('uncertain, malformed and domain-unsupported work never receives a numeric score',()=>{
 const q=questionFromPrompt('2x+3=7');
 for(const state of ['ambiguous','unavailable','unsupported']){
  const r=markingEngine.mark(q,[{...rows(['x=2'])[0],state}]);assert.equal(r.status,'pending');assert.equal(r.marks,null);assert.deepEqual(scores(r),[null,null,null]);assert.equal(r.annotations.length,0);
 }
 for(const w of [['2x=4','','x=2'],['2x=4','x/x=1'],['2x=4','x='],['2x=4','x=2/0']]){
  const r=mark(q.prompt,w);assert.equal(r.status,'pending');assert.equal(r.marks,null);
 }
 const duplicate=markingEngine.mark(q,[{id:'r',text:'2x=4',state:'confirmed'},{id:'r',text:'x=2',state:'confirmed'}]);assert.equal(duplicate.status,'pending');
});
test('rubric registry validates question metadata and preserves legacy question streams',()=>{
 for(const mode of ['one-step','two-step','mixed'])for(let i=0;i<30;i++){
  const q=questionFor(42,i,mode),r=markingEngine.mark(q,[]);assert.equal(r.status,'graded',q.prompt);assert.equal(r.marks,0);assert.equal(r.rubricVersion,RUBRIC_VERSION);
 }
 for(const family of ['linear-add-subtract','linear-multiply','linear-divide','linear-two-step']){
  const q=generateLinearQuestion(42,0,{family,difficulty:'medium',solutionMode:'rational'});assert.equal(markingEngine.mark(q,[]).status,'graded',q.prompt);
 }
 const q=questionFromPrompt('2x+3=7');
 for(const patch of [{family:'linear-brackets'},{family:'linear-add-subtract'},{rubricVersion:'unknown'},{maxMarks:5},{solution:{numerator:'9',denominator:'1'}}]){
  const r=markingEngine.mark({...q,...patch},rows(['x=2']));assert.equal(r.status,'unsupported');assert.equal(r.marks,null);
 }
 assert.equal(questionFromPrompt('2(x+3)=14'),null);assert.equal(questionFromPrompt('5x+3=2x+12'),null);assert.equal(questionFromPrompt('x=2'),null);
});
test('real ink annotations allocate marks once per criterion and preserve source anchors',()=>{
 const q=questionFromPrompt('2x+3=7'),text='x=(7-3)/2';
 const row={id:'ink',text,state:'confirmed',rowAnchor:{rowId:'ink',strokeIds:[...text].map((_,i)=>'s'+i)},transcript:{text,score:1,symbols:[...text].map((text,i)=>({text,score:1,anchor:{rowId:'ink',strokeIds:['s'+i]}}))}};
 const r=markingEngine.mark(q,[row]);assert.equal(r.marks,3);assert.equal(r.annotations.reduce((n,a)=>n+a.marks,0),3);assert.equal(r.annotations.filter(a=>a.marks).length,3);assert.ok(r.annotations.every(a=>a.anchor.rowId==='ink'&&a.anchor.strokeIds.length>0));
 const accuracy=r.annotations.find(a=>a.criterionId==='A1');assert.ok(!accuracy.anchor.strokeIds.includes('s0'));
 const textOnly=mark(q.prompt,[text]);assert.equal(textOnly.marks,3);assert.deepEqual(textOnly.annotations,[]);
 const uncertain=markingEngine.mark(q,[{...row,state:'ambiguous'}]);assert.equal(uncertain.marks,null);assert.ok(uncertain.annotations.every(a=>a.kind==='clarification'&&a.marks===0));
});
