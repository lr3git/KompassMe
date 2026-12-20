/** End of a round, and the map of islands per topic. */
import { pathState } from '../../../../packages/core/src/index.ts';
import { Button, Card, Icon, StarRow, de } from '../../../../packages/ui/src/index.ts';
import { today, useSnap, useStore } from '../context.ts';
import { progressKey, type Child, type ShelfEntry } from '../db.ts';
import { flame, practisedDays, stars } from '../learn.ts';
import { Avatar } from '../picture.tsx';
import type { SessionResult } from './session.tsx';

export function Done({
  child,
  entry,
  result,
  onMap,
  onHome,
}: {
  child: Child;
  entry: ShelfEntry;
  result: SessionResult;
  onMap: () => void;
  onHome: () => void;
}) {
  const snap = useSnap();
  const fire = flame(practisedDays(snap, child.id), today());
  const tricky = result.answered - result.right;
  return (
    <main class="screen center stack gap20">
      <StarRow stars={stars(result.answered, result.planned)} size={88} />
      <h1 class="title">
        {de.done}, {child.name}!
      </h1>
      <p class="muted lead">
        {de.practisedToday(result.answered)}
        {tricky > 0 ? de.trickyTomorrow(tricky) : '.'}
      </p>
      <div class="cards3">
        <Card class="stack gap8">
          <Icon name="flame" size={36} style={{ color: 'var(--flame)' }} />
          <strong>{de.flame(fire)}</strong>
          <span class="muted small">{de.restDay}</span>
        </Card>
        <Card class="stack gap8">
          <Icon name="trend" size={36} style={{ color: 'var(--good)' }} />
          <strong>{de.gotStronger}</strong>
          <span class="muted small">{entry.pack.topics.map((t) => t.name).join(', ')}</span>
        </Card>
        <Card class="stack gap8">
          <Icon name="map" size={36} style={{ color: 'var(--accent)' }} />
          <strong>{de.mapGrows}</strong>
          <span class="muted small">{de.mapHint}</span>
        </Card>
      </div>
      <div class="row gap12">
        <Button variant="secondary" onClick={onMap}>
          {de.myMap}
        </Button>
        <Button big onClick={onHome}>
          {de.backToShelf}
        </Button>
      </div>
    </main>
  );
}

/** Point on a winding path: rows left→right and right→left, joined by half circles. */
function snake(rows: number, W: number, rowGap: number, margin: number) {
  const len = W - 2 * margin;
  const r = rowGap / 2;
  const turn = Math.PI * r;
  const total = rows * len + (rows - 1) * turn;
  const at = (f: number) => {
    let d = Math.max(0, Math.min(1, f)) * total;
    for (let row = 0; row < rows; row++) {
      const y = 70 + row * rowGap;
      const ltr = row % 2 === 0;
      if (d <= len || row === rows - 1) {
        const x = ltr ? margin + Math.min(d, len) : W - margin - Math.min(d, len);
        return { x, y };
      }
      d -= len;
      if (d <= turn) {
        const a = d / r; // 0..π
        const cx = ltr ? W - margin : margin;
        const cy = y + r;
        return { x: cx + (ltr ? 1 : -1) * Math.sin(a) * r, y: cy - Math.cos(a) * r };
      }
      d -= turn;
    }
    return { x: margin, y: 70 };
  };
  let dPath = '';
  for (let row = 0; row < rows; row++) {
    const y = 70 + row * rowGap;
    const ltr = row % 2 === 0;
    const x0 = ltr ? margin : W - margin,
      x1 = ltr ? W - margin : margin;
    dPath += row === 0 ? `M${x0} ${y} L${x1} ${y}` : ` L${x1} ${y}`;
    if (row < rows - 1) dPath += ` A${r} ${r} 0 0 ${ltr ? 1 : 0} ${x1} ${y + rowGap}`;
  }
  return { at, total, d: dPath };
}

const ROCK_PX = [0, 40, 54, 70];

/**
 * "Meine Karte": a path from the start to the test. The avatar moves one step for every card
 * known for sure; rocks show where the child stumbled lately and can be cleared away.
 */
export function MapScreen({
  child,
  entry,
  onBack,
  onRock,
}: {
  child: Child;
  entry: ShelfEntry;
  onBack: () => void;
  onRock: (topic: string) => void;
}) {
  const snap = useSnap();
  const store = useStore();
  const day = today();
  const idx = store.idx(child.id, entry);
  const p = snap.progress[progressKey(child.id, entry.id)];
  const st = pathState(p, idx, day);
  const exam = p?.examDate && p.examDate >= day ? p.examDate : null;
  const W = 1000,
    rowGap = 150,
    margin = 90;
  const rows = Math.max(2, Math.min(5, Math.ceil((st.stops.length + 1) / 2) + 1));
  const H = 70 + (rows - 1) * rowGap + 90;
  const path = snake(rows, W, rowGap, margin);
  const span = Math.max(1, st.total);
  const fOf = (step: number) => step / span;
  const me = path.at(fOf(st.done));
  const end = path.at(1);
  const pct = (v: number, of: number) => `${(v / of) * 100}%`;
  const allDone = st.total > 0 && st.done >= st.total;
  return (
    <main class="screen">
      <header class="row between">
        <button type="button" class="k-iconbtn" aria-label={de.back} onClick={onBack}>
          <Icon name="back" />
        </button>
        <h1 class="title">{de.myMap}</h1>
        <span />
      </header>
      <div class="k-card mapcard stack gap12">
        <h2 class="h2">{entry.pack.pack.title}</h2>
        <div class="pathmap">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            class="map"
            role="img"
            aria-label={`Dein Weg: ${st.done} von ${st.total} Schritten geschafft. ${st.stops
              .map((s) => `${s.name}${s.rock ? ', mit Stein' : ''}`)
              .join('; ')}.`}
          >
            <rect width={W} height={H} rx="24" fill="#E6F1E4" />
            <path
              d={path.d}
              fill="none"
              stroke="#E2D3B0"
              stroke-width="40"
              stroke-linecap="round"
            />
            <path
              d={path.d}
              fill="none"
              stroke="#9CC9A9"
              stroke-width="40"
              stroke-linecap="round"
              pathLength={1000}
              stroke-dasharray={`${fOf(st.done) * 1000} 1000`}
            />
            <path
              d={path.d}
              fill="none"
              stroke="#fff"
              stroke-width="3"
              stroke-dasharray="2 14"
              stroke-linecap="round"
              opacity=".8"
            />
            {(() => {
              const s0 = path.at(0);
              return (
                <g>
                  <circle
                    cx={s0.x}
                    cy={s0.y}
                    r="16"
                    fill="#fff"
                    stroke="#22313F"
                    stroke-width="3"
                  />
                  <text
                    x={s0.x}
                    y={s0.y + 50}
                    text-anchor="middle"
                    font-size="18"
                    font-weight="700"
                    fill="#22313F"
                  >
                    Start
                  </text>
                </g>
              );
            })()}
            {st.stops.map((s, i) => {
              const c = path.at(fOf(s.start));
              const full = s.solid >= s.size;
              const below = i % 2 === 1;
              return (
                <g key={s.topic}>
                  {i > 0 && (
                    <circle
                      cx={c.x}
                      cy={c.y}
                      r="14"
                      fill={full ? '#2E7D4F' : '#fff'}
                      stroke="#22313F"
                      stroke-width="3"
                    />
                  )}
                  <text
                    x={i === 0 ? c.x + 50 : c.x}
                    y={c.y + (below ? 52 : -34)}
                    text-anchor={i === 0 ? 'start' : 'middle'}
                    font-size="22"
                    font-weight="700"
                    fill="#22313F"
                  >
                    {s.name.length > 24 ? s.name.slice(0, 23) + '…' : s.name}
                    {full ? ' ✓' : ''}
                  </text>
                </g>
              );
            })}
            <g>
              <path
                d={`M${end.x} ${end.y}v-62l40 15-40 15`}
                fill="#C2571A"
                stroke="#22313F"
                stroke-width="3"
                stroke-linejoin="round"
              />
              <text
                x={end.x}
                y={end.y + 48}
                text-anchor="middle"
                font-size="22"
                font-weight="700"
                fill="#22313F"
              >
                {exam ? 'Test' : 'Ziel'}
              </text>
            </g>
          </svg>
          {st.stops.map((s, i) => {
            if (!s.rock) return null;
            const mid = path.at(fOf(s.start + s.size / 2));
            const size = ROCK_PX[s.rock];
            const below = i % 2 === 1;
            return (
              <button
                type="button"
                key={s.topic}
                class="rock"
                style={{
                  left: pct(mid.x, W),
                  top: pct(mid.y + (below ? -46 : 40), H),
                  width: size,
                  height: size * 0.8,
                }}
                aria-label={`Stein bei ${s.name} wegräumen`}
                onClick={() => onRock(s.topic)}
              >
                <svg viewBox="0 0 100 80" aria-hidden="true">
                  <path
                    d="M8 70 Q2 50 18 34 Q26 12 50 10 Q74 8 86 28 Q100 44 92 66 Q86 76 50 76 Q16 78 8 70 Z"
                    fill="#9AA0A6"
                    stroke="#22313F"
                    stroke-width="5"
                  />
                  <path
                    d="M30 34 Q42 26 56 30"
                    fill="none"
                    stroke="#C9CDD1"
                    stroke-width="6"
                    stroke-linecap="round"
                  />
                </svg>
              </button>
            );
          })}
          <span
            class="pathmap__me"
            style={{ left: pct(me.x, W), top: pct(me.y, H) }}
            aria-hidden="true"
          >
            <Avatar avatar={child.avatar} color={child.color} size={60} />
          </span>
        </div>
        <p class="muted">
          {allDone ? de.pathAllDone : st.stops.some((s) => s.rock) ? de.pathRocks : de.pathExplain}
        </p>
      </div>
    </main>
  );
}
