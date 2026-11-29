import React, {useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import type {InkRow,Point,Stroke} from '../../../packages/contracts/src/index.ts';
import {createWorkspace,reduceWorkspace,clampPoint,hitStroke,strokePath,INK_WIDTH,MAX_HEIGHT,DEFAULT_HEIGHT,type Action,type Workspace} from '../../../packages/digital-ink/src/index.ts';
import {exportDraft,exportSvg} from '../../../packages/digital-ink/src/export.ts';
import {questionFor,type PracticeMode} from '../../../packages/question-generator/src/index.ts';
import './style.css';

type Tool='pen'|'eraser';
let serial=0;
const newId=()=>globalThis.crypto?.randomUUID?.()??('local-'+Date.now()+'-'+(++serial));
type Gesture={pointer:number;revision:number;tool:Tool;stroke:Stroke;erased:Set<string>;last:Point};
function Ink({stroke}:{stroke:Stroke}) {
  if(!stroke.points.length)return null;
  if(stroke.points.length===1) return <circle data-stroke-id={stroke.id} cx={stroke.points[0].x} cy={stroke.points[0].y} r={INK_WIDTH/2} fill="currentColor"/>;
  return <path data-stroke-id={stroke.id} d={strokePath(stroke)} fill="none" stroke="currentColor" strokeWidth={INK_WIDTH} strokeLinecap="round" strokeLinejoin="round"/>;
}
function Row({row,index,count,tool,dispatch,startedAt}:{row:InkRow;index:number;count:number;tool:Tool;dispatch:(a:Action)=>void;startedAt:number}) {
  const active=useRef<Gesture|null>(null);
  const [preview,setPreview]=useState<{stroke?:Stroke;erased:string[]}>({erased:[]});
  function point(svg:SVGSVGElement,e:PointerEvent):Point|null{
    const matrix=svg.getScreenCTM(); if(!matrix)return null;
    const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse());
    if(!Number.isFinite(p.x)||!Number.isFinite(p.y))return null;
    return clampPoint(p.x,p.y,performance.now()-startedAt,row.width,row.height,e.pointerType==='mouse'?undefined:e.pressure);
  }
  function sample(svg:SVGSVGElement,e:PointerEvent,g:Gesture){
    const p=point(svg,e);if(!p)return;
    if(g.tool==='eraser'){
      for(const s of row.strokes) if(!g.erased.has(s.id)&&hitStroke(s,g.last,p))g.erased.add(s.id);
    }else{
      const prev=g.stroke.points[g.stroke.points.length-1];
      if(!prev||p.x!==prev.x||p.y!==prev.y)g.stroke={...g.stroke,points:[...g.stroke.points,p]};
    }
    g.last=p;
  }
  function refresh(g:Gesture){setPreview({stroke:g.tool==='pen'?g.stroke:undefined,erased:[...g.erased]});}
  function down(e:React.PointerEvent<SVGSVGElement>){
    if(active.current||!e.isPrimary||e.button!==0)return;
    const p=point(e.currentTarget,e.nativeEvent);if(!p)return;
    e.preventDefault();
    try{e.currentTarget.setPointerCapture(e.pointerId);}catch{return;}
    const input=e.pointerType==='pen'?'pen':e.pointerType==='touch'?'touch':'mouse';
    const g:Gesture={pointer:e.pointerId,revision:row.revision,tool,stroke:{id:newId(),input,points:[p]},erased:new Set(),last:p};
    active.current=g;sample(e.currentTarget,e.nativeEvent,g);refresh(g);
  }
  function move(e:React.PointerEvent<SVGSVGElement>){
    const g=active.current;if(!g||g.pointer!==e.pointerId)return;
    e.preventDefault();
    const events=e.nativeEvent.getCoalescedEvents?.()??[];
    for(const event of events.length?events:[e.nativeEvent])sample(e.currentTarget,event,g);
    refresh(g);
  }
  function finish(e:React.PointerEvent<SVGSVGElement>,commit:boolean){
    const g=active.current;if(!g||g.pointer!==e.pointerId)return;
    if(commit)sample(e.currentTarget,e.nativeEvent,g);
    active.current=null;setPreview({erased:[]});
    if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);
    if(!commit)return;
    if(g.tool==='pen')dispatch({type:'stroke',id:row.id,revision:g.revision,stroke:g.stroke});
    else dispatch({type:'erase',id:row.id,revision:g.revision,strokeIds:[...g.erased]});
  }
  const action=(type:'clear'|'delete'|'grow'|'shrink')=>dispatch({type,id:row.id});
  return <section className="ink-row" data-testid="ink-row" data-row-id={row.id}>
    <div className="row-bar"><span className="row-number">LINE {index+1}</span><div className="row-actions">
      <button aria-label={'Move line '+(index+1)+' up'} disabled={index===0} onClick={()=>dispatch({type:'move',id:row.id,delta:-1})}>↑</button>
      <button aria-label={'Move line '+(index+1)+' down'} disabled={index===count-1} onClick={()=>dispatch({type:'move',id:row.id,delta:1})}>↓</button>
      <button aria-label={'Enlarge line '+(index+1)} disabled={row.height>=MAX_HEIGHT} onClick={()=>action('grow')}>↕ <span>Expand</span></button>
      <button aria-label={'Shrink line '+(index+1)} disabled={row.height<=DEFAULT_HEIGHT||row.strokes.some(s=>s.points.some(p=>p.y+INK_WIDTH/2>row.height-100))} onClick={()=>action('shrink')}>− <span>Height</span></button>
      <button aria-label={'Clear line '+(index+1)} disabled={!row.strokes.length} onClick={()=>action('clear')}>Clear</button>
      <button aria-label={'Delete line '+(index+1)} disabled={count===1} onClick={()=>action('delete')}>Delete</button>
    </div></div>
    <svg className={'ink-surface '+tool} data-testid="ink-surface" aria-label={'Handwriting area line '+(index+1)} viewBox={'0 0 '+row.width+' '+row.height} style={{aspectRatio:row.width+' / '+row.height}} onPointerDown={down} onPointerMove={move} onPointerUp={e=>finish(e,true)} onPointerCancel={e=>finish(e,false)} onLostPointerCapture={e=>finish(e,false)} onContextMenu={e=>e.preventDefault()}>
      <line x1="12" x2={row.width-12} y1={row.height-34} y2={row.height-34} className="guide"/>
      <g className="ink-strokes">{row.strokes.filter(s=>!preview.erased.includes(s.id)).map(s=><Ink key={s.id} stroke={s}/>)}{preview.stroke&&<Ink stroke={preview.stroke}/>}</g>
    </svg>
    <button className="insert" aria-label={'Insert line after '+(index+1)} onClick={()=>dispatch({type:'add',id:newId(),after:row.id})}>+ Insert line</button>
  </section>;
}
type Session={workspace:Workspace;startedAt:number};
const makeSession=():Session=>({workspace:createWorkspace(newId()),startedAt:performance.now()});
const sessionKey=(mode:PracticeMode,index:number)=>mode+':'+index;
function saveFile(name:string,contents:string,mime:string){
  const url=URL.createObjectURL(new Blob([contents],{type:mime}));
  const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);
}
function App(){
  const [mode,setMode]=useState<PracticeMode>('mixed');
  const [index,setIndex]=useState(0);
  const [seed]=useState(20261129);
  const [tool,setTool]=useState<Tool>('pen');
  const [sessions,setSessions]=useState<Record<string,Session>>(()=>({'mixed:0':makeSession()}));
  const [notice,setNotice]=useState('');
  const key=sessionKey(mode,index),session=sessions[key];
  const ws=session.workspace,question=questionFor(seed,index,mode);
  const dispatch=(a:Action)=>setSessions(prev=>({...prev,[key]:{...prev[key],workspace:reduceWorkspace(prev[key].workspace,a)}}));
  function navigate(nextMode:PracticeMode,nextIndex:number){
    const next=sessionKey(nextMode,nextIndex);
    setSessions(prev=>prev[next]?prev:{...prev,[next]:makeSession()});
    setMode(nextMode);setIndex(nextIndex);setNotice('');
  }
  function download(format:'json'|'svg'){
    const name='algebra-'+question.id;
    if(format==='json')saveFile(name+'.json',JSON.stringify(exportDraft(question,ws.rows,new Date().toISOString()),null,2),'application/json');
    else saveFile(name+'.svg',exportSvg(question,ws.rows),'image/svg+xml');
    setNotice('Exported '+format.toUpperCase()+' · unmarked work');
  }
  const written=ws.rows.reduce((n,r)=>n+r.strokes.length,0);
  return <div className="page">
    <header className="top"><div className="brand"><span className="logo">ae<span>.</span></span><div><strong>Algebra Everyday</strong><small>Little steps. Lasting fluency.</small></div></div><div className="private"><span className="dot"/> On this device · M1.1</div></header>
    <main>
      <div className="intro"><div><p className="eyebrow">PRACTICE / LINEAR EQUATIONS</p><h1>Make algebra feel natural.</h1><p>Write one mathematical step per line. Use your finger, stylus or mouse.</p></div><label className="mode">Practice type<select value={mode} onChange={e=>navigate(e.target.value as PracticeMode,0)}><option value="mixed">Mixed practice</option><option value="one-step">One-step equations</option><option value="two-step">Two-step equations</option></select></label></div>
      <section className="question"><div><span className="eyebrow">QUESTION {index+1}</span><p>Solve for <i>x</i></p><div className="equation" data-testid="question">{question.prompt.replace(/-/g,'−')}</div></div><div className="question-aside"><span>{question.family==='linear-two-step'?'Two-step':'One-step'}</span><small>Show your working</small></div></section>
      <div className="workspace-heading"><div><h2>Your working</h2><p>One step per line; expand a line for fractions.</p></div><span className="count">{ws.rows.length} {ws.rows.length===1?'line':'lines'} · {written} strokes</span></div>
      <div className="toolbar" aria-label="Drawing tools"><div className="tools"><button className={tool==='pen'?'selected':''} aria-pressed={tool==='pen'} onClick={()=>setTool('pen')}>✎ Pen</button><button className={tool==='eraser'?'selected':''} aria-pressed={tool==='eraser'} onClick={()=>setTool('eraser')}>▱ Eraser</button></div><div className="tools"><button disabled={!ws.past.length} onClick={()=>dispatch({type:'undo'})}>↶ Undo</button><button disabled={!ws.future.length} onClick={()=>dispatch({type:'redo'})}>↷ Redo</button></div><span className="toolbar-hint">{tool==='pen'?'Write in the white area':'Drag over a stroke to remove it'}</span></div>
      <div className="rows" key={key}>{ws.rows.map((row,i)=><Row key={row.id} row={row} index={i} count={ws.rows.length} tool={tool} dispatch={dispatch} startedAt={session.startedAt}/>)}</div>
      <button className="add" onClick={()=>dispatch({type:'add',id:newId()})}>+ Add working line</button>
      <div className="actions"><button disabled={index===0} onClick={()=>navigate(mode,index-1)}>← Previous</button><div className="exports"><button onClick={()=>download('json')}>Export JSON</button><button onClick={()=>download('svg')}>Export SVG</button></div><button className="primary" onClick={()=>navigate(mode,index+1)}>Next question →</button></div>
      <div className="notice" role="status">{notice||'Prototype: automatic marking and persistent storage are not yet enabled. Work stays in this tab until reload; export anything you want to keep.'}</div>
    </main><footer><span>Private practice · no account · no uploads</span><nav><a href="/teacher">Teacher</a><a href="/recognition-lab">Recognition lab</a></nav></footer>
  </div>;
}
createRoot(document.getElementById('root')!).render(<App/>);
