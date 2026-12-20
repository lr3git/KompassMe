import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSheet, index, newProgress, record, rng, sheetChoices } from '../src/index.ts';
import { compileExample } from './helpers.ts';

const kinds = (name: string) => sheetChoices(index(compileExample(name).pack)).map((c) => c.kind);

test('print: each pack offers the sheets that fit its content', () => {
  assert.deepEqual(kinds('sonnensystem'), ['probetest', 'merkblatt', 'papier']);
  assert.deepEqual(kinds('lernwoerter'), ['abschreiben', 'luecken', 'tabelle', 'papier']);
  assert.deepEqual(kinds('mathe'), ['rechnen']);
  const idx = index(compileExample('sonnensystem').pack);
  const p = newProgress(idx.pack);
  assert.deepEqual(
    sheetChoices(idx, p, '2026-12-20').map((c) => c.kind),
    ['heute', 'probetest', 'merkblatt', 'papier'],
    'no Stolperstein-Blatt without mistakes',
  );
});

test('print: every numbered item has an answer; no listen-and-write on paper', () => {
  for (const name of [
    'sonnensystem',
    'lernwoerter',
    'mathe',
    'formen-reihenfolge',
    'formen-menge',
  ]) {
    const idx = index(compileExample(name).pack);
    const p = newProgress(idx.pack);
    for (const c of sheetChoices(idx, p, '2026-12-20'))
      for (let seed = 1; seed < 15; seed++) {
        const s = buildSheet(c.kind, idx, rng(seed), { progress: p, today: '2026-12-20' });
        assert.ok(s.items.length > 0, `${name} ${c.kind}`);
        for (const it of s.items) {
          if (it.n != null) assert.ok(it.answer.trim(), `${name} ${c.kind} item ${it.n}`);
          assert.ok(!/^Hör gut zu/.test(it.prompt));
        }
        const ns = s.items.map((i) => i.n).filter((x) => x != null);
        assert.deepEqual(
          ns,
          ns.map((_, i) => i + 1),
          'numbered 1, 2, 3 …',
        );
      }
  }
});

test('print: maths gets new numbers each print, with worked solutions on the answer sheet', () => {
  const idx = index(compileExample('mathe').pack);
  const a = buildSheet('rechnen', idx, rng(1));
  const b = buildSheet('rechnen', idx, rng(2));
  assert.notDeepEqual(
    a.items.map((i) => i.prompt),
    b.items.map((i) => i.prompt),
  );
  assert.ok(a.items.every((i) => i.kind === 'calc'));
  assert.ok(a.items.some((i) => /=/.test(i.answer)));
});

test('print: Lernwörter sheets use article, plural and forms from the material; school lines up to 9', () => {
  const idx = index(compileExample('lernwoerter').pack);
  const copy = buildSheet('abschreiben', idx, rng(1));
  assert.equal(copy.lineStyle, 'school');
  assert.ok(copy.items.some((i) => i.display === 'das Fahrrad'));
  const table = buildSheet('tabelle', idx, rng(1));
  assert.deepEqual(table.items[0].header, ['Artikel', 'Wort', 'Mehrzahl']);
  assert.match(table.items[0].answer, /das Fahrrad – die Fahrräder/);
  assert.ok(table.items.some((i) => /Formen von „laufen“/.test(i.prompt)));
  assert.ok(table.items.some((i) => /größer – am größten/.test(i.answer)));
  const paper = buildSheet('papier', idx, rng(1));
  assert.deepEqual(paper.items[0].words, ['Fahrrad', 'Straße', 'Biene']);
});

test('print: Stolperstein-Blatt has exactly the cards answered wrong lately', () => {
  const idx = index(compileExample('sonnensystem').pack);
  const p = newProgress(idx.pack);
  const u = idx.units[2];
  record(p, u, { ok: false, level: 1, format: 'mc' }, '2026-12-19', idx);
  assert.ok(sheetChoices(idx, p, '2026-12-20').some((c) => c.kind === 'stolpersteine'));
  const s = buildSheet('stolpersteine', idx, rng(3), { progress: p, today: '2026-12-20' });
  assert.deepEqual(
    s.items.map((i) => i.unit),
    [u.id],
  );
});
