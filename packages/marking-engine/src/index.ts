import type {Annotation,Question,Rational,Anchor} from '../../contracts/src/index.ts';
import type {Equation,Expr,MathParser} from '../../math-parser/src/types.ts';
import {mathParser} from '../../math-parser/src/index.ts';
import {linearEngine,type LinearEngine,type EquationAnalysis,type LinearForm} from '../../math-engine/src/linear.ts';
import {rational,ArithmeticError,type RationalArithmetic} from '../../math-engine/src/index.ts';
import {transformationEngine,evidenceForRow,type TransformationEngine,type Evidence,type Transition,type WorkingRow} from '../../transformation-engine/src/index.ts';
import {rubricFor,RUBRIC_VERSION} from './rubrics.ts';
import type {MarkingEngine,MarkingRow,DetailedMarking,CriterionResult,Criterion,CriterionId,Feedback,Rubric} from './types.ts';
export * from './types.ts';
export * from './rubrics.ts';
export const MARKING_VERSION='criterion-marking-v1';
type Good=Extract<EquationAnalysis,{ok:true}>;
type Parsed={row:WorkingRow;ast:Equation;analysis:Good};
type Simple={variable:LinearForm;constant:LinearForm;variableExpr:Expr;constantExpr:Expr};
const one:Rational={numerator:'1',denominator:'1'};
const ungroup=(e:Expr):Expr=>e.kind==='group'?ungroup(e.expression):e;
function hasX(e:Expr):boolean{
 return e.kind==='variable'||(e.kind==='group'&&hasX(e.expression))||(e.kind==='unary'&&hasX(e.operand))||(e.kind==='binary'&&(hasX(e.left)||hasX(e.right)));
}
// Initial prompt grammar: one monomial and optional additive constant, or
// x divided by a constant. A reduced equivalent with brackets/both sides
// is not silently promoted into a supported question family.
function monomial(e:Expr):boolean{
 e=ungroup(e);if(e.kind==='variable')return true;
 if(e.kind==='unary')return monomial(e.operand);
 if(e.kind!=='binary')return false;
 return (e.op==='*'&&((ungroup(e.left).kind==='variable'&&!hasX(e.right))||(ungroup(e.right).kind==='variable'&&!hasX(e.left))))||(e.op==='/'&&ungroup(e.left).kind==='variable'&&!hasX(e.right));
}
function simplePromptShape(e:Expr):boolean{
 e=ungroup(e);if(monomial(e))return true;
 return e.kind==='binary'&&(e.op==='+'||e.op==='-')&&((monomial(e.left)&&!hasX(e.right))||(e.op==='+'&&!hasX(e.left)&&monomial(e.right)));
}
function unionAnchors(evidence:readonly Evidence[]):Anchor[]{
 const groups=new Map<string,Set<string>>();
 for(const ev of evidence)for(const a of ev.anchors){
  const ids=groups.get(a.rowId)??new Set<string>();for(const id of a.strokeIds)ids.add(id);groups.set(a.rowId,ids);
 }
 return [...groups].map(([rowId,ids])=>({rowId,strokeIds:[...ids]}));
}
function annotations(feedback:readonly Feedback[]):Annotation[]{
 return feedback.flatMap(f=>{
  const anchors=unionAnchors(f.evidence);
  return anchors.map((anchor,i)=>({anchor,kind:f.kind,code:f.code,message:f.message,criterionId:f.criterionId,marks:i===0?f.marks:0,ecf:f.ecf}));
 });
}
const whole=(row:WorkingRow)=>evidenceForRow(row,{start:0,end:row.text.length});
export function createMarkingEngine(parser:MathParser=mathParser,linear:LinearEngine=linearEngine,transformation:TransformationEngine=transformationEngine,q:RationalArithmetic=rational):MarkingEngine{
 const eq=q.equal,z=q.isZero;
 function parse(row:WorkingRow):Parsed|null{
  const p=parser.parseEquation(row.text);if(!p.ok)return null;
  const a=linear.analyze(p.ast);return a.ok?{row,ast:p.ast,analysis:a}:null;
 }
 function simple(p:Parsed):Simple|null{
  const {left,right}=p.analysis;
  if(!z(left.a)&&z(right.a)&&!hasX(p.ast.right))return {variable:left,constant:right,variableExpr:p.ast.left,constantExpr:p.ast.right};
  if(!z(right.a)&&z(left.a)&&!hasX(p.ast.left))return {variable:right,constant:left,variableExpr:p.ast.right,constantExpr:p.ast.left};
  return null;
 }
 function explicitAnswer(p:Parsed|null):boolean{
  if(!p)return false;const s=simple(p);return !!s&&ungroup(s.variableExpr).kind==='variable';
 }
 function familyMatches(s:Simple,r:Rubric):boolean{
  if(!simplePromptShape(s.variableExpr))return false;
  return r.id==='linear-additive'?eq(s.variable.a,one)&&!z(s.variable.b):
    r.id==='linear-scaling'?!eq(s.variable.a,one)&&z(s.variable.b):
    !eq(s.variable.a,one)&&!z(s.variable.b);
 }
 function result(r:Rubric|undefined,status:DetailedMarking['status'],criteria:CriterionResult[],feedback:Feedback[],transitions:readonly Transition[],maxMarks:number):DetailedMarking{
  return {status,marks:status==='graded'?criteria.reduce((n,c)=>n+(c.marks??0),0):null,maxMarks,rubricVersion:r?.version??RUBRIC_VERSION,rubricId:r?.id??null,engineVersion:MARKING_VERSION,criteria,feedback,transitions,annotations:annotations(feedback)};
 }
 function pending(r:Rubric|undefined,status:'pending'|'unsupported',message:string,evidence:Evidence[],maxMarks:number,transitions:readonly Transition[]=[]):DetailedMarking{
  return result(r,status,(r?.criteria??[]).map(c=>({id:c.id,description:c.description,maxMarks:1,marks:null,status:'pending',ecf:false,message:'Not assessed until the attempt can be evaluated.',evidence:[]})),[{kind:'clarification',code:status==='pending'?'clarification-required':'unsupported-rubric',message,marks:0,evidence}],transitions,maxMarks);
 }
 function mark(question:Question,rows:readonly MarkingRow[]):DetailedMarking{
  const r=rubricFor(question.family),prompt={id:'question:'+question.id,text:question.prompt};
  const max=r?.criteria.length??question.maxMarks;
  if(!r)return pending(undefined,'unsupported','This question family does not yet have a marking rubric.',[],max);
  if(![RUBRIC_VERSION,'v1-planned','m2.1b-planned'].includes(question.rubricVersion)||question.maxMarks!==max)return pending(r,'unsupported','Question rubric version or mark maximum is incompatible.',[],max);
  try{
   const original=parse(prompt),initial=original&&simple(original);
   if(!original||!initial||original.analysis.solution.kind!=='unique'||!familyMatches(initial,r)||!eq(original.analysis.solution.value,question.solution))
    return pending(r,'unsupported','Question structure or supplied solution does not match this rubric.',[],max);
   if(rows.length>100||new Set(rows.map(row=>row.id)).size!==rows.length||rows.some(row=>row.id===prompt.id))
    return pending(r,'pending','Too many rows or duplicate row identifiers; review the attempt.',[],max);
   const uncertain=rows.filter(row=>row.state!=='confirmed');
   if(uncertain.length)return pending(r,'pending','Confirm or redraw uncertain working before any marks are assigned.',uncertain.map(whole),max);
   const parsed=rows.map(parse);
   const transitions=transformation.analyzeSequence(prompt,rows).transitions;
   if(parsed.some(p=>!p)||transitions.some(t=>t.status==='undetermined')){
    const ev=transitions.flatMap(t=>t.issue?[t.issue.evidence]:[]);
    return pending(r,'pending','Some working is incomplete or outside the supported mathematical domain. Clarify before marking.',ev,max,transitions);
   }
   const awarded=new Map<CriterionId,CriterionResult>(),feedback:Feedback[]=[];
   function award(c:Criterion,t:Transition,ev:readonly Evidence[],ecf:boolean){
    if(awarded.has(c.id))return;
    const message=c.kind==='accuracy'?'Final explicit solution agrees with the original question.':c.description+(ecf?' (error carried forward).':'.');
    awarded.set(c.id,{id:c.id,description:c.description,maxMarks:1,marks:1,status:'awarded',ecf,message,evidence:ev});
    feedback.push({kind:c.kind,code:c.kind==='accuracy'?'correct-final-answer':c.rule,message,marks:1,criterionId:c.id,ecf,evidence:ev});
   }
   let previous=original,materialIntermediate=false;
   for(let i=0;i<rows.length;i++){
    const current=parsed[i]!,t=transitions[i],before=simple(previous),after=simple(current);
    for(const d of t.diagnostics)feedback.push({kind:'error',code:d.code,message:d.message,marks:0,evidence:d.evidence});
    if(t.status==='valid'&&before&&after){
     const ecf=t.originalRelation==='not-equivalent';
     for(const o of t.operations){
      if(o.support==='unexplained')continue;
      // A bare solved value immediately after the question (or only repeats,
      // side swaps or value-preserving rewrites) is not method evidence.
      const eligible=o.support==='explicit'||materialIntermediate||!explicitAnswer(current);
      if(!eligible)continue;
      for(const c of r.criteria){
       if(c.kind!=='method')continue;
       if(o.code==='combined-inverse-operations'&&r.id==='linear-two-step'&&!z(before.variable.b)&&!eq(before.variable.a,one)&&z(after.variable.b)&&eq(after.variable.a,one)){
        award(c,t,o.evidence,ecf);continue;
       }
       if(c.rule==='remove-additive'&&o.code==='add-constant'&&o.amount&&!z(before.variable.b)&&z(after.variable.b)&&eq(before.variable.a,after.variable.a)&&eq(o.amount,q.neg(before.variable.b)))
        award(c,t,o.evidence,ecf);
       if(c.rule==='normalize-coefficient'&&o.code==='scale-both-sides'&&o.amount&&!eq(before.variable.a,one)&&eq(after.variable.a,one)&&eq(o.amount,q.div(one,before.variable.a)))
        award(c,t,o.evidence,ecf);
      }
     }
    }
    // A previous non-answer row must show a genuinely changed reduced form;
    // merely repeating/reversing/simplifying the prompt cannot unlock method.
    if(after&&!explicitAnswer(current)&&(!linear.equalForms(after.variable,initial.variable)||!linear.equalForms(after.constant,initial.constant)))materialIntermediate=true;
    previous=current;
   }
   const final=parsed.at(-1),last=transitions.at(-1);
   const accuracy=r.criteria.find(c=>c.kind==='accuracy')!;
   if(final&&last&&explicitAnswer(final)&&last.originalRelation==='equivalent'){
    const s=simple(final)!;award(accuracy,last,[evidenceForRow(final.row,s.constantExpr.span)],false);
   }else if(final){
    feedback.push({kind:'error',code:explicitAnswer(final)?'incorrect-final-answer':'solution-not-isolated',message:explicitAnswer(final)?'The final solution does not agree with the original question.':'Write the final solution with x isolated.',marks:0,evidence:[whole(final.row)]});
   }
   const criteria=r.criteria.map(c=>awarded.get(c.id)??{id:c.id,description:c.description,maxMarks:1 as const,marks:0 as const,status:'not-awarded' as const,ecf:false,message:c.kind==='accuracy'?'No correct explicit final solution.':'Required method is not demonstrated by the written working.',evidence:[]});
   return result(r,'graded',criteria,feedback,transitions,max);
  }catch(e){if(e instanceof ArithmeticError)return pending(r,'pending','Exact arithmetic limit or invalid rational metadata: '+e.message,[],max);throw e;}
 }
 return {version:MARKING_VERSION,mark};
}
export const markingEngine=createMarkingEngine();
/** Lab helper, not the student generator. Infer only the initial supported
 * prompt shapes, and derive the exact solution instead of trusting UI input. */
export function questionFromPrompt(text:string):Question|null{
 const parsed=mathParser.parseEquation(text);if(!parsed.ok)return null;
 const a=linearEngine.analyze(parsed.ast);if(!a.ok||a.solution.kind!=='unique')return null;
 const v=!rational.isZero(a.left.a)&&rational.isZero(a.right.a)&&!hasX(parsed.ast.right)?{form:a.left,expr:parsed.ast.left}:!rational.isZero(a.right.a)&&rational.isZero(a.left.a)&&!hasX(parsed.ast.left)?{form:a.right,expr:parsed.ast.right}:null;
 if(!v||!simplePromptShape(v.expr))return null;
 const unit=rational.equal(v.form.a,one),noConstant=rational.isZero(v.form.b);
 if(unit&&noConstant)return null;
 const family=unit?'linear-add-subtract':noConstant?'linear-multiply':'linear-two-step';
 const rubric=rubricFor(family)!;
 return {id:'lab',seed:'lab',family,version:'lab-v1',prompt:text,skills:[family],solution:a.solution.value,rubricVersion:RUBRIC_VERSION,maxMarks:rubric.criteria.length};
}
