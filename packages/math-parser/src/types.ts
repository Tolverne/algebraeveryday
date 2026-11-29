import type {Anchor,Rational} from '../../contracts/src/index.ts';
export type Span=Readonly<{start:number;end:number}>;
export type TokenKind='number'|'variable'|'operator'|'open'|'close'|'equals';
export type Token=Readonly<{kind:TokenKind;text:string;span:Span;implicit?:true}>;
export type Expr=
 | Readonly<{kind:'literal';value:Rational;raw:string;span:Span}>
 | Readonly<{kind:'variable';name:'x';span:Span}>
 | Readonly<{kind:'group';expression:Expr;span:Span}>
 | Readonly<{kind:'unary';op:'+'|'-';operand:Expr;operatorSpan:Span;span:Span}>
 | Readonly<{kind:'binary';op:'+'|'-'|'*'|'/';left:Expr;right:Expr;implicit:boolean;operatorSpan:Span;span:Span}>;
export type Equation=Readonly<{kind:'equation';left:Expr;right:Expr;equalsSpan:Span;span:Span}>;
export type MathIssue=Readonly<{code:'empty'|'unsupported-token'|'syntax'|'missing-equality'|'multiple-equalities'|'resource-limit'|'backend-error';message:string;span:Span}>;
export type ParseResult<T>=Readonly<{ok:true;ast:T;tokens:readonly Token[];source:string;parserVersion:string}>|Readonly<{ok:false;issue:MathIssue;source:string;parserVersion:string}>;
export interface MathParser{
  readonly version:string;
  parseExpression(source:string):ParseResult<Expr>;
  parseEquation(source:string):ParseResult<Equation>;
}
export type AnchoredSpan=Readonly<{span:Span;anchor:Anchor}>;
