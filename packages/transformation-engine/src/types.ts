import type {Anchor,Rational,Transcript} from '../../contracts/src/index.ts';
import type {Span} from '../../math-parser/src/types.ts';
import type {SolutionSet,LinearForm} from '../../math-engine/src/linear.ts';
export type WorkingRow=Readonly<{id:string;text:string;transcript?:Transcript;rowAnchor?:Anchor}>;
export type Evidence=Readonly<{rowId:string;span:Span;anchors:readonly Anchor[];localization:'symbol'|'row'|'text'}>;
export type OperationCode='repeat'|'swap-sides'|'equivalent-rewrite'|'expand-brackets'|'collect-like-terms'|'simplify-arithmetic'|'add-constant'|'add-variable-term'|'scale-both-sides'|'combined-inverse-operations'|'equivalent-unexplained';
export type Operation=Readonly<{code:OperationCode;support:'explicit'|'consistent'|'unexplained';message:string;amount?:Rational;term?:LinearForm;evidence:readonly Evidence[]}>;
export type DiagnosticCode='wrong-inverse-additive'|'one-sided-operation'|'wrong-divisor'|'subtract-instead-of-divide'|'arithmetic-slip'|'sign-error'|'solution-set-changed';
export type Diagnostic=Readonly<{code:DiagnosticCode;message:string;evidence:readonly Evidence[]}>;
export type Transition=Readonly<{
 version:string;fromId:string;toId:string;status:'valid'|'invalid'|'undetermined';
 originalRelation:'equivalent'|'not-equivalent'|'undetermined';
 previousSolution?:SolutionSet;currentSolution?:SolutionSet;
 orientation:'as-written'|'swapped'|'undetermined';
 operations:readonly Operation[];diagnostics:readonly Diagnostic[];
 issue?:Readonly<{rowId:string;code:string;message:string;evidence:Evidence}>;
}>;
export type SequenceAnalysis=Readonly<{version:string;promptId:string;transitions:readonly Transition[]}>;
