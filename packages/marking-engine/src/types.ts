import type {MarkingResult,Question} from '../../contracts/src/index.ts';
import type {WorkingRow,Evidence,Transition} from '../../transformation-engine/src/types.ts';
export type MarkingRow=WorkingRow & Readonly<{state:'confirmed'|'ambiguous'|'unavailable'|'unsupported'}>;
export type CriterionId='M1'|'M2'|'A1';
export type Criterion=Readonly<{id:CriterionId;kind:'method'|'accuracy';description:string;maxMarks:1;rule:'remove-additive'|'normalize-coefficient'|'final-answer'}>;
export type Rubric=Readonly<{id:string;version:string;families:readonly string[];criteria:readonly Criterion[]}>;
export type CriterionResult=Readonly<{id:CriterionId;description:string;maxMarks:1;marks:0|1|null;status:'awarded'|'not-awarded'|'pending';ecf:boolean;message:string;evidence:readonly Evidence[]}>;
export type Feedback=Readonly<{kind:'method'|'accuracy'|'error'|'clarification';code:string;message:string;marks:number;criterionId?:CriterionId;ecf?:boolean;evidence:readonly Evidence[]}>;
export type DetailedMarking=MarkingResult & Readonly<{rubricId:string|null;engineVersion:string;criteria:readonly CriterionResult[];feedback:readonly Feedback[];transitions:readonly Transition[]}>;
export interface MarkingEngine{readonly version:string;mark(question:Question,rows:readonly MarkingRow[]):DetailedMarking}
