import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  check,
  checkQuestions,
  compile,
  diagnoseWord,
  genQuestion,
  index,
  normaliseForms,
  rng,
  wrongForms,
  wrongPlurals,
} from '../src/index.ts';
import { compileExample } from './helpers.ts';

const words = (units: object[]) => ({
  schema: '1.0',
  id: 'w',
  title: 'Wörter',
  settings: { spelling: 'strict' },
  sources: [{ id: 's1', kind: 'photo', name: 'Liste', parts: [{ id: 'p1', what: 'Wörter' }] }],
  topics: [{ id: 't', name: 'Wörter', units: units.map((u) => ({ source: 's1/p1', ...u })) }],
});
const messages = (r: { errors: { message: string }[]; warnings: { message: string }[] }) =>
  [...r.errors, ...r.warnings].map((e) => e.message).join('\n');

test('grammar: the example pack builds clean questions for every part', () => {
  const r = compileExample('lernwoerter');
  assert.deepEqual(r.errors, []);
  assert.match(r.grammar!, /Artikel \(9 Nomen\)/);
  assert.match(r.grammar!, /Mitvergangenheit, Vergangenheit, Zukunft \(2 Verben\)/);
  assert.match(r.grammar!, /Person er\/sie\/es/);
  const c = checkQuestions(r.pack);
  assert.deepEqual(c.problems, []);
  const idx = index(r.pack),
    rnd = rng(11),
    seen = new Set<string>();
  for (const u of r.pack.units)
    for (let l = 1; l <= 3; l++)
      for (let k = 0; k < 30; k++) seen.add(genQuestion(u, l, idx, rnd).skill!);
  assert.deepEqual([...seen].sort(), [
    'article',
    'aux',
    'case',
    'comparison',
    'form',
    'plural',
    'spell',
  ]);
});

test('grammar: compiler warns about missing articles and wrong capitals, and checks irregular verbs', () => {
  const r = compile(
    words([
      { word: 'Hund', kind: 'noun' },
      { word: 'katze', kind: 'noun', article: 'die' },
      { word: 'Laufen', kind: 'verb' },
      { word: 'Sonne', kind: 'noun', article: 'der' },
      { word: 'gehen', forms: { past: 'gehte' } },
      { word: 'schnell', kind: 'adjective', article: 'das' },
      { word: 'rot', comparison: ['röter'] },
    ]),
  );
  const m = messages(r);
  assert.match(m, /Bei „Hund“ fehlt der Artikel/);
  assert.match(m, /„katze“ ist ein Nomen und wird großgeschrieben/);
  assert.match(m, /„Laufen“ ist ein Verb und wird kleingeschrieben/);
  assert.match(m, /normalerweise „die Sonne“/);
  assert.match(m, /Mitvergangenheit von „gehen“: „er ging“, nicht „er gehte“/);
  assert.match(m, /Nur Nomen haben einen Artikel/);
  assert.match(m, /"comparison" muss zwei Formen haben/);
});

test('grammar: forms need a source and only known tenses and persons', () => {
  const r = compile(
    words([
      { word: 'spielen', forms: { past: 'spielte', plusquam: 'hatte gespielt' } },
      { word: 'malen', forms: { present: { es: 'malt' } } },
      { word: 'singen', forms: { past: 'sang' }, formsSource: 's9/p1' },
    ]),
  );
  const m = messages(r);
  assert.match(m, /"forms" kennt nur present, past, perfect, future, nicht "plusquam"/);
  assert.match(m, /Personen in "forms" sind ich, du, er, wir, ihr, sie, nicht "es"/);
  assert.match(m, /Die Quelle "s9\/p1" gibt es nicht/);
});

test('grammar: Zukunft is built, Austria accepts ist and hat gesessen', () => {
  const f = normaliseForms('sitzen', { perfect: 'ist gesessen', future: { ich: true, er: true } });
  assert.deepEqual(f.future, { ich: ['werde sitzen'], er: ['wird sitzen'] });
  assert.deepEqual(f.perfect!.er!.sort(), ['hat gesessen', 'ist gesessen']);
  const r = compile(words([{ word: 'sitzen', forms: { perfect: 'ist gesessen' } }]));
  const idx = index(r.pack),
    rnd = rng(1),
    u = r.pack.units[0];
  for (let k = 0; k < 40; k++) {
    const q = genQuestion(u, 2, idx, rnd);
    assert.notEqual(q.skill, 'aux', 'no ist/hat question when both are right');
    if (q.skill === 'form') {
      assert.equal(check(q, 'ist gesessen', true).ok, true);
      assert.equal(check(q, 'hat gesessen', true).ok, true);
    }
  }
});

test('grammar: distractors are never right answers', () => {
  const forms = normaliseForms('gehen', { past: 'ging', perfect: 'ist gegangen' });
  assert.ok(wrongForms('gehen', forms, 'past', 'er').includes('gehte'));
  assert.ok(wrongForms('gehen', forms, 'perfect', 'er').includes('hat gegangen'));
  assert.ok(!wrongForms('gehen', forms, 'past', 'er').includes('ging'));
  const p = wrongPlurals('Fahrrad', 'Fahrräder');
  assert.ok(p.includes('Fahrrads') && !p.includes('Fahrräder'));
});

test('grammar: article and word are judged separately', () => {
  assert.deepEqual(diagnoseWord('das Fahrrad', 'das Fahrrad'), {
    ok: true,
    article: 'ok',
    word: 'ok',
  });
  assert.deepEqual(diagnoseWord('der Fahrrad', 'das Fahrrad'), {
    ok: false,
    article: 'wrong',
    word: 'ok',
  });
  assert.deepEqual(diagnoseWord('das fahrrad', 'das Fahrrad'), {
    ok: false,
    article: 'ok',
    word: 'capital',
  });
  assert.deepEqual(diagnoseWord('Fahrrad', 'das Fahrrad'), {
    ok: false,
    article: 'missing',
    word: 'ok',
  });
  assert.equal(diagnoseWord('laufen', 'laufen').article, null);
});

test('grammar: no groß/klein question when the list has only nouns', () => {
  const r = compile(
    words([
      { word: 'Hund', article: 'der' },
      { word: 'Katze', article: 'die' },
    ]),
  );
  const idx = index(r.pack),
    rnd = rng(2);
  assert.equal(idx.mixedCase, false);
  for (let k = 0; k < 60; k++)
    assert.notEqual(genQuestion(r.pack.units[0], 1, idx, rnd).skill, 'case');
});
