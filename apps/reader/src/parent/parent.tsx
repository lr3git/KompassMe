/** "Für Eltern": Fortschritt, Lernpakete, Einstellungen. */
import { useState } from 'preact/hooks';
import {
  activity,
  daysBetween,
  forecast,
  readinessByTopic,
  statement,
  troubleSpots,
} from '../../../../packages/core/src/index.ts';
import { Button, Card, Icon, Toast, de } from '../../../../packages/ui/src/index.ts';
import { today, useSnap, useStore } from '../context.ts';
import { progressKey } from '../db.ts';
import { Avatar } from '../picture.tsx';
import { backupDue } from '../backup.ts';
import { Packs } from './packs.tsx';
import { Settings } from './settings.tsx';

export type ParentTab = 'progress' | 'packs' | 'settings';
const TABS: [ParentTab, string][] = [
  ['progress', 'Fortschritt'],
  ['packs', 'Lernpakete'],
  ['settings', 'Einstellungen'],
];

export function Parent({ onBack, initial }: { onBack: () => void; initial?: ParentTab }) {
  const snap = useSnap();
  const [tab, setTab] = useState<ParentTab>(initial ?? (snap.packs.length ? 'progress' : 'packs'));
  const [toast, setToast] = useState<string | null>(null);
  return (
    <main class="screen density-parent parent">
      <header class="row between wrap gap12">
        <div class="row gap12 center-y">
          <button
            type="button"
            class="k-iconbtn"
            aria-label={`Zurück zu „${de.learn}“`}
            onClick={onBack}
          >
            <Icon name="back" />
          </button>
          <h1 class="title row gap8 center-y">
            <Icon name="lock" size={22} />
            {de.parentArea}
          </h1>
        </div>
        <nav class="segs" aria-label="Bereiche">
          {TABS.map(([t, label]) => (
            <button
              type="button"
              key={t}
              class={`seg ${tab === t ? 'is-on' : ''}`}
              aria-current={tab === t ? 'page' : undefined}
              onClick={() => setTab(t)}
            >
              {label}
            </button>
          ))}
        </nav>
      </header>
      {backupDue(snap, today()) && tab !== 'settings' && (
        <div class="notice notice--try row between wrap gap8">
          <span class="row gap8 center-y">
            <Icon name="save" />
            {snap.meta.lastBackup
              ? `Die letzte Familien-Sicherung ist ${daysBetween(snap.meta.lastBackup.slice(0, 10), today())} Tage alt.`
              : 'Es gibt noch keine Familien-Sicherung.'}
          </span>
          <Button variant="secondary" onClick={() => setTab('settings')}>
            Jetzt sichern
          </Button>
        </div>
      )}
      {tab === 'progress' && <ProgressView onPacks={() => setTab('packs')} />}
      {tab === 'packs' && <Packs onToast={setToast} />}
      {tab === 'settings' && <Settings onToast={setToast} />}
      <p class="muted small row gap6 center-y">
        <Icon name="lock" size={16} /> {de.privacyLine}
      </p>
      {toast && <Toast onDone={() => setToast(null)}>{toast}</Toast>}
    </main>
  );
}

function ProgressView({ onPacks }: { onPacks: () => void }) {
  const snap = useSnap();
  const [childId, setChildId] = useState(snap.children[0]?.id);
  const child = snap.children.find((c) => c.id === childId) || snap.children[0];
  const mine = child ? snap.packs.filter((p) => p.kids.includes(child.id)) : [];
  const [packId, setPackId] = useState<string | null>(null);
  const entry = mine.find((p) => p.id === packId) || mine[0];
  if (!child) return <p class="muted">Noch kein Kind angelegt.</p>;
  return (
    <section class="stack gap16">
      <div class="row gap8 wrap" role="group" aria-label="Kind">
        {snap.children.map((c) => (
          <button
            type="button"
            key={c.id}
            class={`seg seg--kid ${c.id === child.id ? 'is-on' : ''}`}
            aria-pressed={c.id === child.id}
            onClick={() => setChildId(c.id)}
          >
            <Avatar avatar={c.avatar} color={c.color} size={28} />
            {c.name}
          </button>
        ))}
      </div>
      {!entry ? (
        <Card class="stack gap12">
          <p>{child.name} hat noch kein Lernpaket.</p>
          <div>
            <Button icon="plus" onClick={onPacks}>
              Lernpaket hinzufügen
            </Button>
          </div>
        </Card>
      ) : (
        <>
          {mine.length > 1 && (
            <div class="row gap8 wrap" role="group" aria-label="Lernpaket">
              {mine.map((p) => (
                <button
                  type="button"
                  key={p.id}
                  class={`seg ${p.id === entry.id ? 'is-on' : ''}`}
                  aria-pressed={p.id === entry.id}
                  onClick={() => setPackId(p.id)}
                >
                  {p.pack.pack.title}
                </button>
              ))}
            </div>
          )}
          <Stats childId={child.id} entryId={entry.id} key={child.id + entry.id} />
        </>
      )}
    </section>
  );
}

function Stats({ childId, entryId }: { childId: string; entryId: string }) {
  const snap = useSnap();
  const store = useStore();
  const day = today();
  const entry = snap.packs.find((p) => p.id === entryId)!;
  const idx = store.idx(childId, entry);
  const p = snap.progress[progressKey(childId, entryId)] || store.progress(childId, entryId);
  const topics = readinessByTopic(p, idx);
  const fc = forecast(p, idx, day);
  const trouble = troubleSpots(p, 5);
  const act = activity(p, day, 14);
  const practised = act.filter((a) => a.answers > 0).length;
  const unitName = (id: string) => {
    const u = idx.byId[id];
    return u ? (u.type === 'word' ? `„${statement(u, idx)}“` : statement(u, idx)) : id;
  };
  const started = p.log.length > 0;
  return (
    <div class="grid2">
      <Card class="stack gap16">
        <div>
          <h2 class="h2">{entry.pack.pack.title}</h2>
          <p class="muted small">
            {p.examDate
              ? `Test am ${new Date(p.examDate + 'T12:00').toLocaleDateString('de-AT', { weekday: 'long', day: 'numeric', month: 'long' })}`
              : 'Kein Testtermin'}{' '}
            · {idx.pack.topics.length} {idx.pack.topics.length === 1 ? 'Thema' : 'Themen'} ·{' '}
            {idx.units.length} Karten
            {entry.pack.pack.private && (
              <span>
                {' '}
                · <Icon name="lock" size={14} /> privat
              </span>
            )}
          </p>
        </div>
        {!started && (
          <p class="muted">Noch nicht geübt. Die Zahlen erscheinen nach der ersten Runde.</p>
        )}
        {topics.map((t) => (
          <div key={t.topic} class="stack gap6">
            <div class="row between small">
              <span>{t.name}</span>
              <span class="muted">{t.pct} % sicher</span>
            </div>
            <div
              class="k-bar"
              role="progressbar"
              aria-label={t.name}
              aria-valuenow={t.pct}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                class="k-bar__fill"
                style={{
                  width: `${t.pct}%`,
                  background:
                    t.pct < 50 ? 'var(--try)' : t.pct < 85 ? 'var(--accent)' : 'var(--good)',
                }}
              />
            </div>
          </div>
        ))}
        {started && (
          <div class={`notice ${fc.onTrack === false ? 'notice--try' : 'notice--good'}`}>
            <Icon name={fc.onTrack === false ? 'hint' : 'check'} />
            <span>
              {fc.daysNeeded === 0
                ? 'Alles sicher. Kurze Wiederholungen halten es frisch.'
                : fc.onTrack === false
                  ? `Knapp: Es braucht noch etwa ${fc.daysNeeded} Übungstage, bis zum Test sind es ${fc.left}. Der Plan übt jetzt zuerst das Wichtigste.`
                  : `Auf Kurs. Mit etwa ${fc.daysNeeded} weiteren Übungstagen ist alles sicher${fc.left != null ? ' – rechtzeitig vor dem Test' : ''}.`}
            </span>
          </div>
        )}
      </Card>
      <div class="stack gap16">
        <Card class="stack gap8">
          <h2 class="h2">Stolpersteine</h2>
          {trouble.length === 0 && <p class="muted">Noch keine.</p>}
          {trouble.map((t) => (
            <div key={t.unit} class="row between trouble">
              <span>
                {unitName(t.unit)}
                {t.typical && <span class="muted"> – oft „{t.typical}“</span>}
              </span>
              <span class="muted">{t.wrong}-mal</span>
            </div>
          ))}
        </Card>
        <Card class="stack gap12">
          <div class="row between">
            <h2 class="h2">Lernkalender</h2>
            <span class="muted small">letzte 14 Tage · {practised} Tage geübt</span>
          </div>
          <div class="cal" role="img" aria-label={`An ${practised} der letzten 14 Tage geübt`}>
            {act.map((a) => (
              <span
                key={a.day}
                title={`${a.day}: ${a.answers} Antworten`}
                class={`cal__d cal__d--${a.answers === 0 ? 0 : a.answers < 10 ? 1 : a.answers < 25 ? 2 : 3}`}
              />
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
