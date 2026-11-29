/** Shared components. Styles live in kit.css; every interactive element is a real button or input. */
import type { ComponentChildren, JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { Icon, type IconName } from './icons.tsx';

type Variant = 'primary' | 'secondary' | 'ghost' | 'good';

export function Button({
  variant = 'primary',
  icon,
  big,
  children,
  class: cls = '',
  ...rest
}: {
  variant?: Variant;
  icon?: IconName;
  big?: boolean;
  children?: ComponentChildren;
} & JSX.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      class={`k-btn k-btn--${variant}${big ? ' k-btn--big' : ''} ${cls}`}
      {...rest}
    >
      {icon && <Icon name={icon} size={big ? 26 : 20} />}
      {children}
    </button>
  );
}

export type TileState = 'idle' | 'chosen' | 'right' | 'wrong' | 'dim';
export function AnswerTile({
  state = 'idle',
  children,
  picture,
  ...rest
}: {
  state?: TileState;
  picture?: ComponentChildren;
  children?: ComponentChildren;
} & JSX.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      class={`k-tile k-tile--${state}`}
      aria-pressed={state === 'chosen' || state === 'right'}
      {...rest}
    >
      {picture && <span class="k-tile__pic">{picture}</span>}
      {state === 'right' && <Icon name="check" size={26} />}
      <span>{children}</span>
    </button>
  );
}

export function Card({
  children,
  class: cls = '',
  ...rest
}: { children?: ComponentChildren } & JSX.HTMLAttributes<HTMLDivElement>) {
  return (
    <div class={`k-card ${cls}`} {...rest}>
      {children}
    </div>
  );
}

export function Chip({
  children,
  tone = 'accent',
}: {
  children: ComponentChildren;
  tone?: 'accent' | 'good' | 'try' | 'plain';
}) {
  return <span class={`k-chip k-chip--${tone}`}>{children}</span>;
}

/** Progress ring without numbers (for the child) or with a label (for the parent). */
export function ProgressRing({
  value,
  size = 48,
  label,
}: {
  value: number;
  size?: number;
  label?: string;
}) {
  const r = size / 2 - 5,
    c = 2 * Math.PI * r;
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label={label ?? `${Math.round(value * 100)} Prozent`}
    >
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--line)" stroke-width="6" />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="var(--accent)"
        stroke-width="6"
        stroke-linecap="round"
        stroke-dasharray={`${c * Math.max(0, Math.min(1, value))} ${c}`}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
    </svg>
  );
}

export function ProgressBar({ value, label }: { value: number; label?: string }) {
  return (
    <div
      class="k-bar"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(value * 100)}
      aria-label={label}
    >
      <div class="k-bar__fill" style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%` }} />
    </div>
  );
}

export function StarRow({
  stars,
  max = 3,
  size = 64,
}: {
  stars: number;
  max?: number;
  size?: number;
}) {
  return (
    <div class="k-stars" role="img" aria-label={`${stars} von ${max} Sternen`}>
      {Array.from({ length: max }, (_, i) => (
        <svg
          key={i}
          width={size}
          height={size}
          viewBox="0 0 24 24"
          aria-hidden="true"
          class={i < stars ? 'is-on' : ''}
        >
          <path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z" />
        </svg>
      ))}
    </div>
  );
}

/** Large number pad for maths; "R" for a remainder appears only when needed. */
export function NumberPad({ onKey, withRest }: { onKey: (k: string) => void; withRest?: boolean }) {
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', withRest ? 'R' : '', '0', '⌫'];
  return (
    <div class="k-pad">
      {keys.map((k, i) =>
        k ? (
          <button
            type="button"
            key={i}
            class="k-pad__key"
            aria-label={k === '⌫' ? 'Löschen' : k === 'R' ? 'Rest' : k}
            onClick={() => onKey(k)}
          >
            {k}
          </button>
        ) : (
          <span key={i} />
        ),
      )}
    </div>
  );
}

/** Extra keys for German letters above the keyboard. */
export function UmlautRow({ onKey }: { onKey: (k: string) => void }) {
  return (
    <div class="k-umlaut" aria-label="Sonderzeichen">
      {['ä', 'ö', 'ü', 'ß', 'Ä', 'Ö', 'Ü'].map((k) => (
        <button
          type="button"
          key={k}
          class="k-umlaut__key"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onKey(k)}
        >
          {k}
        </button>
      ))}
    </div>
  );
}

export function Stepper({
  steps,
  current,
  onPick,
}: {
  steps: string[];
  current: number;
  onPick?: (i: number) => void;
}) {
  return (
    <ol class="k-stepper">
      {steps.map((s, i) => (
        <li key={s} class={i < current ? 'is-done' : i === current ? 'is-current' : ''}>
          <button
            type="button"
            disabled={i > current || !onPick}
            aria-current={i === current ? 'step' : undefined}
            onClick={() => onPick?.(i)}
          >
            <span class="k-stepper__n">
              {i < current ? <Icon name="check" size={16} /> : i + 1}
            </span>
            <span class="k-stepper__t">{s}</span>
          </button>
        </li>
      ))}
    </ol>
  );
}

export function Toast({
  children,
  onDone,
  ms = 2600,
}: {
  children: ComponentChildren;
  onDone?: () => void;
  ms?: number;
}) {
  useEffect(() => {
    const t = setTimeout(() => onDone?.(), ms);
    return () => clearTimeout(t);
  }, []);
  return (
    <div class="k-toast" role="status">
      {children}
    </div>
  );
}

export function Dialog({
  title,
  children,
  onClose,
}: {
  title: string;
  children: ComponentChildren;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.focus();
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, []);
  return (
    <div class="k-dialog__backdrop" onClick={onClose}>
      <div
        class="k-dialog"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        ref={ref}
        onClick={(e) => e.stopPropagation()}
      >
        <div class="k-dialog__head">
          <h2>{title}</h2>
          <button type="button" class="k-iconbtn" aria-label="Schließen" onClick={onClose}>
            <Icon name="close" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** Press and hold to open (the parent gate's first step). */
export function HoldButton({
  ms = 1500,
  onDone,
  children,
}: {
  ms?: number;
  onDone: () => void;
  children: ComponentChildren;
}) {
  const [p, setP] = useState(0);
  const t = useRef<number | null>(null);
  const start = () => {
    const t0 = Date.now();
    t.current = window.setInterval(() => {
      const v = (Date.now() - t0) / ms;
      setP(Math.min(1, v));
      if (v >= 1) {
        stop();
        onDone();
      }
    }, 30);
  };
  const stop = () => {
    if (t.current) clearInterval(t.current);
    t.current = null;
    setP(0);
  };
  return (
    <button
      type="button"
      class="k-hold"
      onPointerDown={start}
      onPointerUp={stop}
      onPointerLeave={stop}
      onKeyDown={(e) => e.key === 'Enter' && onDone()}
    >
      <span class="k-hold__fill" style={{ width: `${p * 100}%` }} />
      <span class="k-hold__label">{children}</span>
    </button>
  );
}
