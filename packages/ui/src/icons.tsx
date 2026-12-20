/** Stroke icons in one style (24 px grid, 2 px lines). Decorative unless a label is given. */
import type { JSX } from 'preact';

const P = {
  play: 'M7 4l13 8-13 8z',
  close: 'M6 6l12 12M18 6L6 18',
  back: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  check: 'M5 12l5 5 9-10',
  lock: 'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4',
  speaker: 'M4 9v6h4l5 4V5L8 9zM16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11',
  flame: 'M12 3c1 3 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3 0-3-1-5 1-8.5z',
  pen: 'M4 20l4-1 11-11-3-3L5 16zM14 6l3 3',
  planet:
    'M12 7a5 5 0 1 0 0 10a5 5 0 1 0 0-10M2 12c0-2 4.5-3.5 10-3.5S22 10 22 12s-4.5 3.5-10 3.5S2 14 2 12',
  map: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14',
  shuffle: 'M4 7h3c5 0 5 10 10 10h3M17 14l3 3-3 3M4 17h3c2 0 3-1.5 4-3M17 4l3 3-3 3M14 7h6',
  plus: 'M12 5v14M5 12h14',
  swap: 'M4 8h14l-4-4M20 16H6l4 4',
  print: 'M7 9V3h10v6M7 17H4v-7a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v7h-3M7 14h10v7H7z',
  gear: 'M12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1L7 17M17 7l2.1-2.1',
  download: 'M12 4v12M7 11l5 5 5-5M4 20h16',
  kids: 'M8 11a3 3 0 1 0 0-6a3 3 0 1 0 0 6M16 11a3 3 0 1 0 0-6a3 3 0 1 0 0 6M2 20c0-3 3-5 6-5s6 2 6 5M12 16c1-1 2.5-1.5 4-1.5 3 0 6 2 6 5',
  refresh: 'M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7',
  upload: 'M12 16V4M7 9l5-5 5 5M4 20h16',
  paste: 'M9 4h6v3H9zM7 5H5v15h14V5h-2',
  camera: 'M4 8h4l2-3h4l2 3h4v11H4zM12 10a3.5 3.5 0 1 0 0 7a3.5 3.5 0 1 0 0-7',
  doc: 'M6 3h9l4 4v14H6zM14 3v5h5',
  trend: 'M4 18l5-5 4 4 7-8M15 9h5v5',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v5M16 3v5',
  save: 'M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6',
  copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6',
  eyeOff:
    'M3 3l18 18M10.6 6.1A9 9 0 0 1 12 6c6 0 10 6 10 6a17 17 0 0 1-3.2 3.8M6.6 6.6C3.8 8.4 2 12 2 12s4 7 10 7a9 9 0 0 0 4.4-1.1',
  star: 'M12 3l2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.4l-5.6 3 1.1-6.3L2.9 9.7l6.3-.9z',
  crop: 'M6 2v16h16M2 6h16v16',
  sparkle: 'M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M6 18l2.5-2.5M15.5 8.5L18 6',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
  hint: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z',
} as const;

export type IconName = keyof typeof P;

export function Icon({
  name,
  size = 24,
  label,
  ...rest
}: { name: IconName; size?: number; label?: string } & JSX.SVGAttributes<SVGSVGElement>) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width={2}
      stroke-linecap="round"
      stroke-linejoin="round"
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': 'true' })}
      {...rest}
    >
      <path d={P[name]} />
    </svg>
  );
}
