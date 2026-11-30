import type {Criterion,Rubric} from './types.ts';
export const RUBRIC_VERSION='linear-rubric-v1';
const additive:Criterion={id:'M1',kind:'method',description:'Remove the additive constant using a valid operation',maxMarks:1,rule:'remove-additive'};
const coefficient:Criterion={id:'M2',kind:'method',description:'Normalize the coefficient of x using a valid nonzero scale',maxMarks:1,rule:'normalize-coefficient'};
const accuracy:Criterion={id:'A1',kind:'accuracy',description:'Final explicit correct solution',maxMarks:1,rule:'final-answer'};
export const RUBRICS:readonly Rubric[]=[
 {id:'linear-additive',version:RUBRIC_VERSION,families:['linear-add-subtract'],criteria:[additive,accuracy]},
 {id:'linear-scaling',version:RUBRIC_VERSION,families:['linear-multiply','linear-divide'],criteria:[{...coefficient,id:'M1'},accuracy]},
 {id:'linear-two-step',version:RUBRIC_VERSION,families:['linear-two-step'],criteria:[additive,coefficient,accuracy]},
];
export const rubricFor=(family:string)=>RUBRICS.find(r=>r.families.includes(family));
