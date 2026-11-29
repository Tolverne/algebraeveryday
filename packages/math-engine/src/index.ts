import Fraction from 'fraction.js';
import type {Rational} from '../../contracts/src/index.ts';

/** Library-independent exact arithmetic. Never accept a JavaScript floating-point number. */
export interface RationalArithmetic {
  fromLiteral(text:string):Rational;
  add(a:Rational,b:Rational):Rational;
  sub(a:Rational,b:Rational):Rational;
  mul(a:Rational,b:Rational):Rational;
  div(a:Rational,b:Rational):Rational;
  neg(a:Rational):Rational;
  equal(a:Rational,b:Rational):boolean;
  isZero(a:Rational):boolean;
}
export class ArithmeticError extends Error {
  readonly code:'invalid-rational'|'division-by-zero'|'resource-limit';
  constructor(code:ArithmeticError['code'],message:string){super(message);this.code=code;this.name='ArithmeticError';}
}
const LIMIT=2048;
const integer=/^-?\d+$/;
function checkInteger(s:string){if(typeof s!=='string'||s.length>LIMIT||!integer.test(s))throw new ArithmeticError('invalid-rational','Expected a bounded integer string');}
function unpack(r:Rational):Fraction{
  checkInteger(r.numerator);checkInteger(r.denominator);
  if(BigInt(r.denominator)===0n)throw new ArithmeticError('division-by-zero','Denominator cannot be zero');
  return new Fraction(BigInt(r.numerator),BigInt(r.denominator));
}
function pack(f:Fraction):Rational {
  const numerator=(f.s*f.n).toString(),denominator=f.d.toString();
  if(numerator.length>LIMIT||denominator.length>LIMIT)throw new ArithmeticError('resource-limit','Exact result exceeds the arithmetic size limit');
  return {numerator,denominator};
}
export const rational:RationalArithmetic={
  fromLiteral(text){
    if(typeof text!=='string'||text.length>LIMIT||!/^[-+]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(text))throw new ArithmeticError('invalid-rational','Expected an integer or finite decimal literal');
    const sign=text.startsWith('-')?-1n:1n;
    const [whole,decimal='']=text.replace(/^[-+]/,'').split('.');
    return pack(new Fraction(sign*BigInt((whole||'0')+decimal),10n**BigInt(decimal.length)));
  },
  add:(a,b)=>pack(unpack(a).add(unpack(b))),
  sub:(a,b)=>pack(unpack(a).sub(unpack(b))),
  mul:(a,b)=>pack(unpack(a).mul(unpack(b))),
  div(a,b){const denominator=unpack(b);if(denominator.n===0n)throw new ArithmeticError('division-by-zero','Cannot divide by zero');return pack(unpack(a).div(denominator));},
  neg:a=>pack(unpack(a).neg()),
  equal:(a,b)=>unpack(a).equals(unpack(b)),
  isZero:a=>unpack(a).n===0n,
};
export const formatRational=(r:Rational)=>r.denominator==='1'?r.numerator:r.numerator+'/'+r.denominator;
