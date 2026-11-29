import type {Question,Rational} from '../../contracts/src/index.ts';
import {rational,formatRational} from '../../math-engine/src/index.ts';
export const GENERATOR_VERSION='m2.1b-v1';
export const FAMILIES=['linear-add-subtract','linear-multiply','linear-divide','linear-two-step','linear-both-sides','linear-brackets','linear-fraction-coefficient'] as const;
export type LinearFamily=typeof FAMILIES[number];
export type Difficulty='easy'|'medium'|'hard';
export type SolutionMode='integer'|'rational'|'mixed';
export type GeneratorConfig=Readonly<{family:LinearFamily|'mixed';difficulty:Difficulty;solutionMode:SolutionMode}>;
export const DEFAULT_CONFIG:GeneratorConfig={family:'mixed',difficulty:'medium',solutionMode:'mixed'};
const integer=(n:number)=>rational.fromLiteral(String(n));
const rat=(n:number,d:number)=>rational.div(integer(n),integer(d));
const literal=(r:Rational)=>r.denominator==='1'?formatRational(r):'('+formatRational(r)+')';
const xterm=(n:number)=>n===1?'x':n===-1?'-x':n+'x';
const append=(left:string,b:number)=>left+(b===0?'':b>0?' + '+b:' - '+Math.abs(b));
/** New generator is opt-in. questionFor() remains unchanged for existing student drafts. */
export function generateLinearQuestion(seed:number,index:number,config:GeneratorConfig=DEFAULT_CONFIG):Question{
 if(!Number.isSafeInteger(seed)||!Number.isSafeInteger(index)||index<0)throw new Error('Invalid question seed/index');
 if(config.family!=='mixed'&&!FAMILIES.includes(config.family))throw new Error('Unsupported family');
 if(!['easy','medium','hard'].includes(config.difficulty)||!['integer','rational','mixed'].includes(config.solutionMode))throw new Error('Unsupported generator configuration');
 const key=[GENERATOR_VERSION,seed,index,config.family,config.difficulty,config.solutionMode].join(':');
 let state=2166136261;
 for(const c of key)state=Math.imul(state^c.charCodeAt(0),16777619)>>>0;
 // xorshift32, independent of legacy generator; full configuration is part of identity.
 if(state===0)state=1;
 const next=()=>{state^=state<<13;state^=state>>>17;state^=state<<5;return state>>>0;};
 const pick=(lo:number,hi:number)=>lo+next()%(hi-lo+1);
 const max=config.difficulty==='easy'?5:config.difficulty==='medium'?9:15;
 const signed=(lo:number,hi:number)=>pick(lo,hi)*(config.difficulty==='easy'||pick(0,1)===0?1:-1);
 const family=config.family==='mixed'?FAMILIES[pick(0,FAMILIES.length-1)]:config.family;
 const fractional=config.solutionMode==='rational'||(config.solutionMode==='mixed'&&pick(0,1)===1);
 let solution:Rational;
 if(fractional){
  const d=pick(2,max);let n=pick(1,max*2);
  if(n%d===0)n++;
  if(config.difficulty!=='easy'&&pick(0,1))n=-n;
  solution=rat(n,d);
 }else solution=integer(config.difficulty==='easy'?pick(0,max):pick(-max,max));
 const a=signed(2,max),b=signed(1,max),d=pick(2,max),k=pick(1,max);
 const evaluate=(coef:Rational,constant:number)=>rational.add(rational.mul(coef,solution),integer(constant));
 let left:string,right:string,skills:string[],maxMarks:number;
 switch(family){
 case 'linear-add-subtract':
  left=append('x',b);right=literal(evaluate(integer(1),b));skills=['inverse-add-subtract'];maxMarks=2;break;
 case 'linear-multiply':
  left=xterm(a);right=literal(evaluate(integer(a),0));skills=['inverse-multiply-divide'];maxMarks=2;break;
 case 'linear-divide':
  left='x/'+d;right=literal(evaluate(rat(1,d),0));skills=['inverse-multiply-divide'];maxMarks=2;break;
 case 'linear-two-step':
  left=append(xterm(a),b);right=literal(evaluate(integer(a),b));skills=['inverse-add-subtract','inverse-multiply-divide'];maxMarks=3;break;
 case 'linear-both-sides':{
  const other=a===k?-k:k;
  left=append(xterm(a),b);right=append(xterm(other),0)+' + '+literal(evaluate(integer(a-other),b));skills=['collect-variable-terms','inverse-add-subtract','inverse-multiply-divide'];maxMarks=4;break;
 }
 case 'linear-brackets':
  left=a+'('+append('x',b)+')';right=literal(evaluate(integer(a),a*b));skills=['brackets','inverse-add-subtract','inverse-multiply-divide'];maxMarks=3;break;
 case 'linear-fraction-coefficient':
  left=append('('+a+'/'+d+')x',b);right=literal(evaluate(rat(a,d),b));skills=['rational-coefficient','inverse-add-subtract','inverse-multiply-divide'];maxMarks=3;break;
 }
 // Planned mark maxima, not a claim that these new families have implemented rubrics.
 return {id:'q-'+key,seed:key,family,version:GENERATOR_VERSION,prompt:left+' = '+right,skills:[family,...skills],solution,rubricVersion:'m2.1b-planned',maxMarks};
}
