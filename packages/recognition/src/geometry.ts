import type {Bounds,InkRow,Stroke} from '../../contracts/src/index.ts';
export type XY={x:number;y:number};
export type Group={strokes:readonly Stroke[];bounds:Bounds};
export function bounds(strokes:readonly Stroke[]):Bounds{
  let x=Infinity,y=Infinity,right=-Infinity,bottom=-Infinity;
  for(const s of strokes)for(const p of s.points){x=Math.min(x,p.x);y=Math.min(y,p.y);right=Math.max(right,p.x);bottom=Math.max(bottom,p.y);}
  return Number.isFinite(x)?{x,y,width:right-x,height:bottom-y}:{x:0,y:0,width:0,height:0};
}
export function resample(points:readonly XY[],count=16):XY[]{
  if(!points.length)return [];
  const lengths=[0];for(let i=1;i<points.length;i++)lengths.push(lengths[i-1]+Math.hypot(points[i].x-points[i-1].x,points[i].y-points[i-1].y));
  const total=lengths.at(-1)!;if(total===0)return Array.from({length:count},()=>({...points[0]}));
  let j=1;return Array.from({length:count},(_,i)=>{
    const target=total*i/(count-1);while(j<lengths.length-1&&lengths[j]<target)j++;
    const a=points[j-1],b=points[j],d=lengths[j]-lengths[j-1],t=d?(target-lengths[j-1])/d:0;
    return {x:a.x+t*(b.x-a.x),y:a.y+t*(b.y-a.y)};
  });
}
export function normalize(strokes:readonly Stroke[]){
  const b=bounds(strokes),scale=Math.max(b.width,b.height,1);
  return {bounds:b,scale,strokes:strokes.map(s=>({id:s.id,points:s.points.map(p=>({x:(p.x-b.x-b.width/2)/scale,y:(p.y-b.y-b.height/2)/scale}))}))};
}
export function segment(row:InkRow):{groups:Group[];warnings:string[]}{
  const pieces=row.strokes.filter(s=>s.points.length).map(s=>({strokes:[s],bounds:bounds([s])}));
  const parent=pieces.map((_,i)=>i);
  const root=(i:number):number=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const join=(i:number,j:number)=>{parent[root(j)]=root(i);};
  // Group strokes with horizontal overlap and nearby vertical extents. No question/answer context.
  const heights=pieces.map(p=>p.bounds.height).filter(h=>h>8).sort((a,b)=>a-b);
  const h=heights.length?heights[Math.floor(heights.length/2)]:30;
  const warnings:string[]=[];
  for(let i=0;i<pieces.length;i++)for(let j=i+1;j<pieces.length;j++){
    const a=pieces[i].bounds,b=pieces[j].bounds;
    const overlap=Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x);
    const gapY=Math.max(0,a.y-b.y-b.height,b.y-a.y-a.height);
    const minW=Math.min(a.width,b.width);
    const centers=Math.abs(a.x+a.width/2-b.x-b.width/2);
    const wideFlat=(q:Bounds)=>q.width>h*1.25&&q.height<Math.max(3,h*.13);
    // A long bar with ink above/below is potentially a fraction, not a single minus.
    if((wideFlat(a)||wideFlat(b))&&overlap>0&&gapY>h*.12&&gapY<h*1.8){warnings.push('Possible stacked fraction or non-linear layout');continue;}
    if(gapY<=Math.max(5,h*.42)&&((overlap>Math.max(0,minW*.16))||(overlap>=-h*.06&&centers<h*.22)))join(i,j);
  }
  const sets=new Map<number,Stroke[]>();
  for(let i=0;i<pieces.length;i++){const k=root(i);if(!sets.has(k))sets.set(k,[]);sets.get(k)!.push(...pieces[i].strokes);}
  const groups=[...sets.values()].map(strokes=>({strokes,bounds:bounds(strokes)})).sort((a,b)=>a.bounds.x+a.bounds.width/2-b.bounds.x-b.bounds.width/2);
  if(groups.some(g=>g.strokes.length>3))warnings.push('Complex or overlapping stroke group');
  return {groups,warnings:[...new Set(warnings)]};
}
