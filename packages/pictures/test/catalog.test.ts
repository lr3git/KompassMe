import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = join(dirname(fileURLToPath(import.meta.url)), '..');
const index = JSON.parse(readFileSync(join(dir, 'index.json'), 'utf8'));

test('every picture is listed with origin, licence, label, category and tags', () => {
  assert.ok(index.pictures.length >= 30);
  const ids = new Set();
  for (const p of index.pictures) {
    assert.match(p.id, /^[a-z0-9-]+$/);
    assert.ok(!ids.has(p.id), `duplicate ${p.id}`);
    ids.add(p.id);
    assert.ok(p.label && p.category && p.tags.length, p.id);
    assert.ok(['own', 'licensed'].includes(p.origin), p.id);
    assert.ok(p.licence, p.id);
    assert.ok(existsSync(join(dir, p.file)), p.file);
  }
});

test('every SVG file is in the index and contains no program code', () => {
  const listed = new Set(index.pictures.map((p: { file: string }) => p.file));
  for (const f of readdirSync(join(dir, 'svg'))) {
    assert.ok(listed.has(`svg/${f}`), `${f} is not in index.json`);
    const s = readFileSync(join(dir, 'svg', f), 'utf8');
    assert.doesNotMatch(s, /<script|on\w+\s*=|javascript:|<foreignObject|href=/i, f);
    assert.match(s, /role="img" aria-label="[^"]+"/, f);
  }
});
