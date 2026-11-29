import type {Rational} from '../../contracts/src/index.ts';
import type {Expr,Equation,Span} from '../../math-parser/src/types.ts';
import {rational,ArithmeticError,formatRational,type RationalArithmetic} from './index.ts';

export const LINEAR_ENGINE_VERSION='linear-real-v1';
export type LinearForm=Readonly<{a:Rational;b:Rational}>;
export type LinearIssue=Readonly<{code:'nonlinear-product'|'variable-denominator'|'division-by-zero'|'resource-limit'|'invalid-rational';message:string;span:Span}>;
export type LinearResult=Readonly<{ok:true;form:LinearForm}>|Readonly<{ok:false;issue:LinearIssue}>;
export type SolutionSet=Readonly<{kind:'unique';value:Rational}>|Readonly<{kind:'identity'}>|Readonly<{kind:'contradiction'}>;
export type EquationAnalysis=Readonly<{ok:true;left:LinearForm;right:LinearForm;difference:LinearForm;canonical:LinearForm;solution:SolutionSet;version:string}>|Readonly<{ok:false;issue:LinearIssue;side:'left'|'right'|'equation';version:string}>;
export type Equivalence=Readonly<{kind:'equivalent'|'not-equivalent'}>|Readonly<{kind:'undetermined';reason:'unsupported-equation'}>;
export interface LinearEngine{
 readonly version:string;
 reduce(expr:Expr):LinearResult;
 analyze(equation:Equation):EquationAnalysis;
 compare(first:EquationAnalysis,second:EquationAnalysis):Equivalence;
 equalForms(first:LinearForm,second:LinearForm):boolean;
}
const zero:Rational={numerator:'0',denominator:'1'},one:Rational={numerator:'1',denominator:'1'};
const form=(a:Rational,b:Rational):LinearForm=>({a,b});
const success=(a:Rational,b:Rational):LinearResult=>({ok:true,form:form(a,b)});
const issue=(code:LinearIssue['code'],message:string,span:Span):LinearResult=>({ok:false,issue:{code,message,span}});
/** Detect written variable denominators even if coefficients cancel: this is an explicit scope boundary. */
function containsVariable(e:Expr):boolean{
 switch(e.kind){
 case 'variable':return true;
 case 'literal':return false;
 case 'group':return containsVariable(e.expression);
 case 'unary':return containsVariable(e.operand);
 case 'binary':return containsVariable(e.left)||containsVariable(e.right);
 }
}
/** Deliberately restricted, exact affine analysis over the real numbers.
 * This is an educational-domain adapter, not a general CAS or a step validator. */
export function createLinearEngine(q:RationalArithmetic=rational):LinearEngine{
 function reduce(expr:Expr):LinearResult{
  try{
   switch(expr.kind){
    case 'literal':return success(zero,expr.value);
    case 'variable':return success(one,zero);
    case 'group':return reduce(expr.expression);
    case 'unary':{
     const r=reduce(expr.operand);if(!r.ok||expr.op==='+')return r;
     return success(q.neg(r.form.a),q.neg(r.form.b));
    }
    case 'binary':{
     const l=reduce(expr.left),r=reduce(expr.right);
     if(!l.ok)return l;if(!r.ok)return r;
     const a=l.form,b=r.form;
     switch(expr.op){
      case '+':return success(q.add(a.a,b.a),q.add(a.b,b.b));
      case '-':return success(q.sub(a.a,b.a),q.sub(a.b,b.b));
      case '*':{
       if(!q.isZero(a.a)&&!q.isZero(b.a))return issue('nonlinear-product','Product of two variable-dependent expressions is outside the linear domain',expr.span);
       return success(q.add(q.mul(a.a,b.b),q.mul(a.b,b.a)),q.mul(a.b,b.b));
      }
      case '/':{
       if(q.isZero(b.a)&&q.isZero(b.b))return issue('division-by-zero','Denominator simplifies to zero',expr.right.span);
       if(containsVariable(expr.right))return issue('variable-denominator','Written variable denominators are outside the initial linear domain',expr.right.span);
       return success(q.div(a.a,b.b),q.div(a.b,b.b));
      }
     }
    }
   }
  }catch(e){if(e instanceof ArithmeticError)return issue(e.code,e.message,expr.span);throw e;}
 }
 function analyze(equation:Equation):EquationAnalysis{
  const left=reduce(equation.left),right=reduce(equation.right);
  if(!left.ok)return {...left,side:'left',version:LINEAR_ENGINE_VERSION};
  if(!right.ok)return {...right,side:'right',version:LINEAR_ENGINE_VERSION};
  try{
   const difference=form(q.sub(left.form.a,right.form.a),q.sub(left.form.b,right.form.b));
   let canonical:LinearForm,solution:SolutionSet;
   if(q.isZero(difference.a)){
    const identity=q.isZero(difference.b);
    canonical=form(zero,identity?zero:one);
    solution={kind:identity?'identity':'contradiction'};
   }else{
    canonical=form(one,q.div(difference.b,difference.a));
    solution={kind:'unique',value:q.neg(canonical.b)};
   }
   return {ok:true,left:left.form,right:right.form,difference,canonical,solution,version:LINEAR_ENGINE_VERSION};
  }catch(e){if(e instanceof ArithmeticError)return {ok:false,issue:{code:e.code,message:e.message,span:equation.span},side:'equation',version:LINEAR_ENGINE_VERSION};throw e;}
 }
 function equalForms(a:LinearForm,b:LinearForm){return q.equal(a.a,b.a)&&q.equal(a.b,b.b);}
 return {version:LINEAR_ENGINE_VERSION,reduce,analyze,equalForms,compare(a,b){
  if(!a.ok||!b.ok)return {kind:'undetermined',reason:'unsupported-equation'};
  return {kind:equalForms(a.canonical,b.canonical)?'equivalent':'not-equivalent'};
 }};
}
export const linearEngine=createLinearEngine();
export function formatLinear(f:LinearForm):string{
 const {a,b}=f,an=formatRational(a),bn=formatRational(b);
 const term=a.numerator==='0'?'':an==='1'?'x':an==='-1'?'-x':(a.denominator==='1'?an:'('+an+')')+'x';
 if(!term)return bn;
 return b.numerator==='0'?term:term+(bn.startsWith('-')?' - '+bn.slice(1):' + '+bn);
}
export function formatSolution(s:SolutionSet):string{
 return s.kind==='unique'?'x = '+formatRational(s.value):s.kind==='identity'?'All real numbers':'No solution';
}
