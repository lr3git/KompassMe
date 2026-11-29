/** Fake data for the prototype: example packs from the repository and simulated progress. */
import {
  addDays,
  buildSession,
  genQuestion,
  index,
  newProgress,
  peek,
  record,
  rng,
  type Pack,
  type PackIndex,
  type Progress,
} from '../../../packages/core/src/index.ts';
import sonnensystem from '../../../tests/golden/sonnensystem.pack.json';
import lernwoerter from '../../../tests/golden/lernwoerter.pack.json';
import mathe from '../../../tests/golden/mathe.pack.json';
import flaechen from '../../../tests/golden/formen-bild.pack.json';

export const TODAY = '2026-12-01';

export interface ShelfPack {
  pack: Pack;
  idx: PackIndex;
  icon: 'planet' | 'pen' | 'plus' | 'map';
  tint: string;
  ink: string;
  testDate: string | null;
  note: string;
}

const mk = (
  p: unknown,
  icon: ShelfPack['icon'],
  tint: string,
  ink: string,
  testDate: string | null,
  note: string,
): ShelfPack => {
  const pack = structuredClone(p) as Pack;
  pack.pack.examDate = testDate;
  return { pack, idx: index(pack), icon, tint, ink, testDate, note };
};

export const SHELF: ShelfPack[] = [
  mk(sonnensystem, 'planet', '#DDEBF7', '#2A5C8F', '2026-12-05', 'Sachunterricht'),
  mk(lernwoerter, 'pen', '#FBE7D6', '#B4561C', '2026-12-04', 'Diktat am Freitag'),
  mk(mathe, 'plus', '#ECE6F7', '#5B3FA0', null, 'Jeden Tag ein bisschen'),
  mk(flaechen, 'map', '#E3F2E8', '#2E7D4F', null, 'Geometrie'),
];

export interface Child {
  id: string;
  name: string;
  color: string;
  flame: number;
  progress: Record<string, Progress>;
}

/** Simulates a few days of practice so the parent area has something to show. */
function simulate(sp: ShelfPack, days: number, rightShare: number, seed: number): Progress {
  const p = newProgress(sp.pack),
    rnd = rng(seed);
  p.examDate = sp.testDate;
  let day = addDays(TODAY, -days);
  p.planStart = day;
  const wrongInputs: Record<string, string> = {
    Fahrrad: 'Fahrad',
    Straße: 'Strasse',
    schnell: 'schnel',
  };
  for (let d = 0; d < days; d++) {
    for (const s of buildSession(p, sp.idx, day, rnd).steps) {
      if (s.kind !== 'q') continue;
      const u = sp.idx.byId[s.id];
      const q = genQuestion(u, s.level ?? peek(p, u.id).lvl, sp.idx, rnd);
      const ok = rnd() < rightShare;
      const input = ok
        ? undefined
        : u.type === 'word'
          ? (wrongInputs[u.data.word] ?? u.data.word.toLowerCase())
          : 'falsch';
      record(p, u, { ok, level: q.level, format: q.format, input }, day, sp.idx, day + 'T16:00:00');
    }
    day = addDays(day, d % 4 === 2 ? 2 : 1);
  }
  return p;
}

export const CHILDREN: Child[] = [
  {
    id: 'mia',
    name: 'Mia',
    color: '#F2C46D',
    flame: 5,
    progress: Object.fromEntries(
      SHELF.map((s, i) => [s.pack.pack.id, simulate(s, [6, 3, 5, 0][i], 0.85, 10 + i)]),
    ),
  },
  {
    id: 'jonas',
    name: 'Jonas',
    color: '#9CC9A9',
    flame: 2,
    progress: Object.fromEntries(
      SHELF.map((s, i) => [s.pack.pack.id, simulate(s, [2, 2, 0, 0][i], 0.7, 20 + i)]),
    ),
  },
];

/** A broken Quelle for the add-pack flow: what an AI chat might return with two mistakes. */
export const SAMPLE_BROKEN = `Hier ist dein Lernpaket:

\`\`\`json
{
  "id": "wald-test",
  "title": "Der Wald",
  "learner": { "band": "8-9" },
  "topics": [
    { "id": "w", "name": "Wald", "units": [
      { "q": "Wie nennt man die unterste Schicht im Wald?", "answer": "Bodenschicht", "statement": "Die unterste Schicht im Wald ist die Bodenschicht.", "origin": "parent" },
      { "gap": "Der Specht klopft mit dem Schnabel an die Rinde.", "answer": "Schnabel", "origin": "parent" },
      { "q": "Welcher Baum verliert im Herbst seine Blätter?", "answer": "Buche", "wrong": ["Fichte", "Tanne", "Kiefer"], "statement": "Die Buche ist ein Laubbaum.", "origin": "parent" },
    ]}
  ]
}
\`\`\`
Viel Erfolg beim Lernen!`;

export const SAMPLE_GOOD = SAMPLE_BROKEN.replace(
  '"answer": "Bodenschicht", "statement"',
  '"answer": "Bodenschicht", "wrong": ["Krautschicht", "Strauchschicht", "Baumschicht"], "statement"',
).replace(
  '"Der Specht klopft mit dem Schnabel an die Rinde."',
  '"Der Specht klopft mit dem ___ an die Rinde."',
);
