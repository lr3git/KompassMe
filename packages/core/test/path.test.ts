import { test } from 'node:test';
import assert from 'node:assert/strict';
import { index, newProgress, pathState, record, rng, rockRound } from '../src/index.ts';
import { compileExample } from './helpers.ts';

const setup = () => {
  const pack = compileExample('sonnensystem').pack;
  const idx = index(pack);
  return { idx, p: newProgress(pack) };
};

test('path: one step per school card, topic stops in order', () => {
  const { idx, p } = setup();
  const s = pathState(p, idx, '2026-12-01');
  assert.equal(s.total, idx.units.filter((u) => u.scope === 'core').length);
  assert.equal(s.done, 0);
  assert.equal(s.stops[0].start, 0);
  for (let i = 1; i < s.stops.length; i++)
    assert.equal(s.stops[i].start, s.stops[i - 1].start + s.stops[i - 1].size);
  assert.ok(s.stops.every((x) => x.rock === 0));
});

test('rocks: grow with recent mistakes, vanish when the card is right again, fade after a week', () => {
  const { idx, p } = setup();
  const topic = idx.pack.topics[0].id;
  const [a, b] = idx.units.filter((u) => u.topic === topic);
  const wrong = (u: typeof a, day: string) =>
    record(p, u, { ok: false, level: 1, format: 'mc' }, day, idx);
  wrong(a, '2026-12-01');
  let st = pathState(p, idx, '2026-12-01').stops[0];
  assert.equal(st.rock, 1);
  assert.deepEqual(st.rockCards, [a.id]);
  wrong(a, '2026-12-02');
  wrong(b, '2026-12-02');
  wrong(b, '2026-12-02');
  st = pathState(p, idx, '2026-12-02').stops[0];
  assert.equal(st.rock, 2, '4 recent mistakes = medium');
  // b answered right: its mistakes no longer count
  record(p, b, { ok: true, level: 1, format: 'mc' }, '2026-12-03', idx);
  st = pathState(p, idx, '2026-12-03').stops[0];
  assert.deepEqual(st.rockCards, [a.id]);
  assert.equal(st.rock, 1);
  // a week later the old mistakes have faded
  assert.equal(pathState(p, idx, '2026-12-09').stops[0].rock, 0);
});

test('Steine wegräumen: 3–5 questions, the rock cards first', () => {
  const { idx, p } = setup();
  const topic = idx.pack.topics[0].id;
  const us = idx.units.filter((u) => u.topic === topic);
  for (const u of us) record(p, u, { ok: true, level: 1, format: 'mc' }, '2026-11-30', idx);
  record(p, us[0], { ok: false, level: 1, format: 'mc' }, '2026-12-01', idx);
  const steps = rockRound(p, idx, '2026-12-01', topic, rng(1));
  assert.ok(steps.length >= Math.min(3, us.length) && steps.length <= 5);
  assert.ok(steps.some((s) => s.id === us[0].id));
  assert.ok(steps.every((s) => s.kind === 'q' && s.phase === 'rock'));
  assert.equal(new Set(steps.map((s) => s.id)).size, steps.length);
});
