// Draws the KompassMe picture catalog: one SVG per picture and index.json.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, '..', 'svg');
mkdirSync(out, { recursive: true });

const INK = '#22313F';
const svg = (w, h, label, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="${label}">${body}</svg>\n`;
const pics = [];
const add = (id, label, category, tags, body, w = 100, h = 100) => {
  writeFileSync(join(out, id + '.svg'), svg(w, h, label, body));
  pics.push({
    id,
    label,
    category,
    tags,
    file: `svg/${id}.svg`,
    origin: 'own',
    licence: 'CC-BY-4.0',
  });
};

// ---- flags (3:2, outlined so white stripes stay visible)
const frame = `<rect x="1" y="1" width="118" height="78" fill="none" stroke="${INK}" stroke-opacity="0.35" stroke-width="2"/>`;
const stripes = (colors) => {
  const h = 78 / colors.length;
  return (
    colors
      .map(
        (c, i) =>
          `<rect x="1" y="${(1 + i * h).toFixed(2)}" width="118" height="${h.toFixed(2)}" fill="${c}"/>`,
      )
      .join('') + frame
  );
};
const RED = '#C8102E',
  WHITE = '#FFFFFF',
  GOLD = '#F6C02D',
  BLUE = '#1E4FA0',
  GREEN = '#1F8A4C';
add(
  'flagge-oesterreich',
  'Flagge von Österreich',
  'Flaggen',
  ['Österreich', 'Flagge', 'rot-weiß-rot'],
  stripes([RED, WHITE, RED]),
  120,
  80,
);
const states = [
  ['wien', 'Wien', [RED, WHITE]],
  ['niederoesterreich', 'Niederösterreich', [BLUE, GOLD]],
  ['oberoesterreich', 'Oberösterreich', [WHITE, RED]],
  ['salzburg', 'Salzburg', [RED, WHITE]],
  ['tirol', 'Tirol', [WHITE, RED]],
  ['vorarlberg', 'Vorarlberg', [RED, WHITE]],
  ['kaernten', 'Kärnten', [GOLD, RED, WHITE]],
  ['steiermark', 'Steiermark', [WHITE, GREEN]],
  ['burgenland', 'Burgenland', [RED, GOLD]],
];
for (const [id, name, cols] of states)
  add(
    `flagge-${id}`,
    `Landesflagge ${name}`,
    'Flaggen',
    [name, 'Bundesland', 'Flagge', 'Landesfarben'],
    stripes(cols),
    120,
    80,
  );

// ---- map of Austria
const at = JSON.parse(readFileSync(join(here, 'austria-outline.json'), 'utf8'));
add(
  'karte-oesterreich',
  'Umriss von Österreich',
  'Österreich',
  ['Österreich', 'Karte', 'Umriss'],
  `<path d="${at.d}" fill="#E4F0F2" stroke="#1F6F7F" stroke-width="2" stroke-linejoin="round"/>`,
  at.W,
  at.H,
);

// ---- compass and directions
const compass = (highlight) => {
  const dirs = [
    ['N', 50, 13],
    ['O', 89, 54],
    ['S', 50, 95],
    ['W', 11, 54],
  ];
  return (
    `<circle cx="50" cy="50" r="30" fill="#E4F0F2" stroke="#1F6F7F" stroke-width="2"/>` +
    `<path d="M50 24L56 50L50 76L44 50Z" fill="#FFFFFF" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>` +
    `<path d="M50 24L56 50L44 50Z" fill="#C2571A"/>` +
    `<circle cx="50" cy="50" r="3" fill="${INK}"/>` +
    dirs
      .map(
        ([t, x, y]) =>
          `<text x="${x}" y="${y}" text-anchor="middle" font-family="sans-serif" font-size="11" font-weight="700" fill="${t === highlight ? '#C2571A' : INK}">${t}</text>`,
      )
      .join('')
  );
};
add(
  'kompass',
  'Kompass mit den vier Himmelsrichtungen',
  'Himmelsrichtungen',
  ['Kompass', 'Norden', 'Osten', 'Süden', 'Westen'],
  compass(''),
);
const arrow = (rot) =>
  `<circle cx="50" cy="50" r="40" fill="#E4F0F2" stroke="#1F6F7F" stroke-width="2"/><g transform="rotate(${rot} 50 50)"><path d="M50 18L64 46H55V80H45V46H36Z" fill="#1F6F7F" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/></g>`;
for (const [id, name, rot] of [
  ['norden', 'Norden', 0],
  ['osten', 'Osten', 90],
  ['sueden', 'Süden', 180],
  ['westen', 'Westen', 270],
])
  add(
    `richtung-${id}`,
    `Pfeil nach ${name}`,
    'Himmelsrichtungen',
    [name, 'Himmelsrichtung', 'Pfeil'],
    arrow(rot),
  );

// ---- sun, planets, moon phases
const rays = Array.from({ length: 12 }, (_, i) => {
  const a = (i * Math.PI) / 6,
    x1 = 50 + Math.cos(a) * 32,
    y1 = 50 + Math.sin(a) * 32,
    x2 = 50 + Math.cos(a) * 44,
    y2 = 50 + Math.sin(a) * 44;
  return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#E39B00" stroke-width="4" stroke-linecap="round"/>`;
}).join('');
add(
  'sonne',
  'Sonne',
  'Weltall',
  ['Sonne', 'Stern'],
  rays + `<circle cx="50" cy="50" r="26" fill="#F2B705" stroke="#E39B00" stroke-width="2"/>`,
);
const planet = (r, fill, extra = '') =>
  `<circle cx="50" cy="50" r="${r}" fill="${fill}" stroke="${INK}" stroke-opacity="0.4" stroke-width="2"/>${extra}`;
const planets = [
  [
    'merkur',
    'Merkur',
    planet(
      16,
      '#9AA0A6',
      '<circle cx="44" cy="45" r="3" fill="#7D8389"/><circle cx="55" cy="56" r="2" fill="#7D8389"/>',
    ),
  ],
  ['venus', 'Venus', planet(24, '#E8C27A')],
  [
    'erde',
    'Erde',
    planet(
      25,
      '#3A7BD5',
      '<path d="M36 40c6-6 14-2 16 3s-4 8-1 12-6 9-12 4-8-14-3-19zM58 58c5-3 10 1 9 6s-7 5-9 1z" fill="#3E9B57"/>',
    ),
  ],
  ['mars', 'Mars', planet(20, '#C1440E', '<circle cx="45" cy="46" r="4" fill="#A3380B"/>')],
  [
    'jupiter',
    'Jupiter',
    planet(
      40,
      '#D9A066',
      '<path d="M12 40h76M10 52h80M14 64h72" stroke="#B5835A" stroke-width="5"/><ellipse cx="62" cy="62" rx="7" ry="4" fill="#C0512F"/>',
    ),
  ],
  [
    'saturn',
    'Saturn',
    `<ellipse cx="50" cy="52" rx="46" ry="12" fill="none" stroke="#C9A94F" stroke-width="5"/>` +
      planet(26, '#E3C77C') +
      `<path d="M8 52a42 11 0 0 0 84 0" fill="none" stroke="#C9A94F" stroke-width="5"/>`,
  ],
  ['uranus', 'Uranus', planet(30, '#7FD1DB')],
  ['neptun', 'Neptun', planet(30, '#3F5FD1')],
];
for (const [id, name, body] of planets)
  add(`planet-${id}`, `Planet ${name}`, 'Weltall', [name, 'Planet', 'Sonnensystem'], body);
const night = '<rect width="100" height="100" rx="14" fill="#1B2B3A"/>';
const MOON = '#F3E7A6';
add(
  'mond-vollmond',
  'Vollmond',
  'Weltall',
  ['Mond', 'Mondphase', 'Vollmond'],
  night + `<circle cx="50" cy="50" r="34" fill="${MOON}"/>`,
);
add(
  'mond-neumond',
  'Neumond',
  'Weltall',
  ['Mond', 'Mondphase', 'Neumond'],
  night +
    `<circle cx="50" cy="50" r="34" fill="none" stroke="#5B6B7A" stroke-width="2" stroke-dasharray="4 5"/>`,
);
add(
  'mond-halbmond-zunehmend',
  'Zunehmender Halbmond',
  'Weltall',
  ['Mond', 'Mondphase', 'zunehmend', 'Halbmond'],
  night +
    `<path d="M50 16a34 34 0 0 1 0 68Z" fill="${MOON}"/><circle cx="50" cy="50" r="34" fill="none" stroke="#5B6B7A" stroke-width="2" stroke-dasharray="4 5"/>`,
);
add(
  'mond-halbmond-abnehmend',
  'Abnehmender Halbmond',
  'Weltall',
  ['Mond', 'Mondphase', 'abnehmend', 'Halbmond'],
  night +
    `<path d="M50 16a34 34 0 0 0 0 68Z" fill="${MOON}"/><circle cx="50" cy="50" r="34" fill="none" stroke="#5B6B7A" stroke-width="2" stroke-dasharray="4 5"/>`,
);

// ---- a few animals
add(
  'tier-fisch',
  'Fisch',
  'Tiere',
  ['Fisch', 'Tier', 'Wasser'],
  `<path d="M18 50c14-20 44-22 58 0-14 22-44 20-58 0z" fill="#7FB8D9" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/><path d="M76 50l16-12v24z" fill="#7FB8D9" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/><circle cx="34" cy="46" r="3" fill="${INK}"/>`,
);
add(
  'tier-vogel',
  'Vogel',
  'Tiere',
  ['Vogel', 'Tier', 'Federn'],
  `<ellipse cx="48" cy="56" rx="26" ry="18" fill="#E8A25B" stroke="${INK}" stroke-width="2"/><circle cx="70" cy="40" r="12" fill="#E8A25B" stroke="${INK}" stroke-width="2"/><path d="M81 39l10 3-10 4z" fill="#F2C46D" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/><circle cx="73" cy="37" r="2.5" fill="${INK}"/><path d="M30 52c6 8 18 10 26 4" fill="none" stroke="${INK}" stroke-width="2"/><path d="M40 74v10M52 74v10" stroke="${INK}" stroke-width="2"/>`,
);
add(
  'tier-schmetterling',
  'Schmetterling',
  'Tiere',
  ['Schmetterling', 'Insekt', 'Tier'],
  `<path d="M50 50C34 24 14 26 16 42s20 12 34 8zM50 50C66 24 86 26 84 42S64 54 50 50zM50 52C36 60 24 74 34 80s16-12 16-28zM50 52c14 8 26 22 16 28S50 68 50 52z" fill="#B98AD9" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/><path d="M50 36v34" stroke="${INK}" stroke-width="4" stroke-linecap="round"/><path d="M50 36l-6-10M50 36l6-10" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>`,
);

writeFileSync(
  join(here, '..', 'index.json'),
  JSON.stringify(
    {
      version: 1,
      style: 'Simple shapes, 2 px outlines, KompassMe colours. Drawn from facts, never traced.',
      pictures: pics,
    },
    null,
    2,
  ) + '\n',
);
// The pictures as one TypeScript module, for apps that bundle them.
const entries = pics
  .map(
    (p) =>
      `  ${JSON.stringify(p.id)}: ${JSON.stringify(readFileSync(join(out, p.id + '.svg'), 'utf8').trim())},`,
  )
  .join('\n');
writeFileSync(
  join(here, '..', 'svgs.generated.ts'),
  `// Generated by tools/draw.mjs – do not edit.\nconst SVGS: Record<string, string> = {\n${entries}\n};\nexport default SVGS;\n`,
);
console.log(`${pics.length} pictures written`);
