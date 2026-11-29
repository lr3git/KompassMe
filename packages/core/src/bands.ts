import type { Band, BandId } from './types.ts';

/** Age bands: how much a session asks of a child. */
export const BANDS: Record<BandId, Band> = {
  '6-7': { cap: 4, review: 6, session: 16, maxLevel: 2, skillTasks: 4 },
  '8-9': { cap: 6, review: 10, session: 28, maxLevel: 3, skillTasks: 5 },
  '10-11': { cap: 8, review: 14, session: 36, maxLevel: 3, skillTasks: 6 },
  '12-14': { cap: 12, review: 20, session: 50, maxLevel: 3, skillTasks: 8 },
  '15+': { cap: 20, review: 30, session: 70, maxLevel: 3, skillTasks: 10 },
};

/** Age bands of schema 0.2, mapped to 1.0. */
export const LEGACY_BANDS: Record<string, BandId> = {
  '6-8': '6-7',
  '9-11': '10-11',
  '12-15': '12-14',
  '16+': '15+',
};

export const bandFor = (id: string): Band => BANDS[id as BandId] ?? BANDS['10-11'];

/** Picks the band for an age in years. */
export function bandForAge(age: number): BandId {
  if (age <= 7) return '6-7';
  if (age <= 9) return '8-9';
  if (age <= 11) return '10-11';
  if (age <= 14) return '12-14';
  return '15+';
}
