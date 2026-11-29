import type { Question } from '../../contracts/src/index.ts';
export type PracticeMode='mixed'|'one-step'|'two-step';
export function questionFor(seed:number,index:number,mode:PracticeMode='mixed'):Question {
  if(!Number.isSafeInteger(seed)||!Number.isSafeInteger(index)||index<0) throw new Error('Invalid question seed/index');
  // Deterministic 32-bit PRNG; no global randomness.
  let state=(seed+Math.imul(index+1,0x9e3779b9))>>>0;
  const next=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state;};
  const pick=(lo:number,hi:number)=>lo+(next()%(hi-lo+1));
  const two=mode==='two-step'||(mode==='mixed'&&index%3!==0);
  const solution=pick(-9,9);
  let a=two?pick(2,9):1;
  let b=pick(1,12)*(pick(0,1)?1:-1);
  if(!two&&index%2===1) {a=pick(2,9);b=0;}
  if(two&&pick(0,3)===0) a=-a;
  const c=a*solution+b;
  const lhs=(a===1?'x':a===-1?'-x':a+'x')+(b===0?'':b>0?' + '+b:' − '+Math.abs(b));
  const family=two?'linear-two-step':b===0?'linear-multiply':'linear-add-subtract';
  return {id:'q-'+seed+'-'+mode+'-'+index,seed:seed+':'+mode+':'+index,family,version:'m1.1-v1',prompt:lhs+' = '+c,skills:[family],solution:{numerator:String(solution),denominator:'1'},rubricVersion:'v1-planned',maxMarks:two?3:2};
}

export * from './configurable.ts';
