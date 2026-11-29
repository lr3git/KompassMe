import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  addDays,
  buildSession,
  compile,
  genQuestion,
  index,
  newProgress,
  peek,
  record,
  rng,
  type Unit,
} from '../src/index.ts';
import { compileExample } from './helpers.ts';

function simulate(
  pack: ReturnType<typeof compileExample>['pack'],
  examDate: string | null,
  start: string,
  days: number,
) {
  const idx = index(pack),
    p = newProgress(pack),
    rnd = rng(1);
  p.examDate = examDate;
  p.planStart = start;
  let today = start;
  for (let d = 0; d < days; d++) {
    const s = buildSession(p, idx, today, rnd);
    for (const step of s.steps) {
      if (step.kind !== 'q') continue;
      const u = idx.byId[step.id];
      const q = genQuestion(u, step.level ?? peek(p, u.id).lvl, idx, rnd);
      record(p, u, { ok: true, level: q.level, format: q.format }, today, idx);
    }
    today = addDays(today, 1);
  }
  return { p, idx };
}

/** A pack with three topics of different sizes, like a typical test. */
function bigPack() {
  const topic = (id: string, n: number) => ({
    id,
    name: id,
    units: Array.from({ length: n }, (_, i) => ({
      id: `${id}-${i}`,
      q: `Frage ${id} ${i}?`,
      answer: `Antwort ${i}`,
      wrong: ['a', 'b', 'c'],
      statement: `Aussage ${id} ${i}.`,
      origin: 'parent',
    })),
  });
  return compile(
    {
      id: 'gross',
      title: 'Groß',
      learner: { band: '10-11' },
      topics: [topic('A', 70), topic('B', 50), topic('C', 30)],
    },
    { today: '2026-11-01' },
  ).pack;
}

test('topic rotation: after eight of ten days every topic is started in proportion to its size', () => {
  const pack = bigPack();
  const { p } = simulate(pack, '2026-11-11', '2026-11-01', 8);
  const started = (t: string) =>
    pack.units.filter((u: Unit) => u.topic === t && peek(p, u.id).st !== 'new').length /
    pack.units.filter((u: Unit) => u.topic === t).length;
  const shares = ['A', 'B', 'C'].map(started);
  const overall =
    pack.units.filter((u: Unit) => peek(p, u.id).st !== 'new').length / pack.units.length;
  shares.forEach((s) =>
    assert.ok(
      Math.abs(s - overall) <= 0.06,
      `topic share ${s.toFixed(2)} vs overall ${overall.toFixed(2)}`,
    ),
  );
  assert.ok(shares.every((s) => s > 0.3));
});

test('Lernwörter: all twelve words are introduced within three days', () => {
  const pack = compileExample('lernwoerter').pack;
  const { p } = simulate(pack, '2026-12-08', '2026-12-01', 3);
  assert.equal(pack.units.filter((u) => peek(p, u.id).st === 'new').length, 0);
});

test('maths is practised every day, not spaced out', () => {
  const pack = compileExample('mathe').pack,
    idx = index(pack);
  const { p } = simulate(pack, null, '2026-12-01', 3);
  const s = buildSession(p, idx, '2026-12-04', rng(3));
  const skillSteps = s.steps.filter((x) => x.phase === 'skill' && x.kind === 'q');
  assert.equal(skillSteps.length, pack.units.length * idx.band.skillTasks);
});

test('a first session teaches new cards with an introduction before each first question', () => {
  const pack = compileExample('sonnensystem').pack,
    idx = index(pack);
  const s = buildSession(newProgress(pack), idx, '2026-12-01', rng(1));
  const first = s.steps.findIndex((x) => x.kind === 'short');
  assert.ok(first >= 0);
  assert.equal(s.steps[first + 1].id, s.steps[first].id);
  assert.equal(s.steps[first + 1].level, 1);
  assert.ok(s.fresh <= idx.band.cap);
});
