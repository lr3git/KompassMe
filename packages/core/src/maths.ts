/** Maths practice: tasks are generated fresh each time, so the child practises the method. */
import { one, randInt, uniq, type Rnd } from './util.ts';

export type SkillKind = 'add' | 'sub' | 'mul' | 'div' | 'round' | 'place';
export interface SkillSpec {
  skill: SkillKind;
  /** add, sub, round, place: largest number used */
  max?: number;
  /** add/sub: 'yes' always carrying/borrowing, 'no' never, 'mixed' either (default) */
  carry?: 'yes' | 'no' | 'mixed';
  /** mul/div: which tables, default 1–10 */
  tables?: number[];
  /** div: 'yes' always a remainder, 'no' never (default), 'mixed' either */
  remainder?: 'yes' | 'no' | 'mixed';
  /** round: 10, 100 or 1000 */
  to?: number;
}

export interface Task {
  prompt: string;
  /** the answer as the child types it, e.g. "633" or "8 R 3" */
  answer: string;
  /** shown after a wrong answer, one line per step */
  solution: string[];
  /** plausible wrong answers for multiple choice */
  wrong: string[];
}

export const SKILL_KINDS: SkillKind[] = ['add', 'sub', 'mul', 'div', 'round', 'place'];
const PLACES = ['Einer', 'Zehner', 'Hunderter', 'Tausender', 'Zehntausender'];

const digits = (n: number) => String(n).split('').reverse().map(Number);
/** true when adding a and b needs a carry somewhere */
const hasCarry = (a: number, b: number) => {
  const x = digits(a),
    y = digits(b);
  let c = 0;
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const s = (x[i] || 0) + (y[i] || 0) + c;
    if (s >= 10) return true;
    c = 0;
  }
  return false;
};
/** true when a − b needs borrowing somewhere */
const hasBorrow = (a: number, b: number) => {
  const x = digits(a),
    y = digits(b);
  return y.some((d, i) => d > (x[i] || 0));
};

function wantCarry(mode: SkillSpec['carry'], rnd: Rnd): boolean {
  if (mode === 'yes') return true;
  if (mode === 'no') return false;
  return rnd() < 0.6;
}

/** Statement for a skill unit, used on the learning card and in reports. */
export function skillStatement(spec: SkillSpec): string {
  const max = spec.max ?? 100;
  const t = (spec.tables ?? []).length
    ? (spec.tables as number[]).join('er-, ') + 'er-Reihe'
    : 'Einmaleins';
  switch (spec.skill) {
    case 'add':
      return `Plus rechnen bis ${max.toLocaleString('de-AT')}`;
    case 'sub':
      return `Minus rechnen bis ${max.toLocaleString('de-AT')}`;
    case 'mul':
      return `Malrechnen: ${t}`;
    case 'div':
      return `Dividieren: ${t}${spec.remainder === 'yes' ? ' mit Rest' : ''}`;
    case 'round':
      return `Runden auf ${(spec.to ?? 10).toLocaleString('de-AT')}er`;
    case 'place':
      return `Stellenwerte bis ${max.toLocaleString('de-AT')}`;
  }
}

function addTask(spec: SkillSpec, rnd: Rnd): Task {
  const max = spec.max ?? 100;
  const carry = wantCarry(spec.carry, rnd);
  let a = 0,
    b = 0;
  for (let k = 0; k < 500; k++) {
    a = randInt(Math.max(1, Math.floor(max / 10)), max - 1, rnd);
    b = randInt(1, max - a, rnd);
    if (hasCarry(a, b) === carry) break;
  }
  const sum = a + b;
  const x = digits(a),
    y = digits(b);
  const steps: string[] = [];
  let c = 0;
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const s = (x[i] || 0) + (y[i] || 0) + c;
    const parts = [x[i] || 0, y[i] || 0].concat(c ? [c] : []).join(' + ');
    steps.push(`${PLACES[i]}: ${parts} = ${s}` + (s >= 10 ? ` → schreibe ${s % 10}, merke 1` : ''));
    c = s >= 10 ? 1 : 0;
  }
  if (c) steps.push(`${PLACES[Math.max(x.length, y.length)]}: 1`);
  steps.push(`Ergebnis: ${sum}`);
  const wrong = [sum + 10, sum - 10, sum + 1, sum - 1, carry ? sum - 10 : sum + 100].filter(
    (v) => v > 0 && v !== sum,
  );
  return {
    prompt: `${a} + ${b} = ?`,
    answer: String(sum),
    solution: steps,
    wrong: uniq(wrong.map(String)),
  };
}

function subTask(spec: SkillSpec, rnd: Rnd): Task {
  const max = spec.max ?? 100;
  const borrow = wantCarry(spec.carry, rnd);
  let a = 0,
    b = 0;
  for (let k = 0; k < 500; k++) {
    a = randInt(Math.max(2, Math.floor(max / 10)), max, rnd);
    b = randInt(1, a - 1, rnd);
    if (hasBorrow(a, b) === borrow) break;
  }
  const r = a - b;
  // Split the number being taken away into its places: a neutral way to show the steps.
  const parts = digits(b)
    .map((d, i) => d * 10 ** i)
    .reverse()
    .filter((v) => v > 0);
  const steps: string[] = [];
  let cur = a;
  parts.forEach((p) => {
    steps.push(`${cur} − ${p} = ${cur - p}`);
    cur -= p;
  });
  steps.push(`Probe: ${r} + ${b} = ${a}`);
  const wrong = [r + 10, r - 10, r + 1, r - 1].filter((v) => v >= 0 && v !== r);
  return {
    prompt: `${a} − ${b} = ?`,
    answer: String(r),
    solution: steps,
    wrong: uniq(wrong.map(String)),
  };
}

const tablesOf = (spec: SkillSpec) =>
  (spec.tables ?? []).length ? (spec.tables as number[]) : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

function mulTask(spec: SkillSpec, rnd: Rnd): Task {
  const t = one(tablesOf(spec), rnd),
    k = randInt(1, 10, rnd);
  const [x, y] = rnd() < 0.5 ? [k, t] : [t, k];
  const p = x * y;
  const steps =
    y <= 5 && y > 1
      ? [`${x} · ${y} = ${Array(y).fill(x).join(' + ')} = ${p}`]
      : y > 5 && y < 10
        ? [`${x} · ${y} = ${x} · 10 − ${x} · ${10 - y} = ${x * 10} − ${x * (10 - y)} = ${p}`]
        : [`${x} · ${y} = ${p}`];
  const wrong = [p + x, p - x, p + y, p - y].filter((v) => v > 0 && v !== p);
  return {
    prompt: `${x} · ${y} = ?`,
    answer: String(p),
    solution: steps,
    wrong: uniq(wrong.map(String)),
  };
}

function divTask(spec: SkillSpec, rnd: Rnd): Task {
  const withRest = spec.remainder === 'yes' || (spec.remainder === 'mixed' && rnd() < 0.5);
  const usable = tablesOf(spec).filter((n) => n > (withRest ? 1 : 0));
  const t = one(usable.length ? usable : tablesOf(spec), rnd),
    k = randInt(1, 10, rnd);
  const rest = withRest && t > 1 ? randInt(1, t - 1, rnd) : 0;
  const n = t * k + rest;
  const answer = rest ? `${k} R ${rest}` : String(k);
  const steps = rest
    ? [
        `${n} : ${t} = ${k} Rest ${rest}`,
        `denn ${k} · ${t} = ${t * k} und ${n} − ${t * k} = ${rest}`,
      ]
    : [`${n} : ${t} = ${k}`, `denn ${k} · ${t} = ${n}`];
  const wrong = rest
    ? [
        `${k} R ${rest === 1 ? 2 : rest - 1}`,
        `${k + 1} R ${rest}`,
        `${k - 1 > 0 ? k - 1 : k + 2} R ${rest}`,
      ]
    : [String(k + 1), String(k > 1 ? k - 1 : k + 2), String(k + 2)];
  return {
    prompt: `${n} : ${t} = ?`,
    answer,
    solution: steps,
    wrong: uniq(wrong.filter((w) => w !== answer)),
  };
}

function roundTask(spec: SkillSpec, rnd: Rnd): Task {
  const to = spec.to ?? 10,
    max = spec.max ?? 1000;
  let n = randInt(to + 1, max, rnd);
  if (n % to === 0) n += 1 + Math.floor(rnd() * (to - 1));
  const r = Math.round(n / to) * to;
  const place = to === 10 ? 'Einerstelle' : to === 100 ? 'Zehnerstelle' : 'Hunderterstelle';
  const d = Math.floor((n % to) / (to / 10));
  const steps = [
    `${n} auf ${to}er runden: Schau auf die ${place}. Dort steht ${d}.`,
    d >= 5 ? `${d} ist 5 oder mehr → aufrunden → ${r}` : `${d} ist kleiner als 5 → abrunden → ${r}`,
  ];
  const other = d >= 5 ? r - to : r + to;
  return {
    prompt: `Runde ${n} auf ${to}er.`,
    answer: String(r),
    solution: steps,
    wrong: uniq([other, n, r + to * 2].filter((v) => v !== r).map(String)),
  };
}

function placeTask(spec: SkillSpec, rnd: Rnd): Task {
  const max = spec.max ?? 1000;
  let n = 0,
    i = 0,
    dd: number[] = [];
  // The asked digit must be non-zero and appear only once, so the question has one answer.
  for (let k = 0; k < 200; k++) {
    n = randInt(Math.max(10, Math.floor(max / 10)), max - 1, rnd);
    dd = digits(n);
    i = randInt(0, dd.length - 1, rnd);
    if (dd[i] !== 0 && dd.filter((x) => x === dd[i]).length === 1) break;
  }
  const d = dd[i],
    value = d * 10 ** i;
  const split = dd
    .map((x, j) => `${x} ${PLACES[j]}`)
    .reverse()
    .join(', ');
  const steps = [
    `${n} = ${split}`,
    `Die Ziffer ${d} steht an der ${PLACES[i]}stelle und hat den Wert ${value}.`,
  ];
  return {
    prompt: `Welchen Wert hat die Ziffer ${d} in ${n}?`,
    answer: String(value),
    solution: steps,
    wrong: uniq(
      [d, value * 10, value / 10]
        .filter((v) => Number.isInteger(v) && v !== value && v > 0)
        .map(String),
    ),
  };
}

/** Makes one task. The level changes only how it is answered (choice or typed), not the numbers. */
export function makeTask(spec: SkillSpec, rnd: Rnd): Task {
  switch (spec.skill) {
    case 'add':
      return addTask(spec, rnd);
    case 'sub':
      return subTask(spec, rnd);
    case 'mul':
      return mulTask(spec, rnd);
    case 'div':
      return divTask(spec, rnd);
    case 'round':
      return roundTask(spec, rnd);
    case 'place':
      return placeTask(spec, rnd);
  }
}

/** Reads a typed maths answer: "633", "6 33", "8R3", "8 r 3", "8 Rest 3". */
export function parseAnswer(input: string): string | null {
  const s = String(input).trim().replace(/\s+/g, ' ');
  const rest = s.match(/^(\d[\d .]*)\s*(?:r|rest)\s*(\d+)$/i);
  if (rest) return `${Number(rest[1].replace(/[ .]/g, ''))} R ${Number(rest[2])}`;
  if (/^-?\d[\d .]*$/.test(s)) return String(Number(s.replace(/[ .]/g, '')));
  return null;
}

export const checkMaths = (input: string, answer: string): boolean =>
  parseAnswer(input) === parseAnswer(answer);

/** Independent check of a task's answer, used by the tests and the question check. */
export function solve(prompt: string): string | null {
  let m = prompt.match(/^(\d+) \+ (\d+) = \?$/);
  if (m) return String(Number(m[1]) + Number(m[2]));
  m = prompt.match(/^(\d+) − (\d+) = \?$/);
  if (m) return String(Number(m[1]) - Number(m[2]));
  m = prompt.match(/^(\d+) · (\d+) = \?$/);
  if (m) return String(Number(m[1]) * Number(m[2]));
  m = prompt.match(/^(\d+) : (\d+) = \?$/);
  if (m) {
    const a = Number(m[1]),
      b = Number(m[2]),
      q = Math.floor(a / b),
      r = a % b;
    return r ? `${q} R ${r}` : String(q);
  }
  m = prompt.match(/^Runde (\d+) auf (\d+)er\.$/);
  if (m) return String(Math.floor(Number(m[1]) / Number(m[2]) + 0.5) * Number(m[2]));
  m = prompt.match(/^Welchen Wert hat die Ziffer (\d) in (\d+)\?$/);
  if (m) {
    const ds = digits(Number(m[2]));
    const i = ds.indexOf(Number(m[1]));
    return i < 0 ? null : String(Number(m[1]) * 10 ** i);
  }
  return null;
}
