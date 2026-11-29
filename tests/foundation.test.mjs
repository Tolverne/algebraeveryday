import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
const read = p => readFile(new URL('../' + p, import.meta.url), 'utf8');
test('roadmap and architecture documents exist', async () => {
  for (const p of ['ROADMAP.md','docs/product.md','docs/architecture.md','docs/marking.md','docs/recognition.md','docs/portfolio.md','docs/privacy.md','docs/testing.md']) await access(new URL('../'+p, import.meta.url));
});
test('golden fixture includes full, partial and abstained expectations', async () => {
  const fixtures = JSON.parse(await read('tests/fixtures/linear-marking.json'));
  assert.ok(fixtures.some(x=>x.expected===3));
  assert.ok(fixtures.some(x=>x.expected===1));
  assert.ok(fixtures.some(x=>x.expected===null));
});
test('student and lab entries mount React and teacher remains M0', async () => {
  assert.match(await read('index.html'), /student\/src\/main.tsx/);
  assert.match(await read('apps/teacher/index.html'), /M0/);
  assert.match(await read('apps/recognition-lab/index.html'), /recognition-lab\/src\/main.tsx/);
});
test('classroom batch contract does not include ink or individual history fields', async () => {
  const source=await read('packages/contracts/src/index.ts');
  const batch=source.match(/export type ClassroomBatch = ([^\n]+)/)?.[1];
  assert.ok(batch); assert.doesNotMatch(batch,/Stroke|InkRow|Portfolio|AttemptHistory|studentId|deviceId|svg/i);
});
