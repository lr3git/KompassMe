/** Answer checking: lenient matching for knowledge questions, strict matching for spelling. */
import { uniq } from './util.ts';

export const norm = (s: string): string =>
  String(s)
    .toLowerCase()
    .normalize('NFC')
    .replace(/ß/g, 'ss')
    .replace(/[.,;:!?„“"'’()\-–→]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const fold = (s: string): string =>
  norm(s)
    .replace(/ä/g, 'a')
    .replace(/ö/g, 'o')
    .replace(/ü/g, 'u')
    .replace(/[ãáà]/g, 'a')
    .replace(/[éè]/g, 'e');

const stripArticle = (s: string): string =>
  norm(s).replace(/^(der|die|das|den|dem|im|in der|in|am) /, '');

/** Damerau-Levenshtein distance (a swap of two neighbours counts as one). */
export function lev(a: string, b: string): number {
  const m = a.length,
    n = b.length;
  const d: number[][] = [];
  for (let i = 0; i <= m; i++) d[i] = [i];
  for (let j = 0; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++)
    for (let j = 1; j <= n; j++) {
      const c = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  return d[m][n];
}

/**
 * Lenient matching for knowledge answers. Returns 'exact', 'near' or null.
 * A near-miss counts only if it is closer to the right answer than to every wrong one (`others`).
 */
export function matchText(
  input: string,
  accepted: string[],
  others: string[],
  lenient: boolean,
): 'exact' | 'near' | null {
  const inp = stripArticle(input);
  if (!inp) return null;
  const forms = uniq(accepted.map(stripArticle));
  if (forms.includes(inp)) return 'exact';
  if (forms.map(fold).includes(fold(inp))) return 'near';
  if (!lenient) return null;
  const fi = fold(inp);
  const wrong = (others || []).map((o) => fold(stripArticle(o)));
  if (wrong.includes(fi)) return null;
  for (const f of forms) {
    if (/\d/.test(f) || f.length <= 3) continue;
    const max = f.length <= 6 ? 1 : 2;
    const dist = lev(fi, fold(f));
    if (dist <= max && wrong.every((w) => lev(fi, w) > dist)) return 'near';
  }
  return null;
}

/** First letter and length as a hint, or null when a hint would give the answer away. */
export function hintFor(answer: string): { first: string; letters: number } | null {
  const a = String(answer).replace(/^(der|die|das|im|in der|in) /i, '');
  const letters = a.replace(/[^A-Za-zÄÖÜäöüßãé]/g, '').length;
  if (/\d/.test(a) || letters <= 2) return null;
  return { first: a[0], letters };
}

// ---------------------------------------------------------------- strict spelling

/** Tidies what was typed without changing letters: Unicode form, spaces, typographic apostrophes. */
export const tidy = (s: string): string =>
  String(s).normalize('NFC').replace(/[’`]/g, "'").replace(/\s+/g, ' ').trim();

/** Strict spelling check: every letter and every capital must match one accepted form. */
export const matchStrict = (input: string, accepted: string[]): boolean =>
  accepted.map(tidy).includes(tidy(input));

export interface LetterMark {
  ch: string;
  /** ok: right letter; missing: should be here; extra: should not be here; wrong: different letter */
  mark: 'ok' | 'missing' | 'extra' | 'wrong';
}

/**
 * Letter-by-letter comparison of what was typed with the right word, for feedback.
 * Read the result as the right word: missing and wrong letters are the ones to look at.
 */
export function letterDiff(typed: string, correct: string): LetterMark[] {
  const a = Array.from(tidy(typed)),
    b = Array.from(tidy(correct));
  const m = a.length,
    n = b.length;
  const d: number[][] = Array.from({ length: m + 1 }, (_, i) => [i]);
  for (let j = 0; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++)
    for (let j = 1; j <= n; j++)
      d[i][j] = Math.min(
        d[i - 1][j] + 1,
        d[i][j - 1] + 1,
        d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
  const out: LetterMark[] = [];
  let i = m,
    j = n;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && d[i][j] === d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)) {
      out.push({ ch: b[j - 1], mark: a[i - 1] === b[j - 1] ? 'ok' : 'wrong' });
      i--;
      j--;
    } else if (j > 0 && d[i][j] === d[i][j - 1] + 1) {
      out.push({ ch: b[j - 1], mark: 'missing' });
      j--;
    } else {
      out.push({ ch: a[i - 1], mark: 'extra' });
      i--;
    }
  }
  return out.reverse();
}

/**
 * Typical misspellings of a German word: doubling, ie/ei, s/ss/ß, dt/d/t, v/f, h after a vowel,
 * ä/e, äu/eu, ck/k, tz/z and capitalisation. Never returns the word itself or an accepted form.
 */
export function misspellings(word: string, accepted: string[] = []): string[] {
  const w = tidy(word);
  const out = new Set<string>();
  const add = (s: string) => {
    if (s && s !== w) out.add(s);
  };
  const replaceAt = (s: string, i: number, len: number, rep: string) =>
    s.slice(0, i) + rep + s.slice(i + len);
  const each = (re: RegExp, rep: (m: string) => string) => {
    for (const m of w.matchAll(re)) add(replaceAt(w, m.index ?? 0, m[0].length, rep(m[0])));
  };
  each(/([bdfglmnprt])\1/g, (m) => m[0]); // double → single
  each(/(?<=[aeiouäöü])([bdfglmnprt])(?![bdfglmnprt])/g, (m) => m + m); // single → double
  each(/ie/g, () => 'i');
  each(/ei/g, () => 'ie');
  each(/(?<![aeiou])i(?=[^e])/g, () => 'ie');
  each(/ß/g, () => 'ss');
  each(/ss/g, () => 'ß');
  each(/(?<=[aeiouäöü])s(?=[^s]|$)/g, () => 'ß');
  each(/dt$/g, () => 't');
  each(/d$/g, () => 't');
  each(/t$/g, () => 'd');
  each(/^V/g, () => 'F');
  each(/^v/g, () => 'f');
  each(/(?<=[aeiouäöüAEIOUÄÖÜ])h/g, () => '');
  each(/(?<=[aeiouäöüh])([bdfglmnprt])$/g, (m) => m + m);
  each(/^Ei/g, () => 'Ai');
  each(/ei/g, () => 'ai');
  each(/ä/g, () => 'e');
  each(/äu/g, () => 'eu');
  each(/ck/g, () => 'k');
  each(/tz/g, () => 'z');
  add(
    w[0] === w[0].toUpperCase() ? w[0].toLowerCase() + w.slice(1) : w[0].toUpperCase() + w.slice(1),
  );
  const acc = new Set(accepted.map(tidy));
  return [...out].filter((s) => !acc.has(s) && s.length > 0);
}

/** Letters worth practising: double letters, ie, ß, ck, tz, h after a vowel, umlauts. */
export function trickyPositions(word: string): number[] {
  const w = Array.from(tidy(word));
  const pos = new Set<number>();
  w.forEach((c, i) => {
    if (i > 0 && c === w[i - 1] && /[a-zäöü]/i.test(c)) pos.add(i);
    if (c === 'ß' || /[äöü]/.test(c)) pos.add(i);
    if (c === 'e' && w[i - 1] === 'i') pos.add(i);
    if (c === 'k' && w[i - 1] === 'c') pos.add(i - 1);
    if (c === 'z' && w[i - 1] === 't') pos.add(i - 1);
    if (c === 'h' && i > 0 && /[aeiouäöü]/.test(w[i - 1]) && i < w.length - 1) pos.add(i);
  });
  return [...pos].sort((a, b) => a - b);
}

/** The word with up to `count` tricky letters replaced by "_" (or other letters if none are tricky). */
export function maskWord(word: string, count: number, rnd: () => number): string {
  const w = Array.from(tidy(word));
  let pos = trickyPositions(word);
  if (!pos.length) pos = w.map((_, i) => i).filter((i) => i > 0 && /\p{L}/u.test(w[i]));
  const chosen = new Set<number>();
  while (chosen.size < Math.min(count, pos.length)) chosen.add(pos[Math.floor(rnd() * pos.length)]);
  return w.map((c, i) => (chosen.has(i) ? '_' : c)).join('');
}
