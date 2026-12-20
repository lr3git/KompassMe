/** The daily plan and the steps of one session. */
import type { PackIndex } from './engine.ts';
import { mode as modeOf, peek, type Progress } from './progress.ts';
import type { Band, Topic, Unit } from './types.ts';
import { daysBetween, shuffle, uniq, type Rnd } from './util.ts';

const isCore = (u: Unit) => u.scope === 'core';
const isKey = (u: Unit) => u.importance === 'key';
const isSkill = (u: Unit) => u.type === 'skill';
const isWord = (u: Unit) => u.type === 'word';
/** Lernwörter are introduced within this many learning days, because spelling tests come weekly. */
export const WORD_DAYS = 3;

/**
 * Spreads units across topics in proportion to each topic's size, keeping each topic's own order.
 * If time runs out, every topic has been started instead of the last ones missing completely.
 */
export function rotate(list: Unit[], topics: Topic[]): Unit[] {
  const by: Record<string, Unit[]> = {},
    order = topics.map((t) => t.id),
    keyed: { u: Unit; k: number; t: number }[] = [];
  list.forEach((u) => (by[u.topic] = by[u.topic] || []).push(u));
  Object.keys(by).forEach((t) =>
    by[t].forEach((u, i) => keyed.push({ u, k: (i + 0.5) / by[t].length, t: order.indexOf(t) })),
  );
  return keyed.sort((a, b) => a.k - b.k || a.t - b.t).map((x) => x.u);
}

const byTopic = (list: Unit[], topics: Topic[]) => {
  const o = topics.map((t) => t.id);
  return list
    .map((u, i) => [u, i] as const)
    .sort((a, b) => o.indexOf(a[0].topic) - o.indexOf(b[0].topic) || a[1] - b[1])
    .map((x) => x[0]);
};

export function plan(p: Progress, idx: PackIndex, today: string) {
  const mode = modeOf(p, today),
    band = idx.band;
  const core = idx.units.filter((u) => isCore(u) && !isSkill(u));
  const fresh = core.filter((u) => peek(p, u.id).st === 'new');
  const keyNew = rotate(fresh.filter(isKey), idx.pack.topics),
    supNew = rotate(
      fresh.filter((u) => !isKey(u)),
      idx.pack.topics,
    );
  const left = p.examDate ? daysBetween(today, p.examDate) : null;
  const doneToday = core.filter((u) => peek(p, u.id).first === today).length;
  const wordsLeft = fresh.filter(isWord).length;
  let queue = keyNew.concat(supNew),
    perDay = band.cap,
    learnDays: number | null = null,
    fits = true,
    keyFits = true;
  if (mode === 'normal' && left != null) {
    learnDays = Math.max(1, left - 2);
    perDay = Math.min(band.cap, Math.ceil((fresh.length + doneToday) / learnDays));
    fits = fresh.length + doneToday <= band.cap * learnDays;
    keyFits = keyNew.length <= band.cap * learnDays;
  } else if (mode === 'short' && left != null) {
    learnDays = Math.max(1, left);
    queue = keyNew;
    perDay = Math.min(
      Math.round(band.cap * 1.5),
      Math.ceil((keyNew.length + doneToday) / learnDays),
    );
    fits = supNew.length === 0;
    keyFits = keyNew.length <= Math.round(band.cap * 1.5) * learnDays;
  } else if (mode === 'final') {
    perDay = 0;
    fits = fresh.length === 0;
    keyFits = keyNew.length === 0;
  }
  if (wordsLeft && mode !== 'final') {
    // The window starts on the day the first word was introduced.
    const firsts = idx.units
      .filter((u) => isWord(u) && peek(p, u.id).first)
      .map((u) => peek(p, u.id).first as string)
      .sort();
    const elapsed = firsts.length ? daysBetween(firsts[0], today) : 0;
    const days = Math.max(1, Math.min(WORD_DAYS, learnDays ?? WORD_DAYS) - elapsed);
    perDay = Math.min(
      Math.round(band.cap * 1.5),
      Math.max(perDay, Math.ceil((wordsLeft + doneToday) / days)),
    );
  }
  // Reviews: units one good day away from solid first, then other unsure ones, solid ones last.
  const rank = (u: Unit) => {
    const s = peek(p, u.id);
    return s.st === 'solid' ? 3 : s.ok.length ? 0 : s.st === 'shaky' ? 1 : 2;
  };
  const due = idx.units
    .filter((u) => {
      const s = peek(p, u.id);
      return !isSkill(u) && s.st !== 'new' && s.due && s.due <= today && (isCore(u) || p.bonus);
    })
    .sort(
      (a, b) =>
        rank(a) - rank(b) ||
        (isKey(b) ? 1 : 0) - (isKey(a) ? 1 : 0) ||
        ((peek(p, a.id).due as string) < (peek(p, b.id).due as string) ? -1 : 1),
    );
  const skills = idx.units.filter((u) => isCore(u) && isSkill(u));
  return {
    mode,
    left,
    perDay,
    newToday: Math.max(0, perDay - doneToday),
    queue,
    due,
    skills,
    fits,
    keyFits,
    keyNew: keyNew.length,
    supNew: supNew.length,
    doneToday,
    learnDays,
  };
}

/** Each new unit costs two questions; the rest of the session budget goes to reviews. */
export const reviewCap = (band: Band, fresh: number) =>
  Math.max(band.review, band.session - 2 * fresh);

export interface Step {
  kind: 'q' | 'short';
  id: string;
  phase: 'warm' | 'new' | 'mix' | 'bonus' | 'skill' | 'rock';
  level?: number;
}

/** Builds the ordered steps of one session. extra = an additional round on the same day. */
export function buildSession(p: Progress, idx: PackIndex, today: string, rnd: Rnd, extra = false) {
  const pl = plan(p, idx, today),
    band = idx.band;
  const pool =
    extra && pl.queue.length === 0
      ? idx.units.filter((u) => isCore(u) && !isSkill(u) && peek(p, u.id).st === 'new')
      : pl.queue;
  // Within one round the new cards stay grouped by topic, so related cards come together.
  const fresh = byTopic(
    pool.slice(0, extra ? Math.min(band.cap, pool.length) : pl.newToday),
    idx.pack.topics,
  );
  const due = pl.due.slice(0, reviewCap(band, fresh.length)),
    warm = due.slice(0, 3),
    rest = due.slice(3);
  const steps: Step[] = [];
  warm.forEach((u) => steps.push({ kind: 'q', id: u.id, phase: 'warm' }));
  fresh.forEach((u) => {
    steps.push({ kind: 'short', id: u.id, phase: 'new' });
    steps.push({ kind: 'q', id: u.id, phase: 'new', level: 1 });
  });
  shuffle(fresh.concat(rest), rnd).forEach((u) =>
    steps.push({ kind: 'q', id: u.id, phase: 'mix' }),
  );
  // Maths is practised a little every day rather than spaced out.
  pl.skills.forEach((u) => {
    if (peek(p, u.id).st === 'new') steps.push({ kind: 'short', id: u.id, phase: 'skill' });
    for (let i = 0; i < band.skillTasks; i++) steps.push({ kind: 'q', id: u.id, phase: 'skill' });
  });
  if (p.bonus) {
    const total = steps.filter((s) => s.kind === 'q').length,
      share = idx.pack.pack.settings.bonusMaxShare || 0.2;
    const k = Math.min(2, Math.floor((share * total) / (1 - share)));
    const topics = uniq(fresh.concat(due).map((u) => u.topic));
    const cand = idx.units.filter((u) => u.scope === 'bonus' && peek(p, u.id).st === 'new');
    cand.sort((a, b) => (topics.includes(b.topic) ? 1 : 0) - (topics.includes(a.topic) ? 1 : 0));
    cand.slice(0, k).forEach((u) => {
      steps.push({ kind: 'short', id: u.id, phase: 'bonus' });
      steps.push({ kind: 'q', id: u.id, phase: 'bonus', level: 1 });
    });
  }
  return { steps, fresh: fresh.length, review: due.length, plan: pl };
}
