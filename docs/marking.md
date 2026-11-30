# Mathematics and marking specification

## Question model
Versioned family, seed, prompt, skill tags, exact solution, difficulty and rubric. Generate by choosing solution s, a != 0, b then c=as+b; use deterministic seeded RNG and reject out-of-range values. Include one-step variants, negatives, zero solution, nonzero division, later rational solutions and variables on both sides. Use exact reduced rationals (BigInt numerator/positive denominator); serialize as decimal strings, never float equality.

## Parsing and validity
Restricted grammar with integer/rational literals, x, unary signs, implicit multiplication, parentheses, + - * / and exactly one equality; no eval. Keep source spans and symbol IDs before normalization. Reject unsupported/nonlinear operations, division by zero, variable denominator (out of initial scope), malformed/incomplete input. Normalize lhs-rhs to Ax+B; distinguish unique solution, identity and contradiction. Equivalent nondegenerate equations satisfy A1 B2 = A2 B1; identities/contradictions separately. Validate written equation, not just final solution. Equivalence is necessary but not always evidence of a specific technique.

## Rubric v1
Two-step question: M1 remove additive term, M2 isolate variable, A1 final correct explicit solution. One-step: M1 technique, A1 answer. A mark is awarded once per criterion, never per duplicated line. Award combined steps only when evidence is explicit (e.g. x=(7-3)/2); final answer alone earns A1 only. Accept equivalent reordered expressions and alternate valid methods if evidence matches rubric. ECF: subsequent method credit can be earned on a wrong prior line when that transformation is valid; final accuracy still based on original. Do not infer unobservable method from coincidental equivalent answers. Unsupported steps or recognition uncertainty produce pending/ungraded, not zero. Keep original correctness and local transition validity separate.

## Golden examples (2x+3=7)
| Working | Score | Notes |
|---|---|---|
| 2x=4; x=2 | 3/3 | both methods + accuracy |
| 2x=7-3; x=(7-3)/2; x=2 | 3/3 | explicit operations |
| x=(7-3)/2; x=2 | 3/3 | combined evidence |
| x=2 | 1/3 | answer only |
| 2x=10; x=5 | 1/3 | M2 ECF, possible wrong inverse |
| 2x=7; x=7/2 | 1/3 | M2 ECF, possible imbalance |
| 2x=4; x=4 | 1/3 | M1 only |
| 4=2x; 2=x | 3/3 | reversed sides accepted |
| 2x=4; 2x=4; x=2 | 3/3 | duplicates no extra marks |
| unreadable digit that affects score | pending | clarification required |

## Transformation diagnostics
Compare previous/current ASTs using rewrite rules: add/subtract constant on both sides, multiply/divide by nonzero rational, simplify arithmetic, collect terms, expand (future). Generate plausible error patterns: wrong inverse, one-sided operation, arithmetic slip, sign error, wrong divisor. Only assert what is evident; phrase hypotheses as possible errors. If ambiguous, generic balance feedback. Map error/mark to minimal reliable source tokens; otherwise whole row. Feedback separate from ink; red/green plus icon/text. Record criterion IDs, transition status, ECF, code, anchor IDs and version. No negative marks; omitted criteria get 0 when fully assessable.

M2.2a implements transition classification and diagnostic hypotheses; see [transition semantics](m2.2a.md). M2.2b implements initial rubric scoring and ECF; recognition selection remains deferred.

See [M2.2b](m2.2b.md) for implemented rubric scope, answer-only policy and conservative abstention.
