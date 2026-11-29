import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readPack } from '../src/index.ts';

const OBJ = {
  id: 'x',
  title: 'Bäume',
  topics: [{ id: 't', name: 'Wald', units: [{ q: 'Was ist „Laub“?', answer: 'Blätter' }] }],
};
const JSONTEXT = JSON.stringify(OBJ, null, 2);

const MESSY: [string, string][] = [
  ['plain JSON', JSONTEXT],
  ['with a BOM', '﻿' + JSONTEXT],
  [
    'in a json code block',
    'Hier ist dein Lernpaket:\n\n```json\n' + JSONTEXT + '\n```\n\nViel Erfolg!',
  ],
  ['in a code block without language', 'Gerne!\n```\n' + JSONTEXT + '\n```'],
  ['in an uppercase JSON block', '```JSON\n' + JSONTEXT + '\n```'],
  ['code block never closed', 'Lernpaket:\n```json\n' + JSONTEXT],
  ['text before, no code block', 'Das habe ich gelesen: Bäume. ' + JSONTEXT],
  ['text after, no code block', JSONTEXT + '\n\nSoll ich noch etwas ändern?'],
  ['text before and after', 'Ergebnis:\n' + JSONTEXT + '\nIch hoffe, das hilft {wirklich}.'],
  ['trailing comma in object', JSONTEXT.replace('"Blätter"', '"Blätter",')],
  ['trailing comma in array', JSONTEXT.replace(/\}\n\s*\]\n\s*\}\n\s*\]/, '},\n]\n}\n]')],
  ['typographic quotes around keys', JSONTEXT.replace('"title"', '“title”')],
  ['typographic quotes around a value', JSONTEXT.replace('"Bäume"', '“Bäume”')],
  ['German quotes inside a string are kept', JSONTEXT],
  ['missing final bracket', JSONTEXT.slice(0, -1)],
  ['missing last two brackets', JSONTEXT.replace(/\}\s*\]\s*\}\s*$/, '}]')],
  ['cut off after a comma', JSONTEXT.replace(/\n\s*\}\n\s*\]\n\s*\}\n\s*\]\n\}$/, ',')],
  ['Windows line endings', JSONTEXT.replace(/\n/g, '\r\n')],
  [
    'two code blocks, JSON first',
    '```json\n' + JSONTEXT + '\n```\nund als Beispiel:\n```\nkein json\n```',
  ],
  ['leading spaces and blank lines', '\n\n   ' + JSONTEXT + '\n\n'],
];

for (const [name, text] of MESSY)
  test(`tolerant reader: ${name}`, () => {
    const r = readPack(text);
    assert.equal(r.ok, true, r.error);
    assert.equal(r.value.title, 'Bäume');
    assert.equal(r.value.topics[0].units[0].q, 'Was ist „Laub“?');
  });

test('at least 20 messy inputs are covered', () => assert.ok(MESSY.length >= 20));

test('text without any JSON gets a clear message', () => {
  const r = readPack('Leider konnte ich das Foto nicht lesen.');
  assert.equal(r.ok, false);
  assert.match(r.error!, /kein gültiges JSON/);
  assert.equal(readPack('   ').ok, false);
});

test('repairs are reported in plain German', () => {
  const r = readPack('Hier:\n```json\n' + JSONTEXT.replace('"Blätter"', '"Blätter",') + '\n```');
  assert.ok(r.repairs.some((x) => /Kommas/.test(x)));
});
