import {demoCases} from '../packages/recognition/src/templates.ts';
import {benchmark} from '../packages/recognition/src/benchmark.ts';
import {parseSamples} from '../packages/recognition/src/samples.ts';
import {readFile} from 'node:fs/promises';
const paths=process.argv.slice(2);
const cases=paths.length?(await Promise.all(paths.map(async p=>parseSamples(await readFile(p,'utf8'))))).flatMap((rows,i)=>rows.map((r,j)=>({...r,id:'file-'+i+'-'+j}))):demoCases();
console.log(JSON.stringify({scope:paths.length?'local labeled files (not automatically writer-disjoint)':'synthetic template perturbations — smoke benchmark only, not real handwriting accuracy',results:['cloud','ordered'].map(a=>benchmark(cases,a))},null,2));
