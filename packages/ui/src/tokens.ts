/** Design tokens: the single source for colours, type, spacing, corners and motion. */

export const colors = {
  light: {
    paper: '#F7F3EC',
    paperParent: '#F4F2EE',
    surface: '#FFFFFF',
    line: '#E6DFD3',
    ink: '#22313F',
    inkSoft: '#5B6672',
    accent: '#1F6F7F',
    accentInk: '#FFFFFF',
    accentSoft: '#E4F0F2',
    good: '#2E7D4F',
    goodInk: '#1E5A38',
    goodSoft: '#E3F2E8',
    try: '#B26A00',
    tryInk: '#7A4500',
    trySoft: '#FFF1DC',
    flame: '#C2571A',
    star: '#F2C46D',
    focus: '#1F6F7F',
  },
  dark: {
    paper: '#14181D',
    paperParent: '#14181D',
    surface: '#1E242B',
    line: '#323B45',
    ink: '#EEF1F3',
    inkSoft: '#AEB8C1',
    accent: '#6CC0CE',
    accentInk: '#0B1A1D',
    accentSoft: '#1C363B',
    good: '#62C990',
    goodInk: '#A9E8C4',
    goodSoft: '#16321F',
    try: '#F0A848',
    tryInk: '#F7CB8A',
    trySoft: '#3A2A12',
    flame: '#F08A4B',
    star: '#F2C46D',
    focus: '#6CC0CE',
  },
} as const;

export type ColorName = keyof (typeof colors)['light'];

/** Two densities: roomy for the child, compact for the parent and the studio. */
export const density = {
  child: {
    text: 20,
    textSmall: 17,
    title: 34,
    heading: 26,
    tap: 56,
    radius: 20,
    radiusSmall: 16,
    gap: 20,
    pad: 24,
  },
  parent: {
    text: 16,
    textSmall: 14,
    title: 26,
    heading: 19,
    tap: 44,
    radius: 12,
    radiusSmall: 8,
    gap: 16,
    pad: 20,
  },
} as const;

export const motion = { fast: 150, normal: 220 } as const;
export const font = "'Atkinson Hyperlegible', system-ui, -apple-system, 'Segoe UI', sans-serif";

/** Text/background pairs that appear in the design; each must meet WCAG AA (4.5:1). */
export const contrastPairs: [ColorName, ColorName][] = [
  ['ink', 'paper'],
  ['ink', 'surface'],
  ['inkSoft', 'paper'],
  ['inkSoft', 'surface'],
  ['inkSoft', 'paperParent'],
  ['accentInk', 'accent'],
  ['accent', 'surface'],
  ['accent', 'paper'],
  ['ink', 'accentSoft'],
  ['goodInk', 'goodSoft'],
  ['tryInk', 'trySoft'],
  ['ink', 'goodSoft'],
  ['ink', 'trySoft'],
  ['accentInk', 'good'],
];

const kebab = (s: string) => s.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase());

/** The CSS custom properties for both themes and both densities. */
export function tokensCss(): string {
  const vars = (c: Record<string, string>) =>
    Object.entries(c)
      .map(([k, v]) => `  --${kebab(k)}: ${v};`)
      .join('\n');
  const dens = (d: Record<string, number>) =>
    Object.entries(d)
      .map(([k, v]) => `  --${kebab(k)}: ${v}px;`)
      .join('\n');
  return [
    `:root {\n${vars(colors.light)}\n  --font: ${font};\n  --fast: ${motion.fast}ms;\n  --normal: ${motion.normal}ms;\n  color-scheme: light;\n}`,
    `@media (prefers-color-scheme: dark) {\n  :root:not([data-theme='light']) {\n${vars(colors.dark).replace(/^/gm, '  ')}\n    color-scheme: dark;\n  }\n}`,
    `:root[data-theme='dark'] {\n${vars(colors.dark)}\n  color-scheme: dark;\n}`,
    `.density-child {\n${dens(density.child)}\n}`,
    `.density-parent {\n${dens(density.parent)}\n}`,
    `@media (prefers-reduced-motion: reduce) {\n  :root {\n    --fast: 0ms;\n    --normal: 0ms;\n  }\n}`,
  ].join('\n\n');
}

/** WCAG relative luminance and contrast ratio. */
export function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const [r, g, bl] = [1, 3, 5]
      .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}
