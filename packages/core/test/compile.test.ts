import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compile, packFileName, repairPrompt } from '../src/index.ts';
import { compileExample, readJson } from './helpers.ts';

/** A small valid Quelle; each broken case changes one thing. */
const base = () => ({
  schema: '1.0',
  id: 'test',
  title: 'Test',
  learner: { band: '10-11' },
  sources: [
    {
      id: 's1',
      kind: 'other',
      name: 'Blatt',
      status: 'readable',
      parts: [{ id: 'p1', what: 'Alles' }],
    },
  ],
  pools: { farben: ['rot', 'blau', 'grün', 'gelb'] },
  relations: [
    {
      id: 'hs',
      forward: 'Hauptstadt von {a}?',
      statement: '{b} ist die Hauptstadt von {a}.',
      typeSide: 'b',
    },
  ],
  groups: [{ id: 'g', prompt: 'Was ist das?', statement: 'Das ist {label}.' }],
  topics: [
    {
      id: 't',
      name: 'Thema',
      units: [
        {
          id: 'f1',
          q: 'Frage?',
          answer: 'Antwort',
          wrong: ['x', 'y', 'z'],
          statement: 'Aussage.',
          source: 's1/p1',
        },
        { rel: 'hs', a: 'Tirol', b: 'Innsbruck', source: 's1/p1' },
        { rel: 'hs', a: 'Kärnten', b: 'Klagenfurt', source: 's1/p1' },
        { rel: 'hs', a: 'Salzburg', b: 'Salzburg', id: 'hs-sbg', source: 's1/p1' },
        { rel: 'hs', a: 'Vorarlberg', b: 'Bregenz', source: 's1/p1' },
      ],
    },
  ],
});
type Q = ReturnType<typeof base> & Record<string, unknown>;
const unit = (q: Q, i: number) => q.topics[0].units[i] as Record<string, unknown>;

const CASES: [string, (q: Q) => void, RegExp][] = [
  ['no id', (q) => delete (q as Partial<Q>).id, /"id" fehlt/],
  ['id with spaces', (q) => (q.id = 'mein test'), /"id" fehlt oder enthält/],
  ['no title', (q) => delete (q as Partial<Q>).title, /"title".*fehlt/],
  ['bad exam date', (q) => (q.examDate = '7.12.2026'), /"examDate" muss so aussehen/],
  ['unknown band', (q) => (q.learner.band = '9-12'), /Altersstufe "9-12" gibt es nicht/],
  ['bad spelling mode', (q) => (q.settings = { spelling: 'streng' }), /settings.spelling/],
  ['unknown schema', (q) => (q.schema = '3.0'), /Unbekannte Formatversion/],
  [
    'topic without name',
    (q) => delete (q.topics[0] as Partial<Q['topics'][0]>).name,
    /Jedes Thema braucht/,
  ],
  [
    'fact without question',
    (q) => {
      const u = unit(q, 0);
      delete u.q;
    },
    /braucht eine Frage/,
  ],
  ['question without answer', (q) => delete unit(q, 0).answer, /fehlt die Antwort "answer"/],
  ['question without wrong answers', (q) => delete unit(q, 0).wrong, /fehlen falsche Antworten/],
  ['only one wrong answer', (q) => (unit(q, 0).wrong = ['x']), /mindestens 2 falsche/],
  [
    'unknown pool',
    (q) => {
      const u = unit(q, 0);
      delete u.wrong;
      u.pool = 'tiere';
    },
    /Liste "tiere" gibt es nicht/,
  ],
  [
    'gap without blank',
    (q) => {
      const u = unit(q, 0);
      delete u.q;
      u.gap = 'Der Mond kreist um die Erde.';
    },
    /muss ___ an der Stelle/,
  ],
  [
    'bad tf',
    (q) => {
      const u = unit(q, 0);
      delete u.q;
      u.tf = ['Die Erde ist rund'];
    },
    /"tf" muss eine Liste/,
  ],
  ['duplicate id', (q) => (unit(q, 1).id = 'f1'), /kommt zweimal vor/],
  ['unknown table', (q) => (unit(q, 1).rel = 'hauptstadt'), /Tabelle "hauptstadt" gibt es nicht/],
  ['table too small', (q) => (q.topics[0].units = q.topics[0].units.slice(0, 3)), /nur 2 Zeilen/],
  [
    'table without statement',
    (q) => delete (q.relations[0] as Record<string, unknown>).statement,
    /braucht "statement"/,
  ],
  [
    'unknown group',
    (q) => q.topics[0].units.push({ group: 'tiere', label: 'Hund', image: 'x.svg' } as never),
    /Gruppe "tiere" gibt es nicht/,
  ],
  [
    'picture unit without picture',
    (q) => {
      q.topics[0].units.push(
        ...(['A', 'B', 'C', 'D'].map((l) => ({
          group: 'g',
          label: l,
          source: 's1/p1',
        })) as never[]),
      );
    },
    /braucht "image"/,
  ],
  ['unknown source', (q) => (unit(q, 0).source = 's2/p1'), /Quelle "s2" gibt es nicht/],
  ['unknown part', (q) => (unit(q, 0).source = 's1/p9'), /Teil "s1\/p9" gibt es nicht/],
  ['part missing on unit', (q) => (unit(q, 0).source = 's1'), /aus welchem Teil/],
  [
    'uncovered part',
    (q) => q.sources[0].parts.push({ id: 'p2', what: 'Karte' }),
    /wird von keiner Einheit abgedeckt/,
  ],
  ['bad origin', (q) => (unit(q, 0).origin = 'internet'), /"origin" muss/],
  [
    'order prompt out of range',
    (q) =>
      q.topics[0].units.push({
        id: 'o',
        name: 'Reihe',
        items: ['a', 'b'],
        prompts: [{ q: 'Erstes?', i: 5, level: 1 }],
        source: 's1/p1',
      } as never),
    /Eintrag 5, den es nicht gibt/,
  ],
  [
    'word missing',
    (q) => q.topics[0].units.push({ word: '', source: 's1/p1' } as never),
    /braucht "word"/,
  ],
  [
    'unknown skill',
    (q) => q.topics[0].units.push({ skill: 'wurzel', origin: 'parent' } as never),
    /"skill" muss eins davon sein/,
  ],
  [
    'bad times tables',
    (q) =>
      q.topics[0].units.push({ skill: 'mul', tables: [0, 'sieben'], origin: 'parent' } as never),
    /"tables" muss eine Liste/,
  ],
  [
    'unknown catalog picture',
    (q) =>
      q.topics[0].units.push({
        id: 'k',
        q: 'Welche Flagge?',
        answer: 'Tirol',
        wrong: ['a', 'b', 'c'],
        image: { catalog: 'flagge-mars' },
        source: 's1/p1',
      } as never),
    /gibt es im Bilderkatalog nicht/,
  ],
];

test('the valid base compiles without errors', () => {
  const r = compile(base(), { catalog: [] });
  assert.deepEqual(r.errors, []);
});

for (const [name, change, expected] of CASES)
  test(`broken Quelle: ${name}`, () => {
    const q = structuredClone(base()) as Q;
    change(q);
    const r = compile(q, { catalog: ['flagge-tirol'] });
    assert.ok(r.errors.length > 0, 'an error is reported');
    assert.ok(
      r.errors.some((e) => expected.test(e.message)),
      `expected ${expected} in:\n${r.errors.map((e) => e.message).join('\n')}`,
    );
    r.errors.forEach((e) => assert.ok(e.where.length > 0));
  });

test('at least 30 broken files are covered', () => assert.ok(CASES.length >= 30));

test('a file that is not an object gets one clear message', () => {
  const r = compile([1, 2, 3]);
  assert.equal(r.errors.length, 1);
  assert.match(r.errors[0].message, /kein Lernpaket/);
});

test('the repair prompt lists every error and asks for the whole JSON again', () => {
  const q = structuredClone(base()) as Q;
  delete unit(q, 0).answer;
  q.examDate = 'morgen';
  const r = compile(q);
  const text = repairPrompt(r.errors);
  assert.match(text, /^Die KompassMe-App hat in deinem JSON diese Fehler gefunden:/);
  assert.match(text, /1\. .*answer/);
  assert.match(text, /2\. Kopf: "examDate"/);
  assert.match(text, /einzigen Codeblock/);
});

test('a source photo makes the pack private', () => {
  const q = structuredClone(base()) as Q;
  unit(q, 0).image = {
    data: 'data:image/png;base64,iVBORw0KGgo=',
    origin: 'source-photo',
    name: 'karte',
  };
  const r = compile(q);
  assert.deepEqual(r.errors, []);
  assert.equal(r.pack.pack.private, true);
  assert.equal(r.pack.images[0].sourceId, 's1');
});

test('the age can be given instead of the band', () => {
  const q = structuredClone(base()) as Q;
  q.learner = { age: 9 } as never;
  assert.equal(compile(q).pack.learner.band, '8-9');
});

test('the example template is still valid with the old age band', () => {
  const r = compile(readJson('tests/fixtures/sonnensystem-0.2.quelle.json'), {
    resolveFile: () => ({ kind: 'svg', svg: '<svg/>' }),
  });
  assert.deepEqual(r.errors, []);
  assert.equal(r.pack.learner.band, '10-11');
});

test('Papieraufgaben: copied with ids, checked for task, answer and source; file names', () => {
  const ok = compileExample('sonnensystem');
  assert.deepEqual(ok.errors, []);
  assert.equal(ok.pack.pack.subject, 'Sachunterricht');
  assert.equal(ok.pack.topics[0].paper![0].id, 'pl-paper-1');
  assert.equal(ok.pack.topics[0].paper![0].lines, 3);
  assert.equal(packFileName(ok.pack), 'KompassMe_Sachunterricht_Sonnensystem.lernpaket');
  assert.equal(
    packFileName(ok.pack, '2026-12-15'),
    'KompassMe_Sachunterricht_Sonnensystem_Test-2026-12-15.lernpaket',
  );
  const words = compileExample('lernwoerter').pack;
  assert.equal(packFileName(words), 'KompassMe_Deutsch_Lernwoerter-Woche-12.lernpaket');
  const bad = compile({
    schema: '1.0',
    id: 'p',
    title: 'Körperteile',
    sources: [{ id: 's1', kind: 'photo', name: 'Blatt', parts: [{ id: 'p1', what: 'x' }] }],
    topics: [
      {
        id: 't',
        name: 'Körper',
        units: [{ q: 'Wie viele Finger hat eine Hand?', answer: 'fünf', source: 's1/p1' }],
        paper: [
          { task: 'Zeichne einen Körper.', source: 's1/p1' },
          { task: 'Schreib Sätze.', answer: 'Beispiel', source: 's1/p9', kind: 'poem' },
          'kein Objekt',
        ],
      },
    ],
  });
  const m = bad.errors.map((e) => e.message).join('\n');
  assert.match(m, /"answer" fehlt/);
  assert.match(m, /Die Quelle "s1\/p9" gibt es nicht/);
  assert.match(m, /"kind" muss eins davon sein/);
  assert.match(m, /Jede Papieraufgabe ist ein Objekt/);
  assert.equal(
    packFileName(compile({ id: 'x', title: 'Körperteile', topics: [] }).pack),
    'KompassMe_Koerperteile.lernpaket',
  );
});
