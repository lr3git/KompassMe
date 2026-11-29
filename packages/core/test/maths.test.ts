import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkMaths, makeTask, parseAnswer, rng, solve, type SkillSpec } from '../src/index.ts';

const SPECS: SkillSpec[] = [
  { skill: 'add', max: 1000, carry: 'yes' },
  { skill: 'add', max: 1000, carry: 'no' },
  { skill: 'add', max: 100 },
  { skill: 'sub', max: 1000, carry: 'yes' },
  { skill: 'sub', max: 1000, carry: 'no' },
  { skill: 'mul', tables: [7, 8] },
  { skill: 'mul' },
  { skill: 'div', tables: [6, 7, 9] },
  { skill: 'div', remainder: 'yes' },
  { skill: 'round', to: 10, max: 1000 },
  { skill: 'round', to: 100, max: 10000 },
  { skill: 'place', max: 1000 },
];

const carryIn = (a: number, b: number) => {
  const x = String(a).split('').reverse().map(Number),
    y = String(b).split('').reverse().map(Number);
  return x.some((d, i) => d + (y[i] || 0) >= 10) || y.some((d, i) => d + (x[i] || 0) >= 10);
};

for (const spec of SPECS)
  test(`1,000 ${spec.skill} tasks ${JSON.stringify(spec)} are correct and follow the options`, () => {
    const rnd = rng(42);
    for (let i = 0; i < 1000; i++) {
      const t = makeTask(spec, rnd);
      assert.equal(solve(t.prompt), t.answer, t.prompt);
      assert.ok(!t.wrong.includes(t.answer), `wrong options contain the answer: ${t.prompt}`);
      assert.ok(t.solution.length >= 1);
      const nums = (t.prompt.match(/\d+/g) || []).map(Number);
      if (spec.skill === 'add') {
        assert.ok(nums[0] + nums[1] <= (spec.max ?? 100));
        if (spec.carry === 'no') assert.ok(!carryIn(nums[0], nums[1]), t.prompt);
        if (spec.carry === 'yes') assert.ok(carryIn(nums[0], nums[1]), t.prompt);
      }
      if (spec.skill === 'sub') {
        assert.ok(nums[0] - nums[1] >= 0);
        const borrow = String(nums[1])
          .split('')
          .reverse()
          .some((d, k) => Number(d) > Number(String(nums[0]).split('').reverse()[k] || 0));
        if (spec.carry === 'no') assert.ok(!borrow, t.prompt);
        if (spec.carry === 'yes') assert.ok(borrow, t.prompt);
      }
      if (spec.skill === 'mul' && spec.tables)
        assert.ok(
          nums.some((n) => spec.tables!.includes(n)),
          t.prompt,
        );
      if (spec.skill === 'div' && spec.tables) assert.ok(spec.tables.includes(nums[1]), t.prompt);
      if (spec.skill === 'div' && spec.remainder === 'yes') assert.match(t.answer, / R \d+$/);
    }
  });

test('typed maths answers are read the way children type them', () => {
  assert.equal(parseAnswer('633'), '633');
  assert.equal(parseAnswer(' 1 000 '), '1000');
  assert.equal(parseAnswer('8R3'), '8 R 3');
  assert.equal(parseAnswer('8 rest 3'), '8 R 3');
  assert.equal(parseAnswer('acht'), null);
  assert.ok(checkMaths('8 Rest 3', '8 R 3'));
  assert.ok(!checkMaths('8', '8 R 3'));
});

test('the worked addition shows carrying column by column', () => {
  const rnd = rng(1);
  let t = makeTask({ skill: 'add', max: 1000, carry: 'yes' }, rnd);
  while (!/merke 1/.test(t.solution.join(' ')))
    t = makeTask({ skill: 'add', max: 1000, carry: 'yes' }, rnd);
  assert.match(t.solution[0], /^Einer: /);
  assert.match(t.solution.at(-1)!, /^Ergebnis: \d+$/);
});
