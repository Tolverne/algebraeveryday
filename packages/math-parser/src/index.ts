import {parse,type MathNode} from 'mathjs';
import type {Transcript,Anchor} from '../../contracts/src/index.ts';
import {rational,type RationalArithmetic} from '../../math-engine/src/index.ts';
import type {MathParser,ParseResult,Expr,Equation,MathIssue,Span,Token,AnchoredSpan} from './types.ts';
export * from './types.ts';
const VERSION='mathjs-15.3.0-restricted-v1';
const MAX_SOURCE=256,MAX_TOKENS=128,MAX_DEPTH=32;
const point=(start:number,end=start+1):Span=>({start,end});
class ParseFailure extends Error{
  readonly issue:MathIssue;
  constructor(code:MathIssue['code'],message:string,span:Span){super(message);this.issue={code,message,span};}
}
const fail=(code:MathIssue['code'],message:string,span:Span):never=>{throw new ParseFailure(code,message,span);};
const map:Readonly<Record<string,string>>={'−':'-','×':'*','·':'*','÷':'/','⁄':'/'};
function tokenize(source:string):Token[]{
 if(source.length>MAX_SOURCE)fail('resource-limit','Expression is too long',point(MAX_SOURCE,source.length));
 const tokens:Token[]=[];let depth=0;
 for(let i=0;i<source.length;){
   const ch=source[i];if(/\s/.test(ch)){i++;continue;}
   const n=/^(?:\d+(?:\.\d+)?|\.\d+)/.exec(source.slice(i));
   let next:Token;
   if(n){next={kind:'number',text:n[0],span:point(i,i+n[0].length)};i+=n[0].length;}
   else{
     const text=map[ch]??ch,kind=text==='x'?'variable':text==='('?'open':text===')'?'close':text==='='?'equals':'+-*/'.includes(text)?'operator':null;
     if(!kind)throw new ParseFailure('unsupported-token','Unsupported symbol: '+ch,point(i));
     next={kind,text,span:point(i++)};
   }
   if(next.kind==='open'&&++depth>MAX_DEPTH)fail('resource-limit','Too many nested parentheses',next.span);
   if(next.kind==='close'&&--depth<0)fail('syntax','Unmatched closing parenthesis',next.span);
   const prev=tokens.at(-1);
   if(prev){
     if((prev.kind==='number'||prev.kind==='variable'||prev.kind==='close')&&(next.kind==='number'||next.kind==='variable'||next.kind==='open')){
       if(next.kind==='number'&&prev.kind!=='close')fail('syntax','Missing operator before number',next.span);
       // Insert explicit multiplication to fix school-algebra precedence and avoid x(...) function calls.
       tokens.push({kind:'operator',text:'*',span:point(next.span.start,next.span.start),implicit:true});
     }
   }
   tokens.push(next);
   if(tokens.length>MAX_TOKENS)fail('resource-limit','Too many tokens',next.span);
 }
 if(depth!==0)fail('syntax','Unclosed parenthesis',point(source.length,source.length));
 return tokens;
}
// Convert a validated Math.js parse tree back to a source-preserving, library-neutral tree.
// The original token stream, not Math.js's numeric value, supplies the exact literal.
function convert(tokens:readonly Token[],arithmetic:RationalArithmetic):Expr{
 if(!tokens.length)fail('empty','Expected an expression',point(0,0));
 const range=point(tokens[0].span.start,tokens[tokens.length-1].span.end);
 // A space between each token prevents accidental lexical merging.
 let node:MathNode;
 try{node=parse(tokens.map(t=>t.text).join(' '));}catch{throw new ParseFailure('syntax','Incomplete or invalid mathematical expression',range);}
 let cursor=0;
 const consume=(kind:Token['kind'],text?:string):Token=>{
   const t=tokens[cursor++];
   if(!t||t.kind!==kind||(text!==undefined&&t.text!==text))throw new ParseFailure('backend-error','Parser/token alignment mismatch',t?.span??range);
   return t;
 };
 function walk(n:MathNode):Expr{
   if(n.type==='ConstantNode'){
     const t=consume('number');return {kind:'literal',value:arithmetic.fromLiteral(t.text),raw:t.text,span:t.span};
   }
   if(n.type==='SymbolNode'){
     const t=consume('variable','x');return {kind:'variable',name:'x',span:t.span};
   }
   if(n.type==='ParenthesisNode'){
     const open=consume('open'),expression=walk((n as MathNode&{content:MathNode}).content),close=consume('close');
     return {kind:'group',expression,span:point(open.span.start,close.span.end)};
   }
   if(n.type==='OperatorNode'){
     const o=n as MathNode&{op:string;args:MathNode[]};
     if(o.args.length===1&&(o.op==='+'||o.op==='-')){
       const t=consume('operator',o.op),operand=walk(o.args[0]);return {kind:'unary',op:o.op,operand,operatorSpan:t.span,span:point(t.span.start,operand.span.end)};
     }
     if(o.args.length===2&&(o.op==='+'||o.op==='-'||o.op==='*'||o.op==='/')){
       const left=walk(o.args[0]),t=consume('operator',o.op),right=walk(o.args[1]);
       return {kind:'binary',op:o.op,left,right,implicit:t.implicit===true,operatorSpan:t.span,span:point(left.span.start,right.span.end)};
     }
   }
   return fail('unsupported-token','Unsupported mathematical construct',range);
 }
 const result=walk(node);
 if(cursor!==tokens.length)fail('backend-error','Unconsumed source tokens',range);
 return result;
}
export function createMathParser(arithmetic:RationalArithmetic=rational):MathParser{
 function run<T>(source:string,fn:(tokens:Token[])=>T):ParseResult<T>{
   try{const tokens=tokenize(source);if(!tokens.length)fail('empty','Enter mathematical working',point(0,0));return {ok:true,ast:fn(tokens),tokens,source,parserVersion:VERSION};}
   catch(e){return {ok:false,source,parserVersion:VERSION,issue:e instanceof ParseFailure?e.issue:{code:'backend-error',message:'Mathematical parser could not interpret this input',span:point(0,source.length)}};}
 }
 return {version:VERSION,parseExpression(source){return run(source,tokens=>{
   const eq=tokens.find(t=>t.kind==='equals');if(eq)fail('syntax','Expected an expression without equality',eq.span);
   return convert(tokens,arithmetic);
 });},parseEquation(source){return run(source,tokens=>{
   const eqs=tokens.filter(t=>t.kind==='equals');
   if(!eqs.length)fail('missing-equality','An equation needs one equals sign',point(source.length,source.length));
   if(eqs.length>1)fail('multiple-equalities','Use one equation per working row',eqs[1].span);
   const i=tokens.indexOf(eqs[0]);
   if(i===0||i===tokens.length-1)fail('syntax','Both sides of the equation are required',eqs[0].span);
   const left=convert(tokens.slice(0,i),arithmetic),right=convert(tokens.slice(i+1),arithmetic);
   return {kind:'equation',left,right,equalsSpan:eqs[0].span,span:point(left.span.start,right.span.end)};
 });}};
}
export const mathParser=createMathParser();
/** Map spans only when the recognition adapter supplies an exact concatenation of symbols.
 * Never guess alignment when recognition text and symbol stream differ. */
export function transcriptSpans(transcript:Transcript):AnchoredSpan[]|null{
 if(transcript.symbols.map(s=>s.text).join('')!==transcript.text)return null;
 let offset=0;
 return transcript.symbols.map(s=>{const span=point(offset,offset+s.text.length);offset=span.end;return {span,anchor:s.anchor};});
}
export function anchorsForSpan(span:Span,alignment:readonly AnchoredSpan[]):Anchor[]{
 return alignment.filter(a=>a.span.start<span.end&&a.span.end>span.start).map(a=>a.anchor);
}
