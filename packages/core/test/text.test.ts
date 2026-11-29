import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  hintFor,
  letterDiff,
  maskWord,
  matchStrict,
  matchText,
  misspellings,
  rng,
} from '../src/index.ts';

test('lenient matching accepts small slips but not a sibling answer', () => {
  assert.equal(matchText('Innsbruck', ['Innsbruck'], [], true), 'exact');
  assert.equal(matchText('Insbruck', ['Innsbruck'], ['Salzburg'], true), 'near');
  assert.equal(matchText('die Steiermark', ['Steiermark'], [], true), 'exact');
  assert.equal(matchText('Salzburg', ['Innsbruck'], ['Salzburg'], true), null);
});

test('"abnehmender Halbmond" is not accepted for "zunehmender Halbmond"', () => {
  const others = ['Halbmond (abnehmend)', 'abnehmender Halbmond', 'Vollmond', 'Neumond'];
  assert.equal(
    matchText(
      'abnehmender Halbmond',
      ['Halbmond (zunehmend)', 'zunehmender Halbmond'],
      others,
      true,
    ),
    null,
  );
  assert.equal(
    matchText(
      'zunehmender Halbmnd',
      ['Halbmond (zunehmend)', 'zunehmender Halbmond'],
      others,
      true,
    ),
    'near',
  );
});

test('numbers and very short answers need exact input and get no hint', () => {
  assert.equal(matchText('364', ['365'], [], true), null);
  assert.equal(hintFor('365'), null);
  assert.equal(hintFor('Wo'), null);
  assert.equal(hintFor('im O'), null);
  assert.deepEqual(hintFor('Innsbruck'), { first: 'I', letters: 9 });
});

test('strict spelling: every letter and capital counts', () => {
  assert.equal(matchStrict('Fahrrad', ['Fahrrad']), true);
  assert.equal(matchStrict(' Fahrrad ', ['Fahrrad']), true);
  assert.equal(matchStrict('fahrrad', ['Fahrrad']), false);
  assert.equal(matchStrict('Fahrad', ['Fahrrad']), false);
  assert.equal(matchStrict('Strasse', ['Straße']), false);
  assert.equal(matchStrict('Straße', ['Straße']), true);
});

test('letter diff marks the missing letter', () => {
  const d = letterDiff('Fahrad', 'Fahrrad');
  assert.equal(d.map((x) => x.ch).join(''), 'Fahrrad');
  assert.equal(d.filter((x) => x.mark === 'missing').length, 1);
  assert.equal(d.filter((x) => x.mark !== 'ok' && x.mark !== 'missing').length, 0);
  const w = letterDiff('Hunt', 'Hund');
  assert.deepEqual(
    w.map((x) => x.mark),
    ['ok', 'ok', 'ok', 'wrong'],
  );
});

const WORDS = [
  'Fahrrad',
  'Straße',
  'Fuß',
  'Wasser',
  'Mutter',
  'Vogel',
  'Vater',
  'Biene',
  'Kleid',
  'fahren',
  'Zahn',
  'Stuhl',
  'Bäume',
  'Häuser',
  'Brücke',
  'Katze',
  'Hund',
  'Wald',
  'Stadt',
  'Kind',
  'Uhr',
  'Ohr',
  'sehen',
  'Schiff',
  'Sonne',
  'Himmel',
  'Blume',
  'Schule',
  'Freund',
  'Fenster',
  'Zimmer',
  'Tisch',
  'schnell',
  'spielen',
  'Lehrer',
  'Tier',
  'Spiel',
  'Tür',
  'Glück',
  'Rad',
  'Bett',
  'Apfel',
  'Pferd',
  'Nuss',
  'Fluss',
  'groß',
  'süß',
  'Eis',
  'Kuh',
  'Ei',
];

test('misspellings never contain the right word or an accepted form (200 cases)', () => {
  let cases = 0;
  for (const w of WORDS)
    for (const acc of [[], [w.toLowerCase() === w ? w : w]]) {
      const m = misspellings(w, acc);
      assert.ok(m.length >= 1, `no misspelling for ${w}`);
      assert.ok(!m.includes(w), `${w} offered as its own misspelling`);
      acc.forEach((a) => assert.ok(!m.includes(a)));
      assert.equal(new Set(m).size, m.length);
      cases += 2;
    }
  for (let i = 0; i < 100; i++) {
    const w = WORDS[i % WORDS.length];
    assert.ok(!misspellings(w, ['Strasse']).includes(w));
    cases++;
  }
  assert.ok(cases >= 200);
});

test('every word yields at least two misspellings for a three-option question', () => {
  for (const w of WORDS) assert.ok(misspellings(w).length >= 2, w);
});

test('masked words keep their length and hide tricky letters', () => {
  const rnd = rng(3);
  const m = maskWord('Fahrrad', 1, rnd);
  assert.equal(Array.from(m).length, 7);
  assert.equal((m.match(/_/g) || []).length, 1);
});
