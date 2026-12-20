import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  checkQuestions,
  claims,
  compile,
  migratePack,
  migrateQuelle,
  overlapCheck,
  readSecondReading,
  secondReadingTask,
  validatePack,
} from '../src/index.ts';
import { compileExample, readJson } from './helpers.ts';

test('word overlap: copied sentences are found, own words pass', () => {
  const pack = compileExample('formen-fakt').pack;
  const material =
    'Wenn die Sonne Wasser erwärmt, verdunstet es und steigt als Wasserdampf auf. Das ist der Anfang.';
  const found = overlapCheck(pack, [material]);
  assert.deepEqual(
    found.map((f) => f.unit),
    ['u-verdunsten'],
  );
  assert.deepEqual(
    overlapCheck(pack, ['Ganz anderer Text über Berge und Täler in Österreich.']),
    [],
  );
});

test('answer leak: a question that contains its own answer is flagged', () => {
  const r = compile({
    id: 'leak',
    title: 'Leck',
    learner: { band: '10-11' },
    topics: [
      {
        id: 't',
        name: 'T',
        units: [
          {
            id: 'l',
            q: 'Die Hauptstadt von Tirol ist Innsbruck. Wie heißt die Hauptstadt von Tirol?',
            answer: 'Innsbruck',
            wrong: ['Graz', 'Linz', 'Wien'],
            origin: 'parent',
          },
        ],
      },
    ],
  });
  const c = checkQuestions(r.pack, 5);
  assert.ok(c.problems.some((p) => /verrät die Antwort/.test(p)));
});

test('answer leak: a table row with the same word on both sides is fine', () => {
  const rows = [
    ['Tirol', 'Innsbruck'],
    ['Salzburg', 'Salzburg'],
    ['Kärnten', 'Klagenfurt'],
    ['Wien', 'Wien'],
  ];
  const r = compile({
    id: 'hs',
    title: 'HS',
    learner: { band: '10-11' },
    relations: [
      {
        id: 'hs',
        forward: 'Was ist die Hauptstadt von {a}?',
        statement: '{b} ist die Hauptstadt von {a}.',
        typeSide: 'b',
      },
    ],
    topics: [
      { id: 't', name: 'T', units: rows.map(([a, b]) => ({ rel: 'hs', a, b, origin: 'parent' })) },
    ],
  });
  assert.deepEqual(r.errors, []);
  assert.deepEqual(checkQuestions(r.pack, 10).problems, []);
});

test('too few distinct wrong options are caught', () => {
  const r = compile({
    id: 'dup',
    title: 'Dup',
    learner: { band: '10-11' },
    topics: [
      {
        id: 't',
        name: 'T',
        units: [
          {
            id: 'd',
            q: 'Welche Zahl ist gerade?',
            answer: '4',
            wrong: ['4', '4', '3'],
            origin: 'parent',
          },
        ],
      },
    ],
  });
  const c = checkQuestions(r.pack, 10);
  assert.ok(c.problems.some((p) => /nur 2 Möglichkeiten/.test(p)));
});

test('second reading: unchecked, ok, changed, open findings and resolutions', () => {
  const pack = compileExample('formen-paar').pack;
  const cl = claims(pack);
  assert.equal(readSecondReading(null, cl).unread.length, cl.length);
  const verdicts = {
    reader: 'zweite Leserin',
    date: '2026-11-29',
    units: {
      [cl[0].id]: { h: cl[0].h, verdict: 'ok' },
      [cl[1].id]: { h: 'deadbeef', verdict: 'ok' },
      [cl[2].id]: { h: cl[2].h, verdict: 'wrong', note: 'Blatt sagt anders' },
      [cl[3].id]: { h: cl[3].h, verdict: 'unclear', resolution: 'kept: Foto unscharf' },
    },
    missing: [{ source: 's1/p1', what: 'Ente und Küken' }],
  };
  const r = readSecondReading(verdicts, cl);
  assert.equal(r.ok, 1);
  assert.deepEqual(r.changed, [cl[1].id]);
  assert.deepEqual(r.unread, [cl[4].id]);
  assert.equal(r.kept.length, 1);
  assert.equal(r.errors.length, 2);
  assert.match(r.errors[0], /ist „wrong“/);
  assert.match(r.errors[1], /Ente und Küken/);
  const task = secondReadingTask(pack, cl);
  assert.match(task, /## A\. Claims from the material/);
  assert.ok(task.includes(`h=${cl[0].h}`));
});

test('migration 0.2 → 1.0: the Sonnensystem example converts without loss', () => {
  const old = readJson('tests/fixtures/sonnensystem-0.2.quelle.json');
  const svg = () => ({ kind: 'svg' as const, svg: '<svg/>' });
  const fromOld = compile(migrateQuelle(old), { resolveFile: svg, today: '2026-11-29' }).pack;
  const fromNew = compile(readJson('examples/sonnensystem/quelle.json'), {
    resolveFile: svg,
    today: '2026-11-29',
  }).pack;
  // subject and Papieraufgaben came later (change log 17) and are not in the old file
  const strip = (p: typeof fromOld) => ({
    ...p,
    pack: { ...p.pack, meta: null, subject: '' },
    topics: p.topics.map((t) => {
      const c = { ...t };
      delete c.paper;
      return c;
    }),
  });
  assert.deepEqual(strip(fromOld), strip(fromNew));
  // An old compiled pack gets the new band, the privacy flag and meta.
  const oldPack = {
    ...structuredClone(fromNew),
    schema: '0.2',
    learner: { ...fromNew.learner, band: '9-11' },
  } as never;
  const m = migratePack(oldPack);
  assert.equal(m.schema, '1.0');
  assert.equal(m.learner.band, '10-11');
  assert.equal(m.pack.private, false);
});

test('the pack validator refuses pictures with program code', () => {
  const pack = structuredClone(compileExample('formen-bild').pack);
  pack.images[0].svg = '<svg onload="alert(1)"></svg>';
  assert.ok(validatePack(pack).some((e) => /Programmcode/.test(e)));
  const p2 = structuredClone(compileExample('formen-bild').pack);
  p2.images[0] = { ...p2.images[0], kind: 'data', data: 'data:text/html;base64,PHNjcmlwdD4=' };
  assert.ok(validatePack(p2).some((e) => /nur PNG/.test(e)));
});

test('the pack validator refuses a wrong privacy flag and oversized files', () => {
  const pack = structuredClone(compileExample('formen-fakt').pack);
  pack.pack.private = true;
  assert.ok(validatePack(pack).some((e) => /privat/.test(e)));
  assert.ok(
    validatePack(compileExample('formen-fakt').pack, 6 * 1024 * 1024).some((e) => /5 MB/.test(e)),
  );
});
