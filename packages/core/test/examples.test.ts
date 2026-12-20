import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { checkQuestions, claims, validatePack } from '../src/index.ts';
import { compileExample, ROOT } from './helpers.ts';

const EXAMPLES = readdirSync(join(ROOT, 'examples'), { withFileTypes: true })
  .filter((d) => d.isDirectory() && d.name !== 'benchmark')
  .map((d) => d.name);
const UPDATE = process.env.UPDATE_GOLDEN === '1';

test('there is an example for every unit shape, Lernwörter and maths', () => {
  const types = new Set(EXAMPLES.flatMap((n) => compileExample(n).pack.units.map((u) => u.type)));
  for (const t of ['fact', 'pair', 'set', 'order', 'visual', 'word', 'skill'])
    assert.ok(types.has(t as never), t);
});

for (const name of EXAMPLES) {
  test(`example "${name}" compiles, validates and passes the question check`, () => {
    const r = compileExample(name);
    assert.deepEqual(r.errors, []);
    assert.deepEqual(r.warnings, []);
    assert.deepEqual(validatePack(r.pack), []);
    assert.equal(r.pack.pack.private, false, 'examples never contain pictures from real material');
    const c = checkQuestions(r.pack, 40);
    assert.deepEqual(c.problems, []);
    assert.ok(c.questions > 0);
  });

  test(`example "${name}" matches its golden pack`, () => {
    const file = join(ROOT, 'tests/golden', `${name}.pack.json`);
    const actual = JSON.stringify(compileExample(name).pack, null, 1) + '\n';
    if (UPDATE || !existsSync(file)) writeFileSync(file, actual);
    assert.equal(
      actual,
      readFileSync(file, 'utf8'),
      'run UPDATE_GOLDEN=1 npm test after an intended change',
    );
  });
}

test('claims give every unit a stable 8-character fingerprint', () => {
  const a = claims(compileExample('sonnensystem').pack),
    b = claims(compileExample('sonnensystem').pack);
  assert.deepEqual(a, b);
  a.forEach((c) => assert.match(c.h, /^[0-9a-f]{8}$/));
});
