import {test} from 'node:test';
import assert from 'node:assert/strict';
import {syntheticCase,demoCases,normalize,segment,inspect,TemplateRecognizer,resample} from '../packages/recognition/src/index.ts';
import {benchmark,editDistance} from '../packages/recognition/src/benchmark.ts';
import {parseSamples,exportDataset} from '../packages/recognition/src/samples.ts';
test('normalization preserves IDs and reversible coordinates',()=>{
 const row=syntheticCase('2x=4').row,n=normalize(row.strokes);
 for(let i=0;i<row.strokes.length;i++){
   assert.equal(n.strokes[i].id,row.strokes[i].id);
   for(let j=0;j<row.strokes[i].points.length;j++){
     const p=row.strokes[i].points[j],q=n.strokes[i].points[j];
     assert.ok(Math.abs(p.x-(q.x*n.scale+n.bounds.x+n.bounds.width/2))<1e-9);
     assert.ok(Math.abs(p.y-(q.y*n.scale+n.bounds.y+n.bounds.height/2))<1e-9);
   }
 }
 assert.equal(resample([{x:0,y:0},{x:0,y:0}],16).length,16);
});
test('segmentation joins multi-stroke x, plus and equals with exact ink references',()=>{
 const c=syntheticCase('2x+3=7');const s=segment(c.row);
 assert.equal(s.groups.length,c.symbols.length);
 assert.deepEqual(s.groups.map(g=>g.strokes.map(t=>t.id)),c.symbols.map(t=>t.strokeIds));
});
test('both adapters recognize clean template row and retain anchors; no answer context',async()=>{
 const c=syntheticCase('2x=9');for(const a of ['cloud','ordered']){
   const r=inspect(c.row,a);assert.equal(r.recognition.candidates[0].text,'2x=9');
   assert.equal(r.recognition.rowId,c.row.id);assert.equal(r.recognition.revision,0);
   assert.equal(r.recognition.candidates[0].symbols.length,4);assert.equal(r.groups[1].alternatives.length,3);
   assert.deepEqual(r.groups[1].alternatives[0].anchor.strokeIds,c.symbols[1].strokeIds);
   assert.equal((await new TemplateRecognizer(a).recognize(c.row)).candidates[0].text,'2x=9');
 }
});
test('empty and oversized rows abstain; possible fraction flagged',()=>{
 const row=syntheticCase('x=2').row;assert.equal(inspect({...row,strokes:[]},'cloud').recognition.status,'unsupported');
 const make=(id,coords)=>({id,input:'pen',points:coords.map(([x,y],t)=>({x,y,t}))});
 const fraction={...row,strokes:[make('num',[[30,10],[45,30]]),make('bar',[[8,44],[88,44]]),make('den',[[28,58],[45,80]])]};
 assert.equal(inspect(fraction,'cloud').recognition.status,'unsupported');
 assert.equal(inspect({...row,strokes:Array.from({length:129},(_,i)=>({...row.strokes[0],id:'s'+i}))},'cloud').recognition.status,'unsupported');
});
test('single symbol or incomplete equality never accepted as complete row',()=>{
 assert.equal(inspect(syntheticCase('2').row,'ordered').recognition.status,'ambiguous');
 assert.equal(inspect(syntheticCase('x=').row,'ordered').recognition.status,'ambiguous');
 assert.equal(inspect(syntheticCase('=').row,'ordered').recognition.status,'ambiguous');
});
test('sample import discards expected answers and timestamps; labelled export round trip',()=>{
 const c=syntheticCase('3x=22');
 const local=parseSamples(JSON.stringify({format:'algebra-everyday-ink-sample',version:1,question:{solution:2},capturedAt:'secret',rows:[c.row]}));
 assert.equal(local[0].truth,null);assert.equal(local[0].source,'local');assert.equal('question' in local[0],false);
 const restored=parseSamples(exportDataset([{...local[0],truth:c.truth,symbols:c.symbols,writer:'adult-01'}]))[0];
 assert.equal(restored.truth,'3x=22');assert.deepEqual(restored.symbols,c.symbols);assert.equal(restored.writer,'adult-01');
});
test('malformed samples and overlapping truth labels rejected',()=>{
 const c=syntheticCase('x=2');
 assert.throws(()=>parseSamples('not json'));assert.throws(()=>parseSamples(JSON.stringify({format:'algebra-everyday-ink-sample',version:2,rows:[]})));
 const bad=structuredClone(c.row);bad.strokes[0].points[0].x=-1;
 assert.throws(()=>parseSamples(JSON.stringify({format:'algebra-everyday-ink-sample',version:1,rows:[bad]})));
 assert.throws(()=>exportDataset([{...c,symbols:[c.symbols[0],c.symbols[0]]}]),/overlapping/);
});
test('benchmark uses only labelled rows, handles null denominators and reports exact/coverage separately',()=>{
 const empty=benchmark([], 'cloud');assert.equal(empty.count,0);assert.equal(empty.coverage,null);
 const c=syntheticCase('x=2'),bad={...c,id:'bad',truth:'x=9'};
 const m=benchmark([c,bad,{...c,truth:null}], 'cloud');assert.equal(m.count,2);assert.equal(m.exact,1);assert.equal(m.exactRate,.5);assert.ok(m.characterErrorRate>0);
 assert.equal(editDistance('x=2','x=19'),2);
 const demos=demoCases();assert.equal(demos.length,24);for(const a of ['cloud','ordered']){const r=benchmark(demos,a);assert.equal(r.count,24);assert.ok(r.exactRate>=.5);assert.ok(r.groupRecall>=.8);}
});
