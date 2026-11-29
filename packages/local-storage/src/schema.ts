import type { InkRow, Point, Stroke } from '../../contracts/src/index.ts';
import { WIDTH, DEFAULT_HEIGHT, MAX_HEIGHT, HEIGHT_STEP, type Workspace } from '../../digital-ink/src/index.ts';
import type { PracticeMode } from '../../question-generator/src/index.ts';

export const BACKUP_LIMIT = 64 * 1024 * 1024;
export const SAVED_HISTORY_LIMIT = 10;
export const MAX_SESSIONS = 10000;
export type DraftSession = Readonly<{ workspace: Workspace; elapsedMs: number }>;
export type DraftState = Readonly<{
  version: 1; seed: number; mode: PracticeMode; index: number;
  tool: 'pen'|'eraser'; sessions: Readonly<Record<string,DraftSession>>;
}>;
export type Backup = Readonly<{ format: 'algebra-everyday-backup'; version: 1; createdAt: string; draft: DraftState }>;
export const sessionKey = (mode:PracticeMode,index:number) => mode+':'+index;
export function compactWorkspace(workspace:Workspace):Workspace {
  return {...workspace,past:workspace.past.slice(-SAVED_HISTORY_LIMIT),future:workspace.future.slice(0,SAVED_HISTORY_LIMIT)};
}
function fail(message:string):never { throw new Error('Invalid backup or saved data: '+message); }
function object(value:unknown,keys:readonly string[],optional:readonly string[]=[]):Record<string,unknown> {
  if(value===null||typeof value!=='object'||Array.isArray(value))return fail('expected object');
  const o=value as Record<string,unknown>;
  if(Object.getPrototypeOf(o)!==Object.prototype&&Object.getPrototypeOf(o)!==null)return fail('unexpected object type');
  if(keys.some(k=>!Object.hasOwn(o,k))||Object.keys(o).some(k=>!keys.includes(k)&&!optional.includes(k)))return fail('unexpected or missing field');
  return o;
}
function array(value:unknown,max:number,min=0):unknown[] {
  if(!Array.isArray(value)||value.length<min||value.length>max)return fail('array size');
  return value;
}
function number(value:unknown,min:number,max:number,integer=false):number {
  if(typeof value!=='number'||!Number.isFinite(value)||value<min||value>max||(integer&&!Number.isSafeInteger(value)))return fail('number out of bounds');
  return value;
}
function id(value:unknown):string {
  if(typeof value!=='string'||!/^[A-Za-z0-9_-]{1,100}$/.test(value))return fail('invalid identifier');
  return value;
}
function choice<T extends string>(value:unknown,values:readonly T[]):T {
  if(typeof value!=='string'||!values.includes(value as T))return fail('unsupported option');
  return value as T;
}
const modes=['mixed','one-step','two-step'] as const;
// Bound validation work as well as file bytes; JSON is never inserted into HTML or SVG.
type Budget={points:number};
function rows(value:unknown,clock:number,budget:Budget):InkRow[] {
  const rowIds=new Set<string>(),strokeIds=new Set<string>();
  return array(value,2000,1).map(raw=>{
    const r=object(raw,['id','revision','width','height','strokes']);
    const rowId=id(r.id); if(rowIds.has(rowId))return fail('duplicate row');rowIds.add(rowId);
    const revision=number(r.revision,0,clock,true),width=number(r.width,WIDTH,WIDTH,true);
    const height=number(r.height,DEFAULT_HEIGHT,MAX_HEIGHT,true);
    if((height-DEFAULT_HEIGHT)%HEIGHT_STEP!==0)return fail('row height');
    const strokes:Stroke[]=array(r.strokes,20000).map(rawStroke=>{
      const s=object(rawStroke,['id','input','points']);
      const sid=id(s.id);if(strokeIds.has(sid))return fail('duplicate stroke');strokeIds.add(sid);
      const input=choice(s.input,['pen','touch','mouse'] as const);
      let last=-1;
      const points:Point[]=array(s.points,100000,1).map(rawPoint=>{
        if(++budget.points>5000000)return fail('too many points');
        const p=object(rawPoint,['x','y','t'],['pressure']);
        const t=number(p.t,0,Number.MAX_SAFE_INTEGER);
        if(t<last)return fail('stroke time order');last=t;
        return {x:number(p.x,0,width),y:number(p.y,0,height),t,...(Object.hasOwn(p,'pressure')?{pressure:number(p.pressure,0,1)}:{})};
      });
      return {id:sid,input,points};
    });
    return {id:rowId,revision,width,height,strokes};
  });
}
function workspace(value:unknown,budget:Budget):Workspace {
  const w=object(value,['rows','past','future','clock']);
  const clock=number(w.clock,0,Number.MAX_SAFE_INTEGER-1,true);
  return {clock,rows:rows(w.rows,clock,budget),past:array(w.past,SAVED_HISTORY_LIMIT).map(r=>rows(r,clock,budget)),future:array(w.future,SAVED_HISTORY_LIMIT).map(r=>rows(r,clock,budget))};
}
export function validateDraft(value:unknown):DraftState {
  const d=object(value,['version','seed','mode','index','tool','sessions']);
  if(d.version!==1)return fail('unsupported draft version');
  const seed=number(d.seed,0,0xffffffff,true),mode=choice(d.mode,modes),index=number(d.index,0,Number.MAX_SAFE_INTEGER-1,true),tool=choice(d.tool,['pen','eraser'] as const);
  if(!d.sessions||typeof d.sessions!=='object'||Array.isArray(d.sessions))return fail('sessions');
  const keys=Object.keys(d.sessions);
  if(keys.length<1||keys.length>MAX_SESSIONS)return fail('session count');
  const source=object(d.sessions,keys);
  const sessions:Record<string,DraftSession>={};
  const budget={points:0};
  for(const key of keys){
    const match=/^(mixed|one-step|two-step):(0|[1-9]\d*)$/.exec(key);
    if(!match||!Number.isSafeInteger(Number(match[2]))||Number(match[2])>=Number.MAX_SAFE_INTEGER)return fail('session key');
    const s=object(source[key],['workspace','elapsedMs']);
    const w=workspace(s.workspace,budget);
    const elapsedMs=number(s.elapsedMs,0,Number.MAX_SAFE_INTEGER);
    for(const snapshot of [w.rows,...w.past,...w.future])for(const row of snapshot)for(const stroke of row.strokes)for(const point of stroke.points)if(point.t>elapsedMs+1)return fail('point after session time');
    sessions[key]={workspace:w,elapsedMs};
  }
  if(!Object.hasOwn(sessions,sessionKey(mode,index)))return fail('missing active session');
  return {version:1,seed,mode,index,tool,sessions};
}
export function makeBackup(draft:DraftState,createdAt=new Date().toISOString()):string {
  const result:Backup={format:'algebra-everyday-backup',version:1,createdAt,draft:validateDraft(draft)};
  const json=JSON.stringify(result);
  if(new TextEncoder().encode(json).byteLength>BACKUP_LIMIT)throw new Error('Backup exceeds 64 MiB; export individual work and review storage.');
  return json;
}
export function parseBackup(text:string):Backup {
  if(text.length>BACKUP_LIMIT||new TextEncoder().encode(text).byteLength>BACKUP_LIMIT)return fail('file exceeds 64 MiB');
  let parsed:unknown;try{parsed=JSON.parse(text);}catch{return fail('not valid JSON');}
  const b=object(parsed,['format','version','createdAt','draft']);
  if(b.format!=='algebra-everyday-backup'||b.version!==1)return fail('unsupported backup format/version');
  if(typeof b.createdAt!=='string'||b.createdAt.length>40||!Number.isFinite(Date.parse(b.createdAt)))return fail('invalid date');
  return {format:'algebra-everyday-backup',version:1,createdAt:b.createdAt,draft:validateDraft(b.draft)};
}
