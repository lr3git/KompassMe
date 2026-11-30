/** "Lernen": the child's start screen with today's pack, the shelf, map and free practice. */
import { useMemo } from 'preact/hooks';
import { daysBetween } from '../../../../packages/core/src/index.ts';
import {
  Button,
  Chip,
  Icon,
  ProgressRing,
  de,
  type IconName,
} from '../../../../packages/ui/src/index.ts';
import { today, useSnap, useStore } from '../context.ts';
import { progressKey, type Child, type ShelfEntry } from '../db.ts';
import { flame, practisedDays, shelfFor, solidShare } from '../learn.ts';
import { Avatar } from '../picture.tsx';
import { planRound } from './session.tsx';

/** Shelf icon: Lernwörter get a pen, maths a plus, geography a map, everything else a star. */
export const packIcon = (e: ShelfEntry): IconName => {
  const us = e.pack.units;
  if (us.length && us.every((u) => u.type === 'word')) return 'pen';
  if (us.length && us.every((u) => u.type === 'skill')) return 'plus';
  if (e.pack.pack.icon === 'globe') return 'map';
  if (e.pack.pack.icon === 'book') return 'doc';
  return 'star';
};
const TINTS = [
  ['#DDEBF7', '#2A5C8F'],
  ['#FBE7D6', '#B4561C'],
  ['#ECE6F7', '#5B3FA0'],
  ['#E3F2E8', '#2E7D4F'],
  ['#F7E9C8', '#8A6212'],
];
export const packTint = (e: ShelfEntry, i: number) => TINTS[i % TINTS.length];

export type ChildView = 'today' | 'map' | 'practice';

export function ChildHeader({
  child,
  onSwitch,
  onPicture,
  onParent,
}: {
  child: Child;
  onSwitch: () => void;
  onPicture: () => void;
  onParent: () => void;
}) {
  const snap = useSnap();
  const fire = flame(practisedDays(snap, child.id), today());
  return (
    <header class="row between wrap gap12">
      <div class="row gap12 center-y">
        <button
          type="button"
          class="avatar-btn"
          aria-label={`${de.myPicture} ändern`}
          onClick={onPicture}
        >
          <Avatar avatar={child.avatar} color={child.color} size={64} />
          <span class="avatar-btn__pen" aria-hidden="true">
            <Icon name="pen" size={14} />
          </span>
        </button>
        {snap.children.length > 1 ? (
          <button
            type="button"
            class="namebtn"
            aria-label={de.switchChild(child.name)}
            onClick={onSwitch}
          >
            {child.name}
            <Icon name="swap" size={20} />
          </button>
        ) : null}
      </div>
      <div class="row gap12 center-y">
        {fire > 0 && (
          <span class="pill" title={de.restDay}>
            <Icon name="flame" style={{ color: 'var(--flame)' }} />
            {de.flame(fire)}
          </span>
        )}
        <button type="button" class="parentbtn" onClick={onParent}>
          <Icon name="lock" size={18} />
          {de.parentArea}
        </button>
      </div>
    </header>
  );
}

export function Home({
  child,
  view,
  setView,
  start,
  openMap,
}: {
  child: Child;
  view: ChildView;
  setView: (v: ChildView) => void;
  start: (e: ShelfEntry, extra: boolean) => void;
  openMap: (e: ShelfEntry) => void;
}) {
  const snap = useSnap();
  const store = useStore();
  const day = today();
  const shelf = shelfFor(snap, child.id, day);
  const first = shelf[0];
  const hasWork = useMemo(
    () => (first ? planRound(store, child, first, false).length > 0 : false),
    [first?.id, child.id, snap.progress[first ? progressKey(child.id, first.id) : '']],
  );
  const testDate = (e: ShelfEntry) => snap.progress[progressKey(child.id, e.id)]?.examDate;
  const left = (e: ShelfEntry) => {
    const d = testDate(e);
    return d && daysBetween(day, d) >= 0 ? daysBetween(day, d) : null;
  };

  return (
    <>
      <div class="hello">
        <h1 class="title">{de.hello(child.name)}</h1>
        <p class="muted">{de.niceToSeeYou}</p>
      </div>

      {!first && (
        <section class="k-card stack gap12 empty">
          <Icon name="sparkle" size={40} />
          <h2 class="h2">{de.nothingYet}</h2>
          <p class="muted">{de.askParent}</p>
        </section>
      )}

      {first && view === 'today' && (
        <>
          <section class="k-card hero">
            <div class="stack gap10">
              <span class="eyebrow">{de.today.toUpperCase()}</span>
              <h2 class="hero__title">{first.pack.pack.title}</h2>
              <p class="muted">
                {left(first) != null ? de.testIn(left(first)!) + ' · ' : ''}
                {de.minutes(10)}
              </p>
              <div class="row gap8 wrap">
                {first.pack.topics.map((t) => (
                  <Chip key={t.id}>{t.name}</Chip>
                ))}
              </div>
              <div class="row gap12 wrap">
                {hasWork ? (
                  <Button big icon="play" onClick={() => start(first, false)}>
                    {de.start}
                  </Button>
                ) : (
                  <>
                    <span class="notice notice--good">
                      <Icon name="check" />
                      {de.allDoneToday}
                    </span>
                    <Button variant="secondary" icon="refresh" onClick={() => start(first, true)}>
                      {de.moreRound}
                    </Button>
                  </>
                )}
              </div>
            </div>
            <img class="hero__art" src={compassSrc} alt="" />
          </section>
          {shelf.length > 1 && <h2 class="section-title">{de.myShelf}</h2>}
          <div class="shelf">
            {shelf.slice(1).map((e, i) => {
              const share = solidShare(
                snap.progress[progressKey(child.id, e.id)],
                store.idx(child.id, e),
              );
              const [tint, ink] = packTint(e, i + 1);
              return (
                <button
                  type="button"
                  class="k-card shelf__card"
                  key={e.id}
                  onClick={() => start(e, false)}
                >
                  <span class="shelf__icon" style={{ background: tint, color: ink }}>
                    <Icon name={packIcon(e)} size={28} />
                  </span>
                  <span class="stack grow">
                    <strong class="shelf__name">{e.pack.pack.title}</strong>
                    <span class="muted small">
                      {left(e) != null ? de.testIn(left(e)!) : e.pack.pack.subtitle}
                    </span>
                  </span>
                  <ProgressRing
                    value={share}
                    label={share > 0.95 ? 'Alles entdeckt' : 'Fortschritt'}
                  />
                </button>
              );
            })}
          </div>
        </>
      )}

      {first && view !== 'today' && (
        <section class="stack gap12">
          <p class="muted">{view === 'map' ? de.mapHint : de.practiceIntro}</p>
          <div class="shelf">
            {shelf.map((e, i) => {
              const [tint, ink] = packTint(e, i);
              return (
                <button
                  type="button"
                  class="k-card shelf__card"
                  key={e.id}
                  onClick={() => (view === 'map' ? openMap(e) : start(e, true))}
                >
                  <span class="shelf__icon" style={{ background: tint, color: ink }}>
                    <Icon name={view === 'map' ? 'map' : packIcon(e)} size={28} />
                  </span>
                  <span class="stack grow">
                    <strong class="shelf__name">{e.pack.pack.title}</strong>
                    <span class="muted small">{e.pack.topics.map((t) => t.name).join(' · ')}</span>
                  </span>
                  <Icon name="next" />
                </button>
              );
            })}
          </div>
        </section>
      )}

      {first && (
        <nav class="tabs" aria-label="Hauptmenü">
          {(
            [
              ['today', de.today],
              ['map', de.myMap],
              ['practice', de.practice],
            ] as const
          ).map(([v, label]) => (
            <button
              type="button"
              key={v}
              class={`tab ${view === v ? 'is-on' : ''}`}
              aria-current={view === v ? 'page' : undefined}
              onClick={() => setView(v)}
            >
              {label}
            </button>
          ))}
        </nav>
      )}
    </>
  );
}

const compassSrc =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 210 210"><circle cx="105" cy="105" r="92" fill="#E4F0F2" stroke="#1F6F7F" stroke-width="4"/><circle cx="105" cy="105" r="70" fill="none" stroke="#1F6F7F" stroke-width="2" stroke-dasharray="4 8"/><path d="M105 35 L120 105 L105 175 L90 105 Z" fill="#fff" stroke="#1F6F7F" stroke-width="3"/><path d="M105 35 L120 105 L90 105 Z" fill="#C2571A"/><circle cx="105" cy="105" r="7" fill="#22313F"/><text x="105" y="28" text-anchor="middle" font-family="sans-serif" font-size="18" font-weight="700" fill="#22313F">N</text></svg>',
  );
