import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  activity,
  forecast,
  index,
  newProgress,
  readiness,
  record,
  troubleSpots,
  upgradeProgress,
} from '../src/index.ts';
import { compileExample } from './helpers.ts';

const setup = () => {
  const pack = compileExample('formen-paar').pack; // 5 key units, band 8-9 (cap 6)
  return { pack, idx: index(pack), p: newProgress(pack) };
};

test('a unit becomes solid after good answers on two different days', () => {
  const { pack, idx, p } = setup();
  const u = pack.units[0];
  record(p, u, { ok: true, level: 3 }, '2026-12-01', idx);
  assert.equal(p.units[u.id].st, 'shaky');
  record(p, u, { ok: true, level: 3 }, '2026-12-01', idx);
  assert.equal(p.units[u.id].st, 'shaky', 'the same day counts once');
  record(p, u, { ok: true, level: 3 }, '2026-12-02', idx);
  assert.equal(p.units[u.id].st, 'solid');
  record(p, u, { ok: false, level: 3, input: 'Kalb' }, '2026-12-03', idx);
  assert.equal(p.units[u.id].st, 'shaky');
  assert.equal(p.log.length, 4);
  assert.deepEqual(p.log[3], {
    t: '2026-12-03T12:00:00',
    day: '2026-12-03',
    unit: u.id,
    format: '',
    level: 3,
    ok: false,
    help: false,
    input: 'Kalb',
  });
});

test('a hint keeps a good answer from counting towards solid', () => {
  const { pack, idx, p } = setup();
  const u = pack.units[0];
  record(p, u, { ok: true, level: 3, help: true }, '2026-12-01', idx);
  record(p, u, { ok: true, level: 3, help: true }, '2026-12-02', idx);
  assert.notEqual(p.units[u.id].st, 'solid');
});

test('forecast, worked out by hand', () => {
  const { pack, idx, p } = setup();
  // Nothing learnt: 5 new key units, cap 6 → 1 day to introduce + 1 day to confirm = 2 days.
  p.examDate = '2026-12-10';
  assert.deepEqual(forecast(p, idx, '2026-12-01'), {
    daysNeeded: 2,
    readyBy: '2026-12-02',
    left: 9,
    onTrack: true,
  });
  // All seen with one good day today: tomorrow they can become solid → 2 days counting today.
  pack.units.forEach((u) => record(p, u, { ok: true, level: 3 }, '2026-12-01', idx));
  assert.equal(forecast(p, idx, '2026-12-01').daysNeeded, 2);
  // The next day the one good day is from yesterday → 1 day.
  assert.equal(forecast(p, idx, '2026-12-02').daysNeeded, 1);
  pack.units.forEach((u) => record(p, u, { ok: true, level: 3 }, '2026-12-02', idx));
  assert.deepEqual(forecast(p, idx, '2026-12-02'), {
    daysNeeded: 0,
    readyBy: '2026-12-02',
    left: 8,
    onTrack: true,
  });
  assert.equal(readiness(p, idx).pct, 100);
  // Test tomorrow with nothing learnt: not on track.
  const q = newProgress(pack);
  q.examDate = '2026-12-02';
  assert.equal(forecast(q, idx, '2026-12-01').onTrack, false);
});

test('trouble spots name the typical wrong answer', () => {
  const { pack, idx, p } = setup();
  const [a, b] = pack.units;
  ['Kitz', 'Kitz', 'Kalb'].forEach((x) =>
    record(p, a, { ok: false, level: 3, input: x }, '2026-12-01', idx),
  );
  record(p, b, { ok: false, level: 3, input: 'Fohlen' }, '2026-12-01', idx);
  assert.deepEqual(troubleSpots(p), [
    { unit: a.id, wrong: 3, typical: 'Kitz' },
    { unit: b.id, wrong: 1, typical: 'Fohlen' },
  ]);
});

test('activity lists the last days with their number of answers', () => {
  const { pack, idx, p } = setup();
  record(p, pack.units[0], { ok: true, level: 1 }, '2026-12-03', idx);
  const a = activity(p, '2026-12-04', 3);
  assert.deepEqual(a, [
    { day: '2026-12-02', answers: 0 },
    { day: '2026-12-03', answers: 1 },
    { day: '2026-12-04', answers: 0 },
  ]);
});

test('progress saved by the old app gets an empty answer log', () => {
  const old = {
    v: 1 as const,
    packId: 'x',
    examDate: null,
    planStart: null,
    bonus: false,
    units: {},
    days: {},
  };
  assert.deepEqual(upgradeProgress(old).log, []);
});
