import type { InkRow, Point, Stroke } from '../../contracts/src/index.ts';

export const WIDTH = 800;
export const DEFAULT_HEIGHT = 150;
export const HEIGHT_STEP = 100;
export const MAX_HEIGHT = 950;
export const INK_WIDTH = 3.2;
export const ERASER_RADIUS = 12;
export type Workspace = Readonly<{ rows: readonly InkRow[]; past: readonly (readonly InkRow[])[]; future: readonly (readonly InkRow[])[]; clock: number }>;
const HISTORY_LIMIT = 100;
export function makeRow(id: string): InkRow {
  return { id, revision: 0, width: WIDTH, height: DEFAULT_HEIGHT, strokes: [] };
}
export function createWorkspace(id: string): Workspace {
  return { rows: [makeRow(id)], past: [], future: [], clock: 0 };
}
function stamp(rows: readonly InkRow[], revision: number): readonly InkRow[] {
  return rows.map(row => ({...row, revision}));
}
function commit(state: Workspace, rows: readonly InkRow[]): Workspace {
  if (rows === state.rows) return state;
  const clock = state.clock + 1;
  // Globally monotonic row revision prevents stale recognition after undo/redo.
  return { rows: stamp(rows,clock), past: [...state.past,state.rows].slice(-HISTORY_LIMIT), future: [], clock };
}
export type Action =
  | {type:'add'; id:string; after?:string}
  | {type:'delete'|'clear'|'grow'|'shrink'; id:string}
  | {type:'move'; id:string; delta:-1|1}
  | {type:'stroke'; id:string; revision:number; stroke:Stroke}
  | {type:'erase'; id:string; revision:number; strokeIds:readonly string[]}
  | {type:'undo'|'redo'};
export function reduceWorkspace(state: Workspace, action: Action): Workspace {
  if(action.type==='undo') {
    if(!state.past.length) return state;
    const clock=state.clock+1;
    return {rows:stamp(state.past[state.past.length-1],clock),past:state.past.slice(0,-1),future:[state.rows,...state.future],clock};
  }
  if(action.type==='redo') {
    if(!state.future.length) return state;
    const clock=state.clock+1;
    return {rows:stamp(state.future[0],clock),past:[...state.past,state.rows].slice(-HISTORY_LIMIT),future:state.future.slice(1),clock};
  }
  if(action.type==='add') {
    if(state.rows.some(r=>r.id===action.id)) return state;
    const i=action.after===undefined?state.rows.length:state.rows.findIndex(r=>r.id===action.after)+1;
    if(action.after!==undefined&&i===0) return state;
    const rows=[...state.rows]; rows.splice(i,0,makeRow(action.id)); return commit(state,rows);
  }
  if(!('id' in action)) return state;
  const i=state.rows.findIndex(r=>r.id===action.id);
  if(i<0) return state;
  const row=state.rows[i];
  const rows=[...state.rows];
  if(action.type==='delete') {
    if(rows.length===1) return state;
    rows.splice(i,1);
  } else if(action.type==='move') {
    const j=i+action.delta; if(j<0||j>=rows.length) return state;
    [rows[i],rows[j]]=[rows[j],rows[i]];
  } else if(action.type==='clear') {
    if(!row.strokes.length) return state;
    rows[i]={...row,strokes:[]};
  } else if(action.type==='grow'||action.type==='shrink') {
    const height=Math.max(DEFAULT_HEIGHT,Math.min(MAX_HEIGHT,row.height+(action.type==='grow'?HEIGHT_STEP:-HEIGHT_STEP)));
    if(height===row.height||row.strokes.some(s=>s.points.some(p=>p.y+INK_WIDTH/2>height))) return state;
    rows[i]={...row,height};
  } else if(action.type==='stroke') {
    if(action.revision!==row.revision||!action.stroke.points.length||row.strokes.some(s=>s.id===action.stroke.id)) return state;
    rows[i]={...row,strokes:[...row.strokes,action.stroke]};
  } else if(action.type==='erase') {
    if(action.revision!==row.revision) return state;
    const ids=new Set(action.strokeIds);
    const strokes=row.strokes.filter(s=>!ids.has(s.id));
    if(strokes.length===row.strokes.length) return state;
    rows[i]={...row,strokes};
  } else return state;
  return commit(state,rows);
}
export function clampPoint(x:number,y:number,t:number,width:number,height:number,pressure?:number): Point {
  return {x:Math.max(0,Math.min(width,x)),y:Math.max(0,Math.min(height,y)),t:Math.max(0,t),...(pressure===undefined?{}:{pressure:Math.max(0,Math.min(1,pressure))})};
}
type XY = Pick<Point,'x'|'y'>;
function pointSegmentDistance(p:XY,a:XY,b:XY):number {
  const dx=b.x-a.x,dy=b.y-a.y, len=dx*dx+dy*dy;
  const u=len?Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/len)):0;
  return Math.hypot(p.x-a.x-u*dx,p.y-a.y-u*dy);
}
function cross(a:XY,b:XY,c:XY):number { return (b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x); }
function segmentDistance(a:XY,b:XY,c:XY,d:XY):number {
  const x=cross(a,b,c),y=cross(a,b,d),z=cross(c,d,a),w=cross(c,d,b);
  if(((x<0&&y>0)||(x>0&&y<0))&&((z<0&&w>0)||(z>0&&w<0))) return 0;
  return Math.min(pointSegmentDistance(a,c,d),pointSegmentDistance(b,c,d),pointSegmentDistance(c,a,b),pointSegmentDistance(d,a,b));
}
export function hitStroke(stroke:Stroke,from:XY,to:XY,radius=ERASER_RADIUS):boolean {
  const ps=stroke.points;
  for(let i=0;i<ps.length;i++) if(segmentDistance(from,to,ps[Math.max(0,i-1)],ps[i])<=radius+INK_WIDTH/2) return true;
  return false;
}
export function strokePath(stroke:Stroke):string {
  return stroke.points.map((p,i)=>(i?'L':'M')+p.x.toFixed(3)+' '+p.y.toFixed(3)).join(' ');
}
