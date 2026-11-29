// Test-only bridge: accepts only the trusted oracle's fixture strings, uses the restricted app parser.
import {mathParser} from '../packages/math-parser/src/index.ts';
import {linearEngine} from '../packages/math-engine/src/linear.ts';
import {generateLinearQuestion,FAMILIES,questionFor} from '../packages/question-generator/src/index.ts';
const chunks=[];for await(const chunk of process.stdin)chunks.push(chunk);
const inputs=JSON.parse(Buffer.concat(chunks).toString('utf8'));
function analyze(text){const p=mathParser.parseEquation(text);return p.ok?linearEngine.analyze(p.ast):p;}
const generated=[];
for(const family of FAMILIES)for(const difficulty of ['easy','medium','hard'])for(const solutionMode of ['integer','rational','mixed'])for(let i=0;i<10;i++){
 const question=generateLinearQuestion(1729,i,{family,difficulty,solutionMode});generated.push({question,analysis:analyze(question.prompt)});
}
for(const mode of ['mixed','one-step','two-step'])for(let i=0;i<30;i++){const question=questionFor(1729,i,mode);generated.push({question,analysis:analyze(question.prompt)});}
console.log(JSON.stringify({fixtures:inputs.map(analyze),generated}));
