/**
 * "Meine Karte" as a board-game path: one step per school card known for sure, topic stops
 * along the way, and rocks where the child stumbled in the last seven days.
 */
import type { PackIndex } from './engine.ts';
import type { Step } from './planner.ts';
import { peek, type Progress } from './progress.ts';
import { addDays, shuffle, type Rnd } from './util.ts';

export const ROCK_DAYS = 7;

export interface PathStop {
  topic: string;
  name: string;
  /** first step of this topic on the path (0-based) */
  start: number;
  /** school cards in this topic */
  size: number;
  /** cards known for sure */
  solid: number;
  /** 0 no rock, 1 small, 2 medium, 3 big */
  rock: 0 | 1 | 2 | 3;
  /** the cards behind the rock */
  rockCards: string[];
}

export interface PathState {
  total: number;
  done: number;
  stops: PathStop[];
}

/**
 * A card makes a rock when it was answered wrong in the last seven days and has not been
 * answered right since. Size grows with those recent mistakes: 1–2 small, 3–5 medium, 6+ big.
 */
export function rockCards(p: Progress | undefined, idx: PackIndex, today: string, topic: string) {
  if (!p) return { cards: [] as string[], mistakes: 0 };
  const since = addDays(today, -(ROCK_DAYS - 1));
  const ids = new Set(idx.units.filter((u) => u.topic === topic).map((u) => u.id));
  const last: Record<string, boolean> = {};
  const wrong: Record<string, number> = {};
  for (const e of p.log) {
    if (!ids.has(e.unit)) continue;
    last[e.unit] = e.ok;
    if (!e.ok && e.day >= since && e.day <= today) wrong[e.unit] = (wrong[e.unit] || 0) + 1;
  }
  const cards = Object.keys(wrong).filter((id) => last[id] === false);
  return { cards, mistakes: cards.reduce((n, id) => n + wrong[id], 0) };
}

const rockSize = (mistakes: number): 0 | 1 | 2 | 3 =>
  mistakes === 0 ? 0 : mistakes <= 2 ? 1 : mistakes <= 5 ? 2 : 3;

export function pathState(p: Progress | undefined, idx: PackIndex, today: string): PathState {
  const stops: PathStop[] = [];
  let start = 0;
  for (const t of idx.pack.topics) {
    const core = idx.units.filter((u) => u.topic === t.id && u.scope === 'core');
    if (!core.length) continue;
    const solid = p ? core.filter((u) => peek(p, u.id).st === 'solid').length : 0;
    const r = rockCards(p, idx, today, t.id);
    stops.push({
      topic: t.id,
      name: t.name,
      start,
      size: core.length,
      solid,
      rock: rockSize(r.mistakes),
      rockCards: r.cards,
    });
    start += core.length;
  }
  return { total: start, done: stops.reduce((n, s) => n + s.solid, 0), stops };
}

/**
 * "Steine wegräumen": 3–5 questions from the cards behind one rock. With fewer than three
 * such cards, other cards of the same topic fill the round: unsure ones first, then known
 * ones (never cards the child has not met yet).
 */
export function rockRound(
  p: Progress,
  idx: PackIndex,
  today: string,
  topic: string,
  rnd: Rnd,
): Step[] {
  const { cards } = rockCards(p, idx, today, topic);
  const picked = shuffle(cards, rnd).slice(0, 5);
  for (const wanted of [['seen', 'shaky'], ['solid']]) {
    if (picked.length >= 3) break;
    const more = shuffle(
      idx.units
        .filter((u) => u.topic === topic && !picked.includes(u.id))
        .filter((u) => wanted.includes(peek(p, u.id).st))
        .map((u) => u.id),
      rnd,
    );
    picked.push(...more.slice(0, 3 - picked.length));
  }
  return picked.map((id) => ({ kind: 'q', id, phase: 'rock' }));
}
