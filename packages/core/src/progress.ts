/** Progress of one child in one pack: unit states, the answer log, readiness and forecast. */
import type { PackIndex } from './engine.ts';
import { maxLevel } from './engine.ts';
import type { Pack, Unit } from './types.ts';
import { addDays, daysBetween } from './util.ts';

export type UnitStage = 'new' | 'seen' | 'shaky' | 'solid';
export interface UnitState {
  st: UnitStage;
  /** next question level */
  lvl: number;
  /** days with a good answer at the required level, without help, since the last mistake */
  ok: string[];
  due: string | null;
  first: string | null;
  fail: string | null;
  /** current review interval in days */
  int: number;
}
export interface LogEntry {
  /** time of the answer (ISO) */
  t: string;
  day: string;
  unit: string;
  format: string;
  level: number;
  ok: boolean;
  help: boolean;
  /** milliseconds to answer */
  ms?: number;
  /** what was typed or chosen, kept only when wrong */
  input?: string;
}
export interface Progress {
  v: 2;
  packId: string;
  examDate: string | null;
  planStart: string | null;
  bonus: boolean;
  units: Record<string, UnitState>;
  days: Record<string, { n: number; ok: number }>;
  log: LogEntry[];
}

export const newProgress = (pack: Pack): Progress => ({
  v: 2,
  packId: pack.pack.id,
  examDate: pack.pack.examDate || null,
  planStart: null,
  bonus: !!pack.pack.settings.bonusDefault,
  units: {},
  days: {},
  log: [],
});

/** Upgrades progress saved by schema 0.2 (no answer log). */
export function upgradeProgress(p: Progress | (Omit<Progress, 'v' | 'log'> & { v: 1 })): Progress {
  if (p.v === 2) return p;
  return { ...p, v: 2, log: [] };
}

export const state = (p: Progress, id: string): UnitState =>
  p.units[id] ||
  (p.units[id] = { st: 'new', lvl: 1, ok: [], due: null, first: null, fail: null, int: 0 });
export const peek = (p: Progress, id: string): UnitState =>
  p.units[id] || { st: 'new', lvl: 1, ok: [], due: null, first: null, fail: null, int: 0 };

export type Mode = 'open' | 'normal' | 'short' | 'final';
export function mode(p: Progress, today: string): Mode {
  if (!p.examDate) return 'open';
  const left = daysBetween(today, p.examDate);
  if (left < 0) return 'open';
  const span = daysBetween(p.planStart || today, p.examDate);
  if (span <= 3) return 'short';
  return left <= 2 ? 'final' : 'normal';
}
export const required = (u: Unit, idx: PackIndex, m: Mode): number =>
  Math.min(maxLevel(u, idx), m === 'short' ? 2 : 3);

export interface AnswerResult {
  ok: boolean;
  level: number;
  /** a hint was used */
  help?: boolean;
  format?: string;
  ms?: number;
  input?: string;
}

/** Records one answer: updates the unit's state and appends it to the answer log. */
export function record(
  p: Progress,
  u: Unit,
  res: AnswerResult,
  today: string,
  idx: PackIndex,
  now?: string,
): UnitState {
  const s = state(p, u.id),
    max = maxLevel(u, idx),
    m = mode(p, today),
    req = required(u, idx, m);
  if (s.st === 'new') {
    s.st = 'seen';
    s.first = today;
  }
  const day = p.days[today] || (p.days[today] = { n: 0, ok: 0 });
  day.n++;
  p.log.push({
    t: now || today + 'T12:00:00',
    day: today,
    unit: u.id,
    format: res.format || '',
    level: res.level,
    ok: res.ok,
    help: !!res.help,
    ...(res.ms != null ? { ms: res.ms } : {}),
    ...(!res.ok && res.input != null ? { input: String(res.input).slice(0, 80) } : {}),
  });
  if (res.ok) {
    day.ok++;
    if (s.st === 'seen') s.st = 'shaky';
    if (res.level >= s.lvl) s.lvl = Math.min(max, res.level + 1);
    if (!res.help && res.level >= req && s.fail !== today && !s.ok.includes(today))
      s.ok.push(today);
    if (s.ok.length >= 2) {
      s.st = 'solid';
      s.int = s.int ? Math.min(7, s.int * 2 + 1) : 3;
      const left = p.examDate ? daysBetween(today, p.examDate) : null;
      s.due = addDays(
        today,
        left != null && left > 0 ? Math.max(1, Math.min(s.int, Math.floor(left / 2))) : s.int,
      );
    } else s.due = addDays(today, 1);
  } else {
    s.fail = today;
    s.ok = [];
    s.int = 0;
    if (s.st === 'solid') s.st = 'shaky';
    s.lvl = Math.max(1, res.level - 1);
    s.due = today;
  }
  return s;
}

export function counts(p: Progress, units: Unit[]) {
  const c = { new: 0, seen: 0, shaky: 0, solid: 0, total: units.length };
  units.forEach((u) => c[peek(p, u.id).st]++);
  return c;
}

const isCoreKey = (u: Unit) => u.scope === 'core' && u.importance === 'key';

export function readiness(p: Progress, idx: PackIndex) {
  const key = idx.units.filter(isCoreKey),
    c = counts(p, key);
  const weak = key.filter((u) => ['shaky', 'seen'].includes(peek(p, u.id).st));
  return {
    solid: c.solid,
    total: c.total,
    pct: c.total ? Math.round((100 * c.solid) / c.total) : 0,
    counts: c,
    weak,
  };
}

/** Readiness per topic, for the parent area. */
export function readinessByTopic(p: Progress, idx: PackIndex) {
  return idx.pack.topics.map((t) => {
    const units = idx.units.filter((u) => u.topic === t.id && u.scope === 'core');
    const c = counts(p, units);
    return {
      topic: t.id,
      name: t.name,
      ...c,
      pct: c.total ? Math.round((100 * c.solid) / c.total) : 0,
    };
  });
}

/**
 * How many practice days (counting today) until every key unit is solid, assuming one session a day
 * and no new mistakes. A unit needs good answers on two different days.
 */
export function forecast(p: Progress, idx: PackIndex, today: string) {
  const key = idx.units.filter(isCoreKey);
  let fresh = 0,
    other = 0;
  key.forEach((u) => {
    const s = peek(p, u.id);
    if (s.st === 'new') fresh++;
    else if (s.st !== 'solid') {
      const need = s.ok.length === 0 ? 2 : s.ok.includes(today) ? 2 : 1;
      other = Math.max(other, need);
    }
  });
  const introDays = Math.ceil(fresh / idx.band.cap);
  const daysNeeded = Math.max(other, fresh ? introDays + 1 : 0);
  const readyBy = daysNeeded ? addDays(today, daysNeeded - 1) : today;
  const left = p.examDate ? daysBetween(today, p.examDate) : null;
  return { daysNeeded, readyBy, left, onTrack: left == null ? null : daysNeeded <= left };
}

/** Mistakes that happen most often, with the typical wrong answer. */
export function troubleSpots(p: Progress, limit = 5) {
  const by: Record<string, { unit: string; wrong: number; inputs: Record<string, number> }> = {};
  p.log
    .filter((e) => !e.ok)
    .forEach((e) => {
      const b = by[e.unit] || (by[e.unit] = { unit: e.unit, wrong: 0, inputs: {} });
      b.wrong++;
      if (e.input) b.inputs[e.input] = (b.inputs[e.input] || 0) + 1;
    });
  return Object.values(by)
    .sort((a, b) => b.wrong - a.wrong || a.unit.localeCompare(b.unit))
    .slice(0, limit)
    .map((b) => {
      const top = Object.entries(b.inputs).sort((x, y) => y[1] - x[1])[0];
      return { unit: b.unit, wrong: b.wrong, typical: top ? top[0] : null };
    });
}

/** Practice per day for the activity calendar: number of answers. */
export function activity(p: Progress, today: string, days = 14) {
  return Array.from({ length: days }, (_, i) => {
    const d = addDays(today, i - days + 1);
    return { day: d, answers: p.days[d]?.n ?? 0 };
  });
}
