/**
 * Avatars: 16 animal faces drawn by us in code (no photos, no emojis, no third-party art)
 * and 6 background colours. Every face sits on a 100×100 canvas over the coloured circle.
 */
const INK = '#22313F';
const eyes = (y = 50, dx = 13, r = 4.5) =>
  `<circle cx="${50 - dx}" cy="${y}" r="${r}" fill="${INK}"/><circle cx="${50 + dx}" cy="${y}" r="${r}" fill="${INK}"/>` +
  `<circle cx="${50 - dx + 1.5}" cy="${y - 1.5}" r="1.4" fill="#fff"/><circle cx="${50 + dx + 1.5}" cy="${y - 1.5}" r="1.4" fill="#fff"/>`;
const smile = (y = 66, w = 8) =>
  `<path d="M${50 - w} ${y} Q50 ${y + 7} ${50 + w} ${y}" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`;
const cheeks = (y = 62, dx = 22) =>
  `<circle cx="${50 - dx}" cy="${y}" r="5" fill="#F29B8F" opacity=".55"/><circle cx="${50 + dx}" cy="${y}" r="5" fill="#F29B8F" opacity=".55"/>`;
const nose = (y = 58, c = INK) => `<ellipse cx="50" cy="${y}" rx="5" ry="3.6" fill="${c}"/>`;
const head = (c: string, r = 30, cy = 54) =>
  `<circle cx="50" cy="${cy}" r="${r}" fill="${c}" stroke="${INK}" stroke-width="2.5"/>`;

export const AVATARS: { id: string; name: string; svg: string }[] = [
  {
    id: 'fuchs',
    name: 'Fuchs',
    svg:
      `<path d="M24 22 L38 40 L28 48 Z M76 22 L62 40 L72 48 Z" fill="#E07B39" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>` +
      `<path d="M20 44 Q50 18 80 44 Q78 74 50 84 Q22 74 20 44 Z" fill="#E07B39" stroke="${INK}" stroke-width="2.5"/>` +
      `<path d="M30 60 Q50 54 70 60 Q64 80 50 84 Q36 80 30 60 Z" fill="#FFF6EC"/>` +
      eyes(52, 14) +
      nose(66) +
      smile(72, 5),
  },
  {
    id: 'eule',
    name: 'Eule',
    svg:
      `<path d="M26 26 L36 36 M74 26 L64 36" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>` +
      head('#9C7A5B', 32, 56) +
      `<circle cx="37" cy="50" r="12" fill="#FFF6EC" stroke="${INK}" stroke-width="2"/><circle cx="63" cy="50" r="12" fill="#FFF6EC" stroke="${INK}" stroke-width="2"/>` +
      eyes(50, 13, 5) +
      `<path d="M45 60 L50 70 L55 60 Z" fill="#F2B544" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>` +
      `<path d="M36 76 Q50 82 64 76" fill="none" stroke="${INK}" stroke-width="2" opacity=".4"/>`,
  },
  {
    id: 'katze',
    name: 'Katze',
    svg:
      `<path d="M24 26 L40 36 L28 50 Z M76 26 L60 36 L72 50 Z" fill="#B8B8C0" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>` +
      head('#B8B8C0') +
      eyes(52) +
      `<path d="M46 60 L54 60 L50 64 Z" fill="#F29B8F"/>` +
      `<path d="M50 64 Q46 70 42 68 M50 64 Q54 70 58 68" fill="none" stroke="${INK}" stroke-width="2.5" stroke-linecap="round"/>` +
      `<path d="M22 58 L36 60 M22 66 L36 64 M78 58 L64 60 M78 66 L64 64" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/>`,
  },
  {
    id: 'hund',
    name: 'Hund',
    svg:
      head('#D9B48A') +
      `<path d="M22 36 Q12 56 24 70 Q32 60 30 40 Z M78 36 Q88 56 76 70 Q68 60 70 40 Z" fill="#8A5A3C" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>` +
      `<ellipse cx="50" cy="66" rx="14" ry="11" fill="#FFF6EC"/>` +
      eyes(50) +
      nose(62) +
      smile(70, 5),
  },
  {
    id: 'hase',
    name: 'Hase',
    svg:
      `<ellipse cx="38" cy="22" rx="7" ry="20" fill="#EDE6DE" stroke="${INK}" stroke-width="2.5"/><ellipse cx="62" cy="22" rx="7" ry="20" fill="#EDE6DE" stroke="${INK}" stroke-width="2.5"/>` +
      `<ellipse cx="38" cy="24" rx="3" ry="13" fill="#F29B8F" opacity=".7"/><ellipse cx="62" cy="24" rx="3" ry="13" fill="#F29B8F" opacity=".7"/>` +
      head('#EDE6DE', 28, 60) +
      eyes(56, 11) +
      `<path d="M46 64 L54 64 L50 68 Z" fill="#F29B8F"/>` +
      `<path d="M50 68 V72 M50 72 Q46 76 43 74 M50 72 Q54 76 57 74" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>` +
      cheeks(66, 18),
  },
  {
    id: 'baer',
    name: 'Bär',
    svg:
      `<circle cx="28" cy="30" r="10" fill="#9A6B47" stroke="${INK}" stroke-width="2.5"/><circle cx="72" cy="30" r="10" fill="#9A6B47" stroke="${INK}" stroke-width="2.5"/>` +
      head('#9A6B47') +
      `<ellipse cx="50" cy="66" rx="13" ry="10" fill="#D9B48A"/>` +
      eyes(50) +
      nose(62) +
      smile(68, 4),
  },
  {
    id: 'panda',
    name: 'Panda',
    svg:
      `<circle cx="28" cy="30" r="10" fill="${INK}"/><circle cx="72" cy="30" r="10" fill="${INK}"/>` +
      head('#FFFFFF') +
      `<ellipse cx="37" cy="51" rx="8" ry="10" fill="${INK}" transform="rotate(-20 37 51)"/><ellipse cx="63" cy="51" rx="8" ry="10" fill="${INK}" transform="rotate(20 63 51)"/>` +
      `<circle cx="38" cy="50" r="3" fill="#fff"/><circle cx="62" cy="50" r="3" fill="#fff"/>` +
      nose(63) +
      smile(69, 4),
  },
  {
    id: 'igel',
    name: 'Igel',
    svg:
      `<path d="M14 62 L20 40 L26 50 L30 26 L38 42 L46 20 L52 38 L60 20 L64 40 L74 26 L76 46 L86 40 L84 62 Z" fill="#6B4E3A" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>` +
      `<ellipse cx="50" cy="62" rx="28" ry="22" fill="#E8CFA8" stroke="${INK}" stroke-width="2.5"/>` +
      eyes(58, 11, 4) +
      `<circle cx="50" cy="68" r="4" fill="${INK}"/>` +
      cheeks(68, 18),
  },
  {
    id: 'frosch',
    name: 'Frosch',
    svg:
      `<circle cx="34" cy="34" r="12" fill="#6FBF73" stroke="${INK}" stroke-width="2.5"/><circle cx="66" cy="34" r="12" fill="#6FBF73" stroke="${INK}" stroke-width="2.5"/>` +
      `<ellipse cx="50" cy="60" rx="32" ry="24" fill="#6FBF73" stroke="${INK}" stroke-width="2.5"/>` +
      `<circle cx="34" cy="34" r="7" fill="#fff"/><circle cx="66" cy="34" r="7" fill="#fff"/>` +
      eyes(34, 16, 4) +
      `<path d="M32 64 Q50 78 68 64" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>` +
      cheeks(62, 24),
  },
  {
    id: 'maus',
    name: 'Maus',
    svg:
      `<circle cx="26" cy="34" r="15" fill="#A9A9B4" stroke="${INK}" stroke-width="2.5"/><circle cx="74" cy="34" r="15" fill="#A9A9B4" stroke="${INK}" stroke-width="2.5"/>` +
      `<circle cx="26" cy="34" r="8" fill="#F29B8F" opacity=".7"/><circle cx="74" cy="34" r="8" fill="#F29B8F" opacity=".7"/>` +
      head('#A9A9B4', 27, 58) +
      eyes(54, 10) +
      `<circle cx="50" cy="66" r="4" fill="#F29B8F" stroke="${INK}" stroke-width="1.5"/>` +
      `<path d="M30 64 L42 66 M30 70 L42 68 M70 64 L58 66 M70 70 L58 68" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/>`,
  },
  {
    id: 'loewe',
    name: 'Löwe',
    svg:
      `<circle cx="50" cy="54" r="40" fill="#C9772E" stroke="${INK}" stroke-width="2.5"/>` +
      head('#F2C46D', 27) +
      eyes(50, 11) +
      nose(60) +
      `<path d="M50 63 V67 M50 67 Q45 72 41 69 M50 67 Q55 72 59 69" fill="none" stroke="${INK}" stroke-width="2.5" stroke-linecap="round"/>`,
  },
  {
    id: 'pinguin',
    name: 'Pinguin',
    svg:
      `<ellipse cx="50" cy="56" rx="32" ry="32" fill="${INK}"/>` +
      `<path d="M28 60 Q30 36 50 44 Q70 36 72 60 Q70 82 50 86 Q30 82 28 60 Z" fill="#fff"/>` +
      eyes(54, 11) +
      `<path d="M42 62 Q50 58 58 62 Q50 70 42 62 Z" fill="#F2A33A" stroke="${INK}" stroke-width="1.5"/>` +
      cheeks(66, 18),
  },
  {
    id: 'koala',
    name: 'Koala',
    svg:
      `<circle cx="24" cy="40" r="15" fill="#9FA6AE" stroke="${INK}" stroke-width="2.5"/><circle cx="76" cy="40" r="15" fill="#9FA6AE" stroke="${INK}" stroke-width="2.5"/>` +
      `<circle cx="24" cy="40" r="8" fill="#E9E4EE"/><circle cx="76" cy="40" r="8" fill="#E9E4EE"/>` +
      head('#9FA6AE', 28, 56) +
      eyes(50, 12, 4) +
      `<ellipse cx="50" cy="62" rx="7" ry="9" fill="${INK}"/>` +
      smile(74, 5),
  },
  {
    id: 'eichhoernchen',
    name: 'Eichhörnchen',
    svg:
      `<path d="M74 86 Q98 60 82 30 Q72 14 64 30 Q80 46 66 70 Z" fill="#B9622D" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>` +
      `<path d="M30 30 L36 18 L42 32 Z M58 32 L64 18 L70 30 Z" fill="#C9772E" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>` +
      head('#C9772E', 26, 54) +
      `<ellipse cx="50" cy="64" rx="12" ry="9" fill="#FFF6EC"/>` +
      eyes(50, 10, 4) +
      nose(60) +
      cheeks(62, 17),
  },
  {
    id: 'wal',
    name: 'Wal',
    svg:
      `<path d="M50 18 Q46 10 40 12 M50 18 Q54 10 60 12 M50 18 V26" fill="none" stroke="#5B9BD5" stroke-width="3" stroke-linecap="round"/>` +
      `<ellipse cx="50" cy="58" rx="34" ry="28" fill="#5B9BD5" stroke="${INK}" stroke-width="2.5"/>` +
      `<path d="M22 66 Q50 92 78 66 Q66 76 50 76 Q34 76 22 66 Z" fill="#D7E9F7"/>` +
      eyes(52, 13) +
      smile(64, 8) +
      cheeks(60, 22),
  },
  {
    id: 'schildkroete',
    name: 'Schildkröte',
    svg:
      `<path d="M18 62 Q22 28 50 26 Q78 28 82 62 Z" fill="#7BA05B" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>` +
      `<path d="M36 34 L50 44 L64 34 M30 52 L50 44 L70 52 M50 44 V60" fill="none" stroke="${INK}" stroke-width="2" opacity=".5"/>` +
      `<circle cx="50" cy="70" r="16" fill="#B5D49A" stroke="${INK}" stroke-width="2.5"/>` +
      eyes(68, 7, 3.5) +
      smile(75, 5),
  },
];

export const AVATAR_COLORS: { id: string; name: string; hex: string }[] = [
  { id: 'honig', name: 'Honig', hex: '#F2C46D' },
  { id: 'minze', name: 'Minze', hex: '#9CC9A9' },
  { id: 'himmel', name: 'Himmel', hex: '#9EC5E8' },
  { id: 'koralle', name: 'Koralle', hex: '#F4A79D' },
  { id: 'flieder', name: 'Flieder', hex: '#C7B8EA' },
  { id: 'sand', name: 'Sand', hex: '#E8D5B5' },
];

export const avatarSvg = (id: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${(AVATARS.find((a) => a.id === id) || AVATARS[0]).svg}</svg>`;

export const avatarName = (id: string) => (AVATARS.find((a) => a.id === id) || AVATARS[0]).name;
