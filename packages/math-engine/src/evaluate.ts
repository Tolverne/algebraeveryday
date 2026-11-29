import type {Expr} from '../../math-parser/src/types.ts';
import type {Rational} from '../../contracts/src/index.ts';
import {rational,ArithmeticError,type RationalArithmetic} from './index.ts';
export type Evaluation=Readonly<{ok:true;value:Rational}>|Readonly<{ok:false;code:'variable'|'division-by-zero'|'resource-limit'|'invalid-rational';message:string;span:Expr['span']}>;
/** Exact constant-subexpression evaluation, not equation solving or simplification. */
export function evaluateConstant(expr:Expr,arithmetic:RationalArithmetic=rational):Evaluation{
 if(expr.kind==='literal')return {ok:true,value:expr.value};
 if(expr.kind==='variable')return {ok:false,code:'variable',message:'Expression contains a variable',span:expr.span};
 if(expr.kind==='group')return evaluateConstant(expr.expression,arithmetic);
 if(expr.kind==='unary'){
   const v=evaluateConstant(expr.operand,arithmetic);if(!v.ok)return v;
   try{return {ok:true,value:expr.op==='-'?arithmetic.neg(v.value):v.value};}catch(e){if(e instanceof ArithmeticError)return {ok:false,code:e.code,message:e.message,span:expr.span};throw e;}
 }
 const a=evaluateConstant(expr.left,arithmetic),b=evaluateConstant(expr.right,arithmetic);
 if(!a.ok)return a;if(!b.ok)return b;
 try{return {ok:true,value:arithmetic[({'+':'add','-':'sub','*':'mul','/':'div'} as const)[expr.op]](a.value,b.value)};}
 catch(e){if(e instanceof ArithmeticError)return {ok:false,code:e.code,message:e.message,span:expr.op==='/'?expr.right.span:expr.span};throw e;}
}
