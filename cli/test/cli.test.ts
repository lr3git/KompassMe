import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, writeFileSync, cpSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, create } from '../src/main.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const tmp = () => mkdtempSync(join(tmpdir(), 'kompassme-'));

test('building the same folder twice gives identical files', () => {
  const a = tmp(),
    b = tmp();
  assert.ok(build(join(ROOT, 'examples/sonnensystem'), { out: a, today: '2026-11-29' }).ok);
  assert.ok(build(join(ROOT, 'examples/sonnensystem'), { out: b, today: '2026-11-29' }).ok);
  const files = readdirSync(a).sort();
  assert.deepEqual(files, [
    'KompassMe_Sachunterricht_Sonnensystem.lernpaket',
    'kurzpruefung.md',
    'pruefbericht.md',
    'zweitlesung.md',
  ]);
  files.forEach((f) =>
    assert.equal(readFileSync(join(a, f), 'utf8'), readFileSync(join(b, f), 'utf8'), f),
  );
});

test('new copies the template, which then builds', () => {
  const dir = join(tmp(), 'neu');
  assert.ok(create(dir).ok);
  assert.ok(build(dir, { today: '2026-11-29' }).ok);
  assert.equal(create(dir).ok, false, 'does not overwrite');
});

test('errors stop the build with messages in German', () => {
  const dir = tmp();
  cpSync(join(ROOT, 'examples/formen-fakt'), dir, { recursive: true });
  const q = JSON.parse(readFileSync(join(dir, 'quelle.json'), 'utf8'));
  delete q.topics[0].units[0].answer;
  writeFileSync(join(dir, 'quelle.json'), JSON.stringify(q));
  const r = build(dir, { today: '2026-11-29' });
  assert.equal(r.ok, false);
  assert.ok(r.messages.some((m) => /fehlt die Antwort/.test(m)));
});

test('an open finding of the second reading stops the build', () => {
  const dir = tmp();
  cpSync(join(ROOT, 'examples/formen-paar'), dir, { recursive: true });
  writeFileSync(
    join(dir, 'zweitlesung.json'),
    JSON.stringify({
      reader: 'x',
      units: { 'u-kind-pferd': { h: 'x', verdict: 'wrong', note: 'falsch' } },
    }),
  );
  const r = build(dir, { today: '2026-11-29' });
  assert.equal(r.ok, false);
  assert.ok(r.messages.some((m) => /Zweitlesung: u-kind-pferd/.test(m)));
  assert.deepEqual(r.written, ['pruefbericht.md', 'zweitlesung.md']);
});
