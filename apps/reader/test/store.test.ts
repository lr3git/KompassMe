import { test } from 'node:test';
import assert from 'node:assert/strict';
import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { compile, genQuestion, rng } from '../../../packages/core/src/index.ts';
import { compileExample } from '../../../packages/core/test/helpers.ts';
import { openDb, progressKey } from '../src/db.ts';
import { createStore } from '../src/store.ts';
import { makeBackup, readBackup, backupDue } from '../src/backup.ts';
import { flame, makeSum, shelfFor, stars } from '../src/learn.ts';
import { readInput } from '../src/addpack.ts';
import { readFileSync } from 'node:fs';

const fresh = () => openDb(new IDBFactory(), 'test');

test('store: children, packs and progress survive closing and reopening', async () => {
  const factory = new IDBFactory();
  let db = await openDb(factory, 'k');
  let s = await createStore(db, '2026-12-01');
  const mia = s.addChild({ name: 'Mia', band: '8-9', avatar: 'eule', color: '#F2C46D' });
  const pack = compileExample('sonnensystem').pack;
  const e = s.addPack(pack, [mia.id], '2026-12-10', []);
  const idx = s.idx(mia.id, e);
  const u = idx.units[0];
  const q = genQuestion(u, 1, idx, rng(1));
  s.answer(mia.id, e, u, { ok: true, level: q.level, format: q.format }, new Date(2026, 11, 1, 16));
  await new Promise((r) => setTimeout(r, 20));
  db.close();
  db = await openDb(factory, 'k');
  s = await createStore(db, '2026-12-02');
  const snap = s.get();
  assert.equal(snap.children.length, 1);
  assert.equal(snap.children[0].avatar, 'eule');
  assert.equal(snap.packs[0].id, pack.pack.id);
  const p = snap.progress[progressKey(mia.id, pack.pack.id)];
  assert.equal(p.examDate, '2026-12-10');
  assert.equal(p.log.length, 1);
  assert.equal(p.log[0].day, '2026-12-01');
  assert.equal(p.planStart, '2026-12-01');
});

test('store: two children keep fully separate progress', async () => {
  const s = await createStore(await fresh(), '2026-12-01');
  const a = s.addChild({ name: 'Mia', band: '8-9', avatar: 'eule', color: '#F2C46D' });
  const b = s.addChild({ name: 'Jonas', band: '6-7', avatar: 'fuchs', color: '#9CC9A9' });
  const e = s.addPack(compileExample('sonnensystem').pack, [a.id, b.id], null, []);
  const u = s.idx(a.id, e).units[0];
  s.answer(a.id, e, u, { ok: true, level: 1, format: 'mc' }, new Date(2026, 11, 1));
  assert.equal(s.progress(a.id, e.id).log.length, 1);
  assert.equal(s.progress(b.id, e.id).log.length, 0);
  // the younger child sees the pack with the easier age group
  assert.equal(s.idx(b.id, e).band.maxLevel, 2);
  assert.equal(s.idx(a.id, e).band.maxLevel, 3);
  s.removeChild(a.id);
  assert.equal(s.get().children.length, 1);
  assert.ok(!Object.keys(s.get().progress).some((k) => k.startsWith(a.id)));
  assert.deepEqual(s.get().packs[0].kids, [b.id]);
});

test('store: hidden cards are left out; reset keeps test dates; re-adding keeps progress', async () => {
  const s = await createStore(await fresh(), '2026-12-01');
  const a = s.addChild({ name: 'Mia', band: '8-9', avatar: 'eule', color: '#F2C46D' });
  const pack = compileExample('sonnensystem').pack;
  const e = s.addPack(pack, [a.id], '2026-12-10', [pack.units[0].id]);
  assert.equal(s.idx(a.id, e).units.length, pack.units.length - 1);
  s.answer(a.id, e, pack.units[1], { ok: true, level: 1, format: 'mc' }, new Date(2026, 11, 1));
  const again = s.addPack(pack, [a.id], '2026-12-10', []);
  assert.equal(s.progress(a.id, again.id).log.length, 1);
  s.resetProgress(a.id);
  assert.equal(s.progress(a.id, e.id).log.length, 0);
  assert.equal(s.progress(a.id, e.id).examDate, '2026-12-10');
});

test('backup: what one browser saves, another restores identically', async () => {
  const s1 = await createStore(await fresh(), '2026-12-01');
  const a = s1.addChild({ name: 'Mia', band: '8-9', avatar: 'eule', color: '#F2C46D' });
  const e = s1.addPack(compileExample('lernwoerter').pack, [a.id], '2026-12-04', []);
  s1.answer(
    a.id,
    e,
    e.pack.units[0],
    { ok: false, level: 1, format: 'mc', input: 'Fahrad' },
    new Date(2026, 11, 1),
  );
  const file = JSON.stringify(makeBackup(s1.get(), '2026-12-01T18:00:00.000Z'));
  const r = readBackup(file);
  assert.ok(r.ok);
  if (!r.ok) return;
  assert.deepEqual(r.summary.children, ['Mia']);
  assert.equal(r.summary.answers, 1);
  const s2 = await createStore(await fresh(), '2026-12-02');
  s2.addChild({ name: 'Anderes Kind', band: '6-7', avatar: 'fuchs', color: '#9CC9A9' });
  await s2.restore(r.data);
  assert.deepEqual(s2.get().children, s1.get().children);
  assert.deepEqual(s2.get().packs, s1.get().packs);
  assert.deepEqual(s2.get().progress, s1.get().progress);
  assert.match((readBackup('{"x":1}') as { error: string }).error, /keine Familien-Sicherung/);
  assert.match((readBackup('nope') as { error: string }).error, /kein gültiges JSON/);
});

test('backup: reminder after a week of practice, snooze for three days', async () => {
  const s = await createStore(await fresh(), '2026-12-01');
  const a = s.addChild({ name: 'Mia', band: '8-9', avatar: 'eule', color: '#F2C46D' });
  const e = s.addPack(compileExample('sonnensystem').pack, [a.id], null, []);
  assert.equal(backupDue(s.get(), '2026-12-20'), false, 'nothing practised yet');
  s.answer(a.id, e, e.pack.units[0], { ok: true, level: 1, format: 'mc' }, new Date(2026, 11, 1));
  assert.equal(backupDue(s.get(), '2026-12-05'), false);
  assert.equal(backupDue(s.get(), '2026-12-08'), true);
  s.snoozeBackup('2026-12-08T10:00:00Z');
  assert.equal(backupDue(s.get(), '2026-12-09'), false);
  assert.equal(backupDue(s.get(), '2026-12-11'), true);
  s.markBackup('2026-12-11T10:00:00Z');
  assert.equal(backupDue(s.get(), '2026-12-17'), false);
  assert.equal(backupDue(s.get(), '2026-12-18'), true);
});

test('Lernfeuer: one rest day a week is fine, two in a row put it out', () => {
  const d = (...xs: string[]) => new Set(xs.map((x) => '2026-12-' + x));
  assert.equal(flame(d(), '2026-12-10'), 0);
  assert.equal(flame(d('08', '09', '10'), '2026-12-10'), 3);
  assert.equal(flame(d('08', '09'), '2026-12-10'), 2, 'today not practised yet');
  assert.equal(flame(d('06', '07', '09', '10'), '2026-12-10'), 4, 'one rest day');
  assert.equal(flame(d('05', '06', '09', '10'), '2026-12-10'), 2, 'two days missed');
  assert.equal(
    flame(d('03', '05', '06', '07', '09', '10'), '2026-12-10'),
    5,
    'second rest within a week',
  );
});

test('shelf: soonest test first; stars reward effort', async () => {
  const s = await createStore(await fresh(), '2026-12-01');
  const a = s.addChild({ name: 'Mia', band: '8-9', avatar: 'eule', color: '#F2C46D' });
  s.addPack(compileExample('mathe').pack, [a.id], null, []);
  s.addPack(compileExample('sonnensystem').pack, [a.id], '2026-12-10', []);
  s.addPack(compileExample('lernwoerter').pack, [a.id], '2026-12-04', []);
  const ids = shelfFor(s.get(), a.id, '2026-12-01').map((e) => e.id);
  assert.deepEqual(ids, ['lernwoerter-beispiel', 'sonnensystem-beispiel', 'mathe-beispiel']);
  assert.equal(stars(12, 12), 3);
  assert.equal(stars(6, 12), 2);
  assert.equal(stars(1, 12), 1);
});

test('add pack: AI text, finished pack files and broken input', () => {
  const quelle = readFileSync(
    new URL('../../../examples/lernwoerter/quelle.json', import.meta.url),
    'utf8',
  );
  const fromChat = readInput(
    'Hier ist dein Paket:\n```json\n' + quelle + '\n```\nViel Spaß!',
    '2026-12-01',
  );
  assert.equal(fromChat.errors.length, 0);
  assert.equal(fromChat.file, false);
  assert.match(fromChat.grammar!, /Artikel/);
  const packFile = JSON.stringify(compile(JSON.parse(quelle)).pack);
  const fromFile = readInput(packFile, '2026-12-01');
  assert.equal(fromFile.file, true);
  assert.equal(fromFile.pack?.units.length, fromChat.pack?.units.length);
  const bad = readInput(
    '{"id":"x","title":"X","topics":[{"id":"t","name":"T","units":[{"q":"Frage?"}]}]}',
    '2026-12-01',
  );
  assert.ok(bad.errors.length > 0);
  assert.equal(bad.pack, null);
  const svgAttack = JSON.parse(packFile);
  svgAttack.images = [
    { id: 'x', kind: 'svg', origin: 'own', alt: 'x', svg: '<svg><script>alert(1)</script></svg>' },
  ];
  assert.ok(readInput(JSON.stringify(svgAttack), '2026-12-01').errors.length > 0);
  assert.ok(readInput('kein json', '2026-12-01').errors.length > 0);
});

test('gate: the sum always has two digits and a carry', () => {
  const r = rng(3);
  for (let i = 0; i < 200; i++) {
    const { a, b } = makeSum(r);
    assert.ok(a >= 12 && b >= 12 && (a % 10) + (b % 10) >= 10);
  }
});

test('pictures: pack SVGs without a namespace still show as images', async () => {
  const { svgSrc } = await import('../src/svg.ts');
  const src = decodeURIComponent(svgSrc('<svg viewBox="0 0 1 1"><rect/></svg>'));
  assert.match(
    src,
    /^data:image\/svg\+xml;charset=utf-8,<svg xmlns="http:\/\/www.w3.org\/2000\/svg" viewBox/,
  );
  const kept = decodeURIComponent(svgSrc('<svg xmlns="http://www.w3.org/2000/svg"></svg>'));
  assert.equal(kept.match(/xmlns/g)!.length, 1);
});
