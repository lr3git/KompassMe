import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  PROMPT_VERSION,
  checkPrompt,
  compile,
  makePrompt,
  readPack,
  shapeExamples,
  type PackKind,
} from '../src/index.ts';
import schema from '../schema/quelle-1.0.schema.json' with { type: 'json' };

const KINDS: PackKind[] = ['wissen', 'woerter', 'rechnen', 'gemischt'];
const catalog = ['planet-mars', 'planet-jupiter', 'planet-saturn', 'planet-neptun'];

test('prompt kit: every example in the prompts compiles as it stands', () => {
  for (const kind of KINDS)
    for (const s of shapeExamples(kind)) {
      const units = ([] as unknown[]).concat(s.example);
      const used = [...new Set(JSON.stringify(units).match(/s1\/p\d+/g) || ['s1/p1'])];
      const src = {
        schema: '1.0',
        id: 'beispiel',
        title: 'Beispiel',
        ...(s.extra || {}),
        sources: [
          {
            id: 's1',
            kind: 'photo',
            name: 'Blatt',
            parts: used.map((r) => ({ id: r.slice(3), what: r })),
          },
        ],
        topics: [{ id: 't', name: 'Thema', units }],
      };
      const r = compile(src, { catalog });
      assert.deepEqual(
        r.errors.map((e) => e.message),
        [],
        `${kind}: ${s.title}`,
      );
    }
});

test('prompt kit: field descriptions come from the schema, the version is stamped', () => {
  const p = makePrompt({ kind: 'gemischt', band: '8-9' });
  const desc = (f: string) =>
    (schema.$defs.unit.properties as Record<string, { description?: string }>)[f].description!;
  for (const f of ['wrong', 'gap', 'article', 'forms', 'skill'])
    assert.ok(p.includes(desc(f).replace(/\s+/g, ' ').trim()), `description of ${f}`);
  assert.ok(p.includes(`"promptVersion": "${PROMPT_VERSION}"`));
  assert.ok(p.includes('planet-mars – '));
  assert.ok(p.length < 24000, `gemischt is ${p.length} characters`);
});

test('prompt kit: variants only carry what they need', () => {
  const w = makePrompt({ kind: 'woerter', band: '8-9', subject: 'Deutsch' });
  assert.ok(
    w.includes('Formen erkennen') && !w.includes('## Rechnen') && !w.includes('Bilderkatalog'),
  );
  assert.ok(w.includes('"spelling": "strict"'));
  const m = makePrompt({ kind: 'rechnen', band: '8-9' });
  assert.ok(m.includes('keine einzelnen Aufgaben') && !m.includes('Formen erkennen'));
  const k = makePrompt({
    kind: 'wissen',
    band: '10-11',
    grade: '4. Klasse',
    examDate: '2027-01-15',
    pages: 3,
  });
  assert.ok(k.includes('4. Klasse') && k.includes('2027-01-15') && k.includes('3 Seiten'));
});

test('prompt kit: a typical chat answer (list, then the JSON) is read by the app', () => {
  const answer = [
    'Schritt 1 – Gelesen: Seite 1: Wasserkreislauf, Verdunsten, Wolken.',
    '',
    '```json',
    JSON.stringify({
      schema: '1.0',
      id: 'wasser',
      title: 'Wasserkreislauf',
      subject: 'Sachunterricht',
      learner: { band: '8-9' },
      meta: { madeWith: 'prompt-kit', promptVersion: PROMPT_VERSION },
      sources: [{ id: 's1', kind: 'photo', name: 'Blatt', parts: [{ id: 'p1', what: 'Wasser' }] }],
      topics: [
        {
          id: 'w',
          name: 'Wasser',
          units: shapeExamples('wissen')
            .slice(0, 2)
            .map((s) => s.example),
        },
      ],
    }),
    '```',
  ].join('\n');
  const r = readPack(answer);
  assert.ok(r.ok);
  const c = compile(r.value);
  assert.deepEqual(c.errors, []);
  assert.equal(c.pack.pack.meta?.promptVersion, PROMPT_VERSION);
  assert.ok(checkPrompt('{"a":1}').includes('```json\n{"a":1}\n```'));
});

test('saved assistants: instructions fit a Custom GPT (8,000 characters); inline examples compile', async () => {
  const { assistantInstructions } = await import('../src/index.ts');
  const t = assistantInstructions();
  assert.ok(t.length <= 7500, `${t.length} characters`);
  const snippets = [...t.matchAll(/`(\{.*?\})`/g)].map((m) => JSON.parse(m[1]));
  const units = snippets.filter((s) => s.source && !s.task);
  assert.ok(units.length >= 8);
  const src = {
    schema: '1.0',
    id: 'a',
    title: 'A',
    relations: [
      {
        id: 'kind',
        forward: 'Wie heißt das Junge vom {a}?',
        backward: 'Wessen Junges ist das {b}?',
        statement: 'Das Junge vom {a} heißt {b}.',
      },
    ],
    sources: [
      {
        id: 's1',
        kind: 'photo',
        name: 'B',
        parts: [
          { id: 'p1', what: 'x' },
          { id: 'p2', what: 'y' },
        ],
      },
    ],
    topics: [
      {
        id: 't',
        name: 'T',
        units: units.flatMap((u) =>
          u.rel
            ? [
                u,
                { ...u, a: 'Schaf', b: 'Lamm' },
                { ...u, a: 'Rind', b: 'Kalb' },
                { ...u, a: 'Schwein', b: 'Ferkel' },
              ]
            : [u],
        ),
        paper: snippets.filter((s) => s.task),
      },
    ],
  };
  const r = compile(src);
  assert.deepEqual(
    r.errors.map((e) => e.message),
    [],
  );
});
