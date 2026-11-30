/** Small rules for the child's screens: Lernfeuer, today's pack, shares. Pure, so they are tested. */
import {
  addDays,
  daysBetween,
  peek,
  type PackIndex,
  type Progress,
} from '../../../packages/core/src/index.ts';
import { progressKey, type ShelfEntry, type Snapshot } from './db.ts';

/** Days this child practised, over all packs. */
export function practisedDays(s: Snapshot, childId: string): Set<string> {
  const out = new Set<string>();
  for (const [key, p] of Object.entries(s.progress))
    if (key.startsWith(childId + '|'))
      for (const [d, v] of Object.entries(p.days)) if (v.n > 0) out.add(d);
  return out;
}

/**
 * Lernfeuer: practice days in a row. One rest day per week does not put the fire out;
 * two missed days in a row, or two within a week, do. Today not practised yet does not count
 * as missed.
 */
export function flame(days: Set<string>, today: string): number {
  let n = 0,
    lastRest: string | null = null,
    d = days.has(today) ? today : addDays(today, -1);
  for (let guard = 0; guard < 4000; guard++) {
    if (days.has(d)) n++;
    else {
      if (lastRest && daysBetween(d, lastRest) < 7) break;
      if (!days.has(addDays(d, -1))) break;
      lastRest = d;
    }
    d = addDays(d, -1);
  }
  return n;
}

/** The packs a child learns: the soonest test first, then packs without a date, newest first. */
export function shelfFor(s: Snapshot, childId: string, today: string): ShelfEntry[] {
  const mine = s.packs.filter((p) => p.kids.includes(childId));
  const date = (e: ShelfEntry) => {
    const d = s.progress[progressKey(childId, e.id)]?.examDate;
    return d && daysBetween(today, d) >= 0 ? d : null;
  };
  return mine.sort((a, b) => {
    const da = date(a),
      db = date(b);
    if (da && db) return da.localeCompare(db);
    if (da) return -1;
    if (db) return 1;
    return b.added.localeCompare(a.added);
  });
}

/** Share of the school cards a child knows for sure. */
export function solidShare(p: Progress | undefined, idx: PackIndex): number {
  const core = idx.units.filter((u) => u.scope === 'core');
  if (!p || !core.length) return 0;
  return core.filter((u) => peek(p, u.id).st === 'solid').length / core.length;
}

/** Stars for effort, never for correctness: finishing a round always gives three. */
export function stars(answered: number, planned: number): number {
  if (answered >= planned) return 3;
  if (answered * 2 >= planned) return 2;
  return 1;
}

/** Two-digit sums with a carry, changing on every visit (e.g. 27 + 48). */
export function makeSum(rnd: () => number = Math.random): { a: number; b: number } {
  for (;;) {
    const a = 12 + Math.floor(rnd() * 70),
      b = 12 + Math.floor(rnd() * 70);
    if ((a % 10) + (b % 10) >= 10 && a + b < 150) return { a, b };
  }
}
