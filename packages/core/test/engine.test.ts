import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  answerText,
  check,
  genQuestion,
  index,
  letterDiff,
  maxLevel,
  rng,
  solve,
} from '../src/index.ts';
import { compileExample } from './helpers.ts';

test('Lernwörter: three levels, strict checking, no first-letter hint', () => {
  const pack = compileExample('lernwoerter').pack,
    idx = index(pack),
    rnd = rng(5);
  const u = pack.units.find((x) => x.data.word === 'Fahrrad')!;
  assert.equal(maxLevel(u, idx), 3);
  const q1 = genQuestion(u, 1, idx, rnd);
  assert.equal(q1.format, 'mc');
  assert.equal(q1.options!.filter((o) => o.v === 'Fahrrad').length, 1);
  const q2 = genQuestion(u, 2, idx, rnd);
  assert.equal(q2.strict, true);
  assert.match(q2.masked!, /_/);
  const q3 = genQuestion(u, 3, idx, rnd);
  assert.equal(q3.speak, 'Fahrrad. Ich fahre mit dem Fahrrad zur Schule. Fahrrad.');
  assert.equal(q3.hint, null);
  assert.equal(check(q3, 'Fahrrad', true).ok, true);
  assert.equal(check(q3, 'Fahrad', true).ok, false);
  assert.equal(check(q3, 'fahrrad', true).ok, false);
  assert.ok(letterDiff('Fahrad', q3.correct).some((m) => m.mark === 'missing'));
});

test('maths: level 1 is a choice, higher levels are typed, results are right', () => {
  const pack = compileExample('mathe').pack,
    idx = index(pack),
    rnd = rng(9);
  for (const u of pack.units) {
    const a = genQuestion(u, 1, idx, rnd);
    assert.equal(a.format, 'mc');
    assert.equal(solve(a.prompt), a.correct);
    const b = genQuestion(u, 3, idx, rnd);
    assert.equal(b.format, 'number');
    assert.ok(check(b, b.correct, false).ok);
    assert.ok(b.solution!.length >= 1);
    assert.equal(b.explain, b.solution!.join(' '));
  }
});

test('the same seed gives the same questions', () => {
  const pack = compileExample('sonnensystem').pack,
    idx = index(pack);
  const run = () => pack.units.map((u) => answerText(genQuestion(u, 1, idx, rng(11))));
  assert.deepEqual(run(), run());
});

test('a pair question never offers a second correct answer', () => {
  const pack = compileExample('formen-paar').pack,
    idx = index(pack),
    rnd = rng(2);
  for (let i = 0; i < 200; i++) {
    const u = pack.units[i % pack.units.length];
    const q = genQuestion(u, 1, idx, rnd);
    const vs = q.options!.map((o) => o.v);
    assert.equal(vs.filter((v) => v === q.correct).length, 1);
  }
});
