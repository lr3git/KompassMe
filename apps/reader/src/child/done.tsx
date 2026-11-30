/** End of a round, and the map of islands per topic. */
import { peek } from '../../../../packages/core/src/index.ts';
import { Button, Card, Icon, StarRow, de } from '../../../../packages/ui/src/index.ts';
import { today, useSnap, useStore } from '../context.ts';
import { progressKey, type Child, type ShelfEntry } from '../db.ts';
import { flame, practisedDays, stars } from '../learn.ts';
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

export function MapScreen({
  child,
  entry,
  onBack,
}: {
  child: Child;
  entry: ShelfEntry;
  onBack: () => void;
}) {
  const snap = useSnap();
  const store = useStore();
  const idx = store.idx(child.id, entry);
  const p = snap.progress[progressKey(child.id, entry.id)];
  const topics = entry.pack.topics.filter((t) => idx.units.some((u) => u.topic === t.id));
  const cols = Math.min(3, topics.length || 1);
  const rows = Math.ceil(topics.length / cols);
  const W = 680,
    H = 60 + rows * 230;
  const islands = topics.map((t, i) => {
    const us = idx.units.filter((u) => u.topic === t.id && u.scope === 'core');
    const seen = p
      ? us.filter((u) => peek(p, u.id).st !== 'new').length / Math.max(1, us.length)
      : 0;
    const solid = p
      ? us.filter((u) => peek(p, u.id).st === 'solid').length / Math.max(1, us.length)
      : 0;
    const col = i % cols,
      row = Math.floor(i / cols);
    return {
      t,
      seen,
      solid,
      x: (W / cols) * (col + 0.5),
      y: 120 + row * 230 + (col % 2) * 30,
    };
  });
  return (
    <main class="screen">
      <header class="row between">
        <button type="button" class="k-iconbtn" aria-label={de.back} onClick={onBack}>
          <Icon name="back" />
        </button>
        <h1 class="title">{de.myMap}</h1>
        <span />
      </header>
      <div class="k-card mapcard">
        <h2 class="h2">{entry.pack.pack.title}</h2>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label={`Karte zu ${entry.pack.pack.title}: ${islands
            .map(
              (x) =>
                `${x.t.name} ${x.solid >= 0.99 ? 'ganz entdeckt' : x.seen > 0 ? 'betreten' : 'noch unentdeckt'}`,
            )
            .join(', ')}`}
          class="map"
        >
          <rect width={W} height={H} rx="20" fill="#CFE7EE" />
          {islands.map(({ t, seen, solid, x, y }) => (
            <g key={t.id}>
              <ellipse
                cx={x}
                cy={y}
                rx={Math.min(100, W / cols / 2 - 14)}
                ry="64"
                fill={seen > 0 ? '#F3E3B5' : '#E5E1D8'}
                stroke="#C9B98A"
                stroke-width="3"
              />
              <ellipse
                cx={x}
                cy={y}
                rx={Math.min(100, W / cols / 2 - 14) * Math.max(0.15, solid)}
                ry={64 * Math.max(0.15, solid)}
                fill={solid > 0 ? '#9CC9A9' : 'none'}
              />
              {solid >= 0.99 && (
                <path
                  d={`M${x} ${y - 64}v-36l26 12-26 12`}
                  fill="#C2571A"
                  stroke="#22313F"
                  stroke-width="2"
                />
              )}
              <text
                x={x}
                y={y + 94}
                text-anchor="middle"
                font-size="20"
                font-weight="700"
                fill="#22313F"
              >
                {t.name.length > 22 ? t.name.slice(0, 21) + '…' : t.name}
              </text>
            </g>
          ))}
        </svg>
        <p class="muted">{de.mapExplain}</p>
      </div>
    </main>
  );
}
