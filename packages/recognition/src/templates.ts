import type {InkRow,Stroke} from '../../contracts/src/index.ts';
// Original hand-authored polyline glyphs; no third-party training data or weights.
export const GLYPHS:Record<string,readonly (readonly (readonly [number,number])[])[]>={
 '0':[[[.5,0],[.18,.1],[0,.45],[.12,.85],[.5,1],[.86,.86],[1,.5],[.86,.12],[.5,0]]],
 '1':[[[0,.24],[.5,0],[.5,1]]],
 '2':[[[0,.2],[.2,.03],[.7,0],[1,.23],[.85,.43],[0,1],[1,1]]],
 '3':[[[0,.06],[.65,0],[1,.22],[.55,.48],[1,.7],[.77,.94],[.17,1],[0,.88]]],
 '4':[[[.72,0],[0,.62],[1,.62]],[[.72,.02],[.72,1]]],
 '5':[[[1,0],[.12,0],[.05,.47],[.65,.44],[1,.65],[.9,.9],[.5,1],[0,.9]]],
 '6':[[[.88,.03],[.32,.12],[0,.58],[.1,.91],[.49,1],[.9,.88],[1,.65],[.72,.48],[.28,.52],[.05,.72]]],
 '7':[[[0,0],[1,0],[.3,1]]],
 '8':[[[.5,.48],[.08,.26],[.12,.08],[.5,0],[.89,.12],[.92,.3],[.5,.48],[.07,.7],[.12,.92],[.5,1],[.9,.91],[.95,.71],[.5,.48]]],
 '9':[[[.91,.48],[.55,.55],[.14,.42],[0,.2],[.23,.03],[.65,0],[.92,.18],[1,.53],[.7,.85],[.22,1]]],
 'x':[[[0,0],[1,1]],[[1,0],[0,1]]],
 '+':[[[0,.5],[1,.5]],[[.5,0],[.5,1]]],
 '-':[[[0,.5],[1,.5]]],
 '=':[[[0,.32],[1,.32]],[[0,.68],[1,.68]]],
 '/':[[[1,0],[0,1]]],
 '(':[[[.8,0],[.28,.24],[.1,.5],[.28,.78],[.8,1]]],
 ')':[[[.2,0],[.72,.24],[.9,.5],[.72,.78],[.2,1]]],
};
export const VOCABULARY=Object.keys(GLYPHS);
export function glyphStrokes(label:string,variant=0,offsetX=0,offsetY=0,prefix='t'):Stroke[]{
 const paths=GLYPHS[label];if(!paths)throw new Error('Unsupported synthetic glyph');
 // Aspect ratios: digits are taller than wide; operators closer to square.
 const width=/[0-9]/.test(label)?26:label==='('?17:label===')'?17:32;
 const height=42;
 const rand=(n:number)=>Math.sin((variant+1)*17.71+n*9.31);
 return paths.map((path,i)=>{
   const points=path.map(([x,y],j)=>({x:offsetX+width*(x+(variant?rand(i*31+j)*.045:0)),y:offsetY+height*(y+(variant?rand(i*41+j+7)*.035:0)),t:i*100+j*10}));
   return {id:prefix+'-'+i,input:'pen',points:variant%3===2?points.reverse().map((p,j)=>({...p,t:i*100+j*10})):points};
 });
}
export type TruthSymbol={label:string;strokeIds:string[]};
export type LabCase={id:string;source:'synthetic'|'local';row:InkRow;truth:string|null;symbols:TruthSymbol[];writer?:string};
export function syntheticCase(text:string,variant=0,id='synthetic-'+variant+'-'+text):LabCase{
 const strokes:Stroke[]=[],symbols:TruthSymbol[]=[];
 [...text].forEach((label,i)=>{
   const ss=glyphStrokes(label,variant,25+i*49,35,'s'+i).map(s=>({...s,points:s.points.map(p=>({...p,t:p.t+i*400}))}));
   strokes.push(...ss);symbols.push({label,strokeIds:ss.map(s=>s.id)});
 });
 return {id,source:'synthetic',truth:text,symbols,row:{id:'row-'+variant,revision:0,width:800,height:150,strokes}};
}
export function demoCases():LabCase[]{
 return ['2x=4','x=2','3x+5=17','3x=22','x=22/3','-2x=8','x=-4','4=2x','5-2x=13','2(x+3)=14','7x=49','x=7'].flatMap((text,i)=>[syntheticCase(text,1,'demo-'+i+'a'),syntheticCase(text,2,'demo-'+i+'b')]);
}
