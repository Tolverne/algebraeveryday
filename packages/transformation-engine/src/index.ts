import type {Rational} from '../../contracts/src/index.ts';
import type {Equation,Expr,MathParser,Span} from '../../math-parser/src/types.ts';
import {mathParser,transcriptSpans,anchorsForSpan} from '../../math-parser/src/index.ts';
import {rational,formatRational,ArithmeticError,type RationalArithmetic} from '../../math-engine/src/index.ts';
import {linearEngine,type LinearEngine,type LinearForm,type EquationAnalysis} from '../../math-engine/src/linear.ts';
import type {WorkingRow,Evidence,Operation,OperationCode,Diagnostic,DiagnosticCode,Transition,SequenceAnalysis} from './types.ts';
export * from './types.ts';
export const TRANSFORMATION_VERSION='linear-transitions-v1';
type Good=Extract<EquationAnalysis,{ok:true}>;
type Prepared={row:WorkingRow;ast:Equation;analysis:Good}|{row:WorkingRow;issue:{code:string;message:string;span:Span}};
type Ready=Extract<Prepared,{ast:Equation}>;
type Side={old:Expr;next:Expr;before:LinearForm;after:LinearForm};
const zero:Rational={numerator:'0',denominator:'1'},one:Rational={numerator:'1',denominator:'1'};
const ungroup=(e:Expr):Expr=>e.kind==='group'?ungroup(e.expression):e;
// Structural comparison ignores redundant grouping but not signs, operand order or operations.
function shape(e:Expr):string{
 e=ungroup(e);
 switch(e.kind){
 case 'literal':return 'n:'+e.value.numerator+'/'+e.value.denominator;
 case 'variable':return 'x';
 case 'unary':return '('+e.op+shape(e.operand)+')';
 case 'binary':return '('+shape(e.left)+e.op+shape(e.right)+')';
 case 'group':return shape(e.expression);
 }
}
const same=(a:Expr,b:Expr)=>shape(a)===shape(b);
function containsX(e:Expr):boolean{
 return e.kind==='variable'||(e.kind==='group'&&containsX(e.expression))||(e.kind==='unary'&&containsX(e.operand))||(e.kind==='binary'&&(containsX(e.left)||containsX(e.right)));
}
function terms(e:Expr):Expr[]{
 e=ungroup(e);return e.kind==='binary'&&(e.op==='+'||e.op==='-')?[...terms(e.left),...terms(e.right)]:[e];
}
function hasDistribution(e:Expr):boolean{
 e=ungroup(e);
 if(e.kind==='binary'){
  const a=ungroup(e.left),b=ungroup(e.right);
  const sum=(n:Expr)=>n.kind==='binary'&&(n.op==='+'||n.op==='-');
  return (e.op==='*'&&((!containsX(a)&&sum(b))||(!containsX(b)&&sum(a))))||hasDistribution(a)||hasDistribution(b);
 }
 return e.kind==='unary'&&hasDistribution(e.operand);
}
export function evidenceForRow(row:WorkingRow,span:Span):Evidence{
 const t=row.transcript;
 // Only trust exact text alignment and anchors belonging to this row. If a real
 // whole-row anchor is supplied, require all symbol stroke IDs to belong to it.
 const whole=row.rowAnchor?.rowId===row.id&&row.rowAnchor.strokeIds.length?row.rowAnchor:undefined;
 if(t?.text===row.text&&t.symbols.every(s=>s.anchor.rowId===row.id&&s.anchor.strokeIds.length>0&&(!whole||s.anchor.strokeIds.every(id=>whole.strokeIds.includes(id))))){
  const alignment=transcriptSpans(t);
  if(alignment){
   const anchors=anchorsForSpan(span,alignment);
   if(anchors.length)return {rowId:row.id,span,anchors,localization:'symbol'};
  }
 }
 return {rowId:row.id,span,anchors:whole?[whole]:[],localization:whole?'row':'text'};
}
export interface TransformationEngine{
 readonly version:string;
 compare(previous:WorkingRow,current:WorkingRow,original?:WorkingRow):Transition;
 analyzeSequence(prompt:WorkingRow,rows:readonly WorkingRow[]):SequenceAnalysis;
}
export function createTransformationEngine(parser:MathParser=mathParser,linear:LinearEngine=linearEngine,q:RationalArithmetic=rational):TransformationEngine{
 const eq=q.equal,z=q.isZero;
 const equal=(a:LinearForm,b:LinearForm)=>linear.equalForms(a,b);
 const sub=(a:LinearForm,b:LinearForm):LinearForm=>({a:q.sub(a.a,b.a),b:q.sub(a.b,b.b)});
 const scale=(a:LinearForm,k:Rational):LinearForm=>({a:q.mul(a.a,k),b:q.mul(a.b,k)});
 const unchanged=(s:Side)=>equal(s.before,s.after);
 function prepare(row:WorkingRow):Prepared{
  const p=parser.parseEquation(row.text);if(!p.ok)return {row,issue:p.issue};
  const a=linear.analyze(p.ast);return a.ok?{row,ast:p.ast,analysis:a}:{row,issue:a.issue};
 }
 const ready=(p:Prepared):p is Ready=>'ast' in p;
 function scalar(e:Expr):Rational|null{
  if(containsX(e))return null;
  const r=linear.reduce(e);return r.ok&&z(r.form.a)?r.form.b:null;
 }
 function isX(e:Expr){return ungroup(e).kind==='variable';}
 function additiveOperand(s:Side,delta:LinearForm):boolean{
  const n=ungroup(s.next);
  if(n.kind!=='binary'||(n.op!=='+'&&n.op!=='-'))return false;
  const term=(e:Expr,negative=false)=>{const r=linear.reduce(e);return r.ok&&equal(negative?scale(r.form,q.neg(one)):r.form,delta);};
  return (same(s.old,n.left)&&term(n.right,n.op==='-'))||(n.op==='+'&&same(s.old,n.right)&&term(n.left));
 }
 function scaleOperand(s:Side,k:Rational):boolean{
  const n=ungroup(s.next);if(n.kind!=='binary')return false;
  const factor=(e:Expr,divide=false)=>{const v=scalar(e);return v!==null&&!z(v)&&eq(divide?q.div(one,v):v,k);};
  return (n.op==='*'&&((same(s.old,n.left)&&factor(n.right))||(same(s.old,n.right)&&factor(n.left))))||(n.op==='/'&&same(s.old,n.left)&&factor(n.right,true));
 }
 function factorFor(sides:Side[]):Rational|null{
  for(const s of sides)for(const key of ['a','b'] as const)if(!z(s.before[key])){
   const k=q.div(s.after[key],s.before[key]);
   return !z(k)&&!eq(k,one)&&sides.every(v=>equal(scale(v.before,k),v.after))?k:null;
  }
  return null;
 }
 function orient(p:Ready,c:Ready,swapped:boolean):Side[]{
  const a=p.analysis,b=c.analysis;
  return swapped?[{old:p.ast.left,next:c.ast.right,before:a.left,after:b.right},{old:p.ast.right,next:c.ast.left,before:a.right,after:b.left}]
   :[{old:p.ast.left,next:c.ast.left,before:a.left,after:b.left},{old:p.ast.right,next:c.ast.right,before:a.right,after:b.right}];
 }
 // A narrowly scoped recognizable ax+b=c -> x=... pattern. Both orientations.
 function simple(sides:Side[]):{variable:Side;constant:Side}|null{
  for(let i=0;i<2;i++){const v=sides[i],c=sides[1-i];if(!z(v.before.a)&&z(c.before.a))return {variable:v,constant:c};}
  return null;
 }
 function explicitCombined(sides:Side[]):boolean{
  const s=simple(sides);if(!s)return false;
  const {variable:v,constant:c}=s,a=v.before.a,b=v.before.b;
  if(z(b)||eq(a,one)||!isX(v.next)||!z(c.after.a))return false;
  // Only claim combined evidence for the actual written inverse operations:
  // (old RHS - b)/a or an equivalent explicitly signed addition.
  const n=ungroup(c.next);if(n.kind!=='binary'||n.op!=='/')return false;
  const divisor=scalar(n.right),num=ungroup(n.left);
  if(divisor===null||!eq(divisor,a)||num.kind!=='binary'||(num.op!=='+'&&num.op!=='-'))return false;
  if(!same(num.left,c.old))return false;
  const operand=scalar(num.right);return operand!==null&&eq(num.op==='-'?q.neg(operand):operand,q.neg(b));
 }
 function op(row:WorkingRow,code:OperationCode,support:Operation['support'],message:string,sides:Side[],extra:Partial<Pick<Operation,'amount'|'term'>>={}):Operation{
  return {code,support,message,...extra,evidence:sides.map(s=>evidenceForRow(row,s.next.span))};
 }
 function operations(row:WorkingRow,sides:Side[],swapped:boolean):Operation[]{
  const [l,r]=sides;
  if(sides.every(s=>same(s.old,s.next)))return [op(row,swapped?'swap-sides':'repeat','explicit',swapped?'The two sides have been exchanged.':'The equation has been repeated.',sides)];
  if(sides.every(unchanged)){
   const changed=sides.filter(s=>!same(s.old,s.next));
   const rewrite:Operation[]=[];
   for(const s of changed){
    const oldTerms=terms(s.old),newTerms=terms(s.next);
    if(hasDistribution(s.old)&&!hasDistribution(s.next)&&newTerms.length>oldTerms.length)rewrite.push(op(row,'expand-brackets','consistent','The written rewrite is consistent with expanding brackets.',[s]));
    else if(oldTerms.filter(containsX).length>newTerms.filter(containsX).length)rewrite.push(op(row,'collect-like-terms','consistent','The written rewrite is consistent with collecting variable terms.',[s]));
    else if(!containsX(s.old)&&!same(s.old,s.next)&&ungroup(s.next).kind==='literal')rewrite.push(op(row,'simplify-arithmetic','consistent','The constant expression has been simplified to the same exact value.',[s]));
    else rewrite.push(op(row,'equivalent-rewrite','consistent','The expression has been rewritten without changing its value.',[s]));
   }
   return rewrite;
  }
  if(explicitCombined(sides))return [op(row,'combined-inverse-operations','explicit','Both inverse operations are visible in the written expression.',sides)];
  const s=simple(sides);
  // A direct final value after two-step work does not establish either method.
  if(s&&!z(s.variable.before.b)&&!eq(s.variable.before.a,one)&&isX(s.variable.next)&&!containsX(s.constant.next)){
   return [op(row,'equivalent-unexplained','unexplained','The solution is equivalent, but the intermediate inverse operations are not demonstrated.',sides)];
  }
  const dl=sub(l.after,l.before),dr=sub(r.after,r.before),k=factorFor(sides);
  const candidates:Operation[]=[];
  if(equal(dl,dr)){
   if(z(dl.a)&&!z(dl.b)){
    const explicit=sides.some(s=>additiveOperand(s,dl));
    candidates.push(op(row,'add-constant',explicit?'explicit':'consistent',(explicit?'Written operation: ':'Consistent with ')+'adding '+formatRational(dl.b)+' to both sides.',sides,{amount:dl.b,term:dl}));
   }else if(!z(dl.a)&&z(dl.b)){
    const explicit=sides.some(s=>additiveOperand(s,dl));
    candidates.push(op(row,'add-variable-term',explicit?'explicit':'consistent','Consistent with adding ('+formatRational(dl.a)+')x to both sides.',sides,{term:dl}));
   }
  }
  if(k!==null){
   const explicit=sides.some(s=>scaleOperand(s,k));
   candidates.push(op(row,'scale-both-sides',explicit?'explicit':'consistent',(explicit?'Written operation: ':'Consistent with ')+'multiplying both sides by '+formatRational(k)+' (nonzero).',sides,{amount:k}));
  }
  // If several operations explain a degenerate case, don't invent a unique method.
  const explicit=candidates.filter(c=>c.support==='explicit');
  if(explicit.length===1)return explicit;
  if(candidates.length===1)return candidates;
  return [op(row,'equivalent-unexplained','unexplained',candidates.length?'Several operations could explain this step; no unique method is established.':'The equations are equivalent; a single supported operation is not established.',sides)];
 }
 function diagnostic(row:WorkingRow,code:DiagnosticCode,message:string,span:Span):Diagnostic{return {code,message,evidence:[evidenceForRow(row,span)]};}
 // A single changed constant subtree with unchanged surrounding AST. This
 // detects a possible arithmetic slip without assuming how a number was obtained.
 function slip(old:Expr,next:Expr):Span|null{
  old=ungroup(old);next=ungroup(next);
  if(same(old,next))return null;
  if(!containsX(old)&&!containsX(next)&&old.kind==='binary'&&(next.kind==='literal'||next.kind==='unary')){
   const a=scalar(old),b=scalar(next);if(a!==null&&b!==null&&!eq(a,b))return next.span;
  }
  if(old.kind==='binary'&&next.kind==='binary'&&old.op===next.op){
   if(same(old.left,next.left))return slip(old.right,next.right);
   if(same(old.right,next.right))return slip(old.left,next.left);
  }
  if(old.kind==='unary'&&next.kind==='unary'&&old.op===next.op)return slip(old.operand,next.operand);
  return null;
 }
 function diagnostics(row:WorkingRow,sides:Side[]):Diagnostic[]{
  const found:Diagnostic[]=[];
  const push=(code:DiagnosticCode,message:string,span:Span)=>found.push(diagnostic(row,code,message,span));
  const s=simple(sides);
  if(s){
   const {variable:v,constant:c}=s,a=v.before.a,b=v.before.b;
   if(!z(b)&&eq(v.after.a,a)&&z(v.after.b)&&z(c.after.a)&&eq(c.after.b,q.add(c.before.b,b)))
    push('wrong-inverse-additive','Possible wrong inverse operation: remove the constant using its opposite sign on both sides.',c.next.span);
   if(z(b)&&!eq(a,one)&&isX(v.next)&&z(c.after.a)){
    const n=ungroup(c.next);
    if(n.kind==='binary'&&n.op==='/'&&same(n.left,c.old)){
     const d=scalar(n.right);if(d!==null&&!z(d)&&!eq(d,a))push('wrong-divisor','Possible incorrect divisor: divide by the coefficient of x.',n.right.span);
    }
    if(eq(c.after.b,q.sub(c.before.b,a)))push('subtract-instead-of-divide','Possible subtraction instead of division: undo multiplication by dividing by the coefficient.',c.next.span);
   }
  }
  for(const s of sides){
   const other=sides.find(v=>v!==s)!;
   if(unchanged(other)&&!unchanged(s)){
    const sp=slip(s.old,s.next);
    if(sp)push('arithmetic-slip','Possible arithmetic slip in the changed constant expression.',sp);
    // Specific sign-flip of a nonzero entire constant, with the other side unchanged.
    if(!containsX(s.old)&&!containsX(s.next)&&!z(s.before.b)&&eq(s.after.b,q.neg(s.before.b)))push('sign-error','Possible sign error: the constant changed to its opposite.',s.next.span);
    if(!sp)push('one-sided-operation','Only one reduced side changed. Check that both sides remain balanced.',s.next.span);
   }
  }
  // Specific patterns can overlap; retain alternatives, not a claim about the student's intent.
  return found.length?found:[diagnostic(row,'solution-set-changed','The equations have different solution sets. Check the operation on both sides.',{start:0,end:row.text.length})];
 }
 function comparePrepared(p:Prepared,c:Prepared,original:Prepared):Transition{
  const base={version:TRANSFORMATION_VERSION,fromId:p.row.id,toId:c.row.id};
  const originalRelation=ready(c)&&ready(original)?linear.compare(original.analysis,c.analysis).kind:'undetermined';
  const relation=originalRelation;
  if(!ready(p)||!ready(c)){
   const bad=!ready(p)?p:!ready(c)?c:null;
   if(!bad)throw new Error('Unreachable');
   return {...base,status:'undetermined',originalRelation:relation,orientation:'undetermined',operations:[],diagnostics:[],issue:{rowId:bad.row.id,code:bad.issue.code,message:bad.issue.message,evidence:evidenceForRow(bad.row,bad.issue.span)}};
  }
  const status=linear.compare(p.analysis,c.analysis).kind==='equivalent'?'valid':'invalid';
  const common={...base,status,originalRelation:relation,previousSolution:p.analysis.solution,currentSolution:c.analysis.solution} as const;
  try{
   const direct=orient(p,c,false),reverse=orient(p,c,true);
   // Orientation is chosen using unchanged structure/value, then operation
   // evidence. No original-solution correctness is used to select a reading.
   const rank=(s:Side[])=>s.reduce((n,v)=>n+(same(v.old,v.next)?16:unchanged(v)?8:0)+(z(v.before.a)===z(v.after.a)?1:0),0);
   if(status==='valid'){
    if(p.analysis.solution.kind!=='unique'&&c.analysis.solution.kind!=='unique'&&!direct.every(unchanged)&&!reverse.every(unchanged)){
     return {...common,orientation:'undetermined',operations:[op(c.row,'equivalent-unexplained','unexplained','Same degenerate solution set; no method is established.',direct)],diagnostics:[]};
    }
    const a=operations(c.row,direct,false),b=operations(c.row,reverse,true);
    const weight=(ops:Operation[])=>Math.max(...ops.map(o=>o.code==='repeat'||o.code==='swap-sides'?5:o.support==='explicit'?4:o.support==='consistent'?2:0));
    const sa=rank(direct)*10+weight(a),sb=rank(reverse)*10+weight(b);
    if(sa===sb&&a.map(o=>o.code).join()!==b.map(o=>o.code).join())
      return {...common,orientation:'undetermined',operations:[op(c.row,'equivalent-unexplained','unexplained','Equivalent equations; the orientation or operation is ambiguous.',direct)],diagnostics:[]};
    return {...common,orientation:sb>sa?'swapped':'as-written',operations:sb>sa?b:a,diagnostics:[]};
   }
   const a=rank(direct),b=rank(reverse);
   if(a===b){
    // Only report a specific hypothesis if both orientations agree on its code
    // and exact written location. Otherwise generic balance feedback.
    const da=diagnostics(c.row,direct),db=diagnostics(c.row,reverse);
    const overlap=da.filter(x=>db.some(y=>x.code===y.code&&x.evidence[0].span.start===y.evidence[0].span.start&&x.evidence[0].span.end===y.evidence[0].span.end));
    return {...common,orientation:'undetermined',operations:[],diagnostics:overlap.length?overlap:[diagnostic(c.row,'solution-set-changed','The equations have different solution sets. Check both sides.',c.ast.span)]};
   }
   return {...common,orientation:b>a?'swapped':'as-written',operations:[],diagnostics:diagnostics(c.row,b>a?reverse:direct)};
  }catch(e){
   if(!(e instanceof ArithmeticError))throw e;
   return {...common,status:'undetermined',orientation:'undetermined',operations:[],diagnostics:[],issue:{rowId:c.row.id,code:e.code,message:e.message,evidence:evidenceForRow(c.row,c.ast.span)}};
  }
 }
 return {version:TRANSFORMATION_VERSION,compare(previous,current,original=previous){return comparePrepared(prepare(previous),prepare(current),prepare(original));},
  analyzeSequence(prompt,rows){
   const original=prepare(prompt);let previous=original;const transitions:Transition[]=[];
   for(const row of rows){const current=prepare(row);transitions.push(comparePrepared(previous,current,original));previous=current;}
   return {version:TRANSFORMATION_VERSION,promptId:prompt.id,transitions};
  }};
}
export const transformationEngine=createTransformationEngine();
