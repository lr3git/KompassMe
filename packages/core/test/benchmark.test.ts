import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { checkQuestions, compile, validatePack } from '../src/index.ts';

const dir = new URL('../../../examples/benchmark/', import.meta.url);

for (const name of ['igel', 'lernwoerter', 'rechnen'])
  test(`benchmark "${name}": sheet files exist and the expected pack passes all checks`, () => {
    for (const f of [`${name}.pdf`, `${name}.png`, `${name}-foto.jpg`])
      assert.ok(existsSync(new URL(f, dir)), f);
    const src = JSON.parse(readFileSync(new URL(`expected/${name}.quelle.json`, dir), 'utf8'));
    const r = compile(src, { today: '2026-12-20' });
    assert.deepEqual(r.errors, []);
    assert.deepEqual(validatePack(r.pack), []);
    assert.deepEqual(checkQuestions(r.pack).problems, []);
    assert.ok(
      r.pack.topics.some((t) => t.paper?.length),
      'has Papieraufgaben',
    );
  });
