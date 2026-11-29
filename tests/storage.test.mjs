import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createWorkspace,reduceWorkspace} from '../packages/digital-ink/src/index.ts';
import {compactWorkspace,validateDraft,makeBackup,parseBackup,SAVED_HISTORY_LIMIT,DraftWriter,DraftConflictError} from '../packages/local-storage/src/index.ts';
const initial=()=>({version:1,seed:20261129,mode:'mixed',index:0,tool:'pen',sessions:{'mixed:0':{workspace:createWorkspace('r1'),elapsedMs:100}}});
function withInk(){
  const d=initial(),s=d.sessions['mixed:0'];
  s.workspace=reduceWorkspace(s.workspace,{type:'stroke',id:'r1',revision:0,stroke:{id:'s1',input:'pen',points:[{x:20,y:40,t:4,pressure:.5},{x:80,y:60,t:25}]}});
  return d;
}
test('backup round trip preserves ink, IDs, undo state and settings',()=>{const d=withInk();assert.deepEqual(parseBackup(makeBackup(d,'2026-11-29T00:00:00.000Z')).draft,d);});
test('reject unsupported versions, malformed JSON, unknown fields and missing active session',()=>{
  assert.throws(()=>parseBackup('{'),/JSON/);for(const d of [{...initial(),version:2},{...initial(),studentId:'name'},{...initial(),index:1}])assert.throws(()=>validateDraft(d));
  const b=JSON.parse(makeBackup(initial()));b.version=2;assert.throws(()=>parseBackup(JSON.stringify(b)),/version/);
});
test('reject nonfinite coordinates, out of bounds coordinates, invalid times and duplicate stroke IDs',()=>{
  for(const alter of [p=>{p.x=Infinity;},p=>{p.y=151;},p=>{p.pressure=1.2;},p=>{p.t=200;}]){const d=withInk();alter(d.sessions['mixed:0'].workspace.rows[0].strokes[0].points[0]);assert.throws(()=>validateDraft(d));}
  const d=withInk(),row=d.sessions['mixed:0'].workspace.rows[0];row.strokes.push(row.strokes[0]);assert.throws(()=>validateDraft(d),/duplicate stroke/);
});
test('reject malformed keys and prototype-pollution-shaped input',()=>{const d=initial();d.sessions['__proto__:0']=d.sessions['mixed:0'];assert.throws(()=>validateDraft(d),/session key/);const b=makeBackup(initial()).replace('"version":1,"seed"','"__proto__":{},"version":1,"seed"');assert.throws(()=>parseBackup(b));});
test('persistent undo and redo bounded without mutating live workspace',()=>{
  let w=createWorkspace('r1');for(let i=0;i<24;i++)w=reduceWorkspace(w,{type:'add',id:'row'+i});
  for(let i=0;i<12;i++)w=reduceWorkspace(w,{type:'undo'});
  const compact=compactWorkspace(w);assert.equal(compact.past.length,SAVED_HISTORY_LIMIT);assert.equal(compact.future.length,SAVED_HISTORY_LIMIT);assert.equal(w.past.length,12);assert.equal(w.future.length,12);assert.equal(compact.rows,w.rows);
});
test('serial writer advances revision only on successful completion and retries after failure',async()=>{
  const events=[],revisions=[];let count=0;
  const store={save:async(d,revision)=>{revisions.push(revision);if(++count===2)throw new Error('quota');return {revision:(revision??0)+1,savedAt:'2026-11-29',draft:d};}};
  const w=new DraftWriter(store,null,e=>events.push(e));
  const a=w.enqueue(initial()),b=w.enqueue(initial()),c=w.enqueue(initial());
  assert.deepEqual(await Promise.all([a,b,c]),[true,false,true]);assert.deepEqual(revisions,[null,1,1]);assert.equal(events.at(-1).status,'saved');assert.equal(await w.flush(),true);
});
test('writer exposes failed save and does not advance stale revision',async()=>{
  const events=[],revisions=[];const w=new DraftWriter({save:async(d,r)=>{revisions.push(r);throw new DraftConflictError();}},3,e=>events.push(e));
  assert.equal(await w.enqueue(initial()),false);assert.equal(events.at(-1).status,'error');assert.match(events.at(-1).message,/Another tab/);assert.equal(await w.enqueue(initial()),false);assert.deepEqual(revisions,[3,3]);
});
