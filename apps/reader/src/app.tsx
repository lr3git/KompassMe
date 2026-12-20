/** Screen navigation, the error screen and the save-problem banner. */
import { Component, type ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { Button, Icon, de } from '../../../packages/ui/src/index.ts';
import { backupName, makeBackup, saveFile } from './backup.ts';
import { Done, MapScreen } from './child/done.tsx';
import { ChildHeader, Home, type ChildView } from './child/home.tsx';
import { MyPicture, Setup, Who } from './child/profile.tsx';
import { Session, type SessionResult } from './child/session.tsx';
import { StoreContext, today, useSnap, useStore } from './context.ts';
import type { Store } from './store.ts';
import { Gate } from './parent/gate.tsx';
import { Parent } from './parent/parent.tsx';
import { UpdateBanner } from './offline.tsx';

type Nav =
  | { s: 'who' }
  | { s: 'home'; view: ChildView }
  | { s: 'picture' }
  | { s: 'session'; packId: string; extra: boolean; rock?: string }
  | { s: 'done'; result: SessionResult }
  | { s: 'map'; packId: string; from: 'home' | 'done' }
  | { s: 'gate' }
  | { s: 'parent' };

const LAST_CHILD = 'kompassme.lastChild';
const remember = (id: string) => {
  try {
    sessionStorage.setItem(LAST_CHILD, id);
  } catch {
    /* private mode: nothing to remember */
  }
};

function Screens() {
  const snap = useSnap();
  const store = useStore();
  const kids = snap.children;
  const [childId, setChildId] = useState<string | null>(() => {
    if (kids.length === 1) return kids[0].id;
    try {
      const last = sessionStorage.getItem(LAST_CHILD);
      return kids.some((k) => k.id === last) ? last : null;
    } catch {
      return null;
    }
  });
  const child = kids.find((k) => k.id === childId) || null;
  // With two or more children the app opens on "Wer lernt heute?".
  const [nav, setNavRaw] = useState<Nav>(child ? { s: 'home', view: 'today' } : { s: 'who' });
  const go = (n: Nav) => {
    setNavRaw(n);
    scrollTo(0, 0);
  };
  useEffect(() => {
    if (childId && !child) {
      setChildId(kids.length === 1 ? kids[0].id : null);
      // stay in "Für Eltern" (e.g. after restoring a backup); otherwise back to the start
      if (nav.s !== 'parent' && nav.s !== 'gate')
        go(kids.length === 1 ? { s: 'home', view: 'today' } : { s: 'who' });
    }
  }, [kids, childId]);

  if (!kids.length)
    return (
      <Setup
        onDone={(c) => {
          setChildId(c.id);
          remember(c.id);
          go({ s: 'home', view: 'today' });
        }}
      />
    );
  if (nav.s === 'gate')
    return (
      <Gate
        onOpen={() => go({ s: 'parent' })}
        onCancel={() => go(child ? { s: 'home', view: 'today' } : { s: 'who' })}
      />
    );
  if (nav.s === 'parent')
    return <Parent onBack={() => go(child ? { s: 'home', view: 'today' } : { s: 'who' })} />;
  if (nav.s === 'who' || !child)
    return (
      <>
        <Who
          onPick={(c) => {
            setChildId(c.id);
            remember(c.id);
            go({ s: 'home', view: 'today' });
          }}
        />
        <div class="row center who__parent">
          <button type="button" class="parentbtn" onClick={() => go({ s: 'gate' })}>
            <Icon name="lock" size={18} />
            {de.parentArea}
          </button>
        </div>
      </>
    );
  const entry = (id: string) => snap.packs.find((p) => p.id === id);
  if (nav.s === 'picture')
    return <MyPicture child={child} onClose={() => go({ s: 'home', view: 'today' })} />;
  if (nav.s === 'session') {
    const e = entry(nav.packId);
    if (!e) return null;
    return (
      <Session
        key={nav.packId + nav.extra + (nav.rock || '')}
        child={child}
        entry={e}
        extra={nav.extra}
        rockTopic={nav.rock}
        onPause={() =>
          go(
            nav.rock
              ? { s: 'map', packId: nav.packId, from: 'home' }
              : { s: 'home', view: 'today' },
          )
        }
        onEnd={(result) =>
          nav.rock
            ? go({ s: 'map', packId: nav.packId, from: 'home' })
            : result.planned === 0 && !nav.extra
              ? go({ s: 'session', packId: nav.packId, extra: true })
              : result.answered === 0
                ? go({ s: 'home', view: 'today' })
                : go({ s: 'done', result })
        }
      />
    );
  }
  if (nav.s === 'done') {
    const e = entry(nav.result.packId);
    if (!e) return null;
    return (
      <Done
        child={child}
        entry={e}
        result={nav.result}
        onMap={() => go({ s: 'map', packId: e.id, from: 'done' })}
        onHome={() => go({ s: 'home', view: 'today' })}
      />
    );
  }
  if (nav.s === 'map') {
    const e = entry(nav.packId);
    if (!e) return null;
    return (
      <MapScreen
        child={child}
        entry={e}
        onBack={() => go({ s: 'home', view: nav.from === 'done' ? 'today' : 'map' })}
        onRock={(topic) => go({ s: 'session', packId: nav.packId, extra: true, rock: topic })}
      />
    );
  }
  return (
    <main class="screen">
      <ChildHeader
        child={child}
        onSwitch={() => go({ s: 'who' })}
        onPicture={() => go({ s: 'picture' })}
        onParent={() => go({ s: 'gate' })}
      />
      <Home
        child={child}
        view={nav.view}
        setView={(view) => go({ s: 'home', view })}
        start={(e, extra) => go({ s: 'session', packId: e.id, extra })}
        openMap={(e) => go({ s: 'map', packId: e.id, from: 'home' })}
      />
      {store.saveError() && (
        <p class="notice notice--try" role="alert">
          <Icon name="hint" /> {de.saveProblem}
        </p>
      )}
    </main>
  );
}

/** Shows a friendly screen instead of a blank page, and offers to save everything first. */
class Guard extends Component<
  { store: Store; children: ComponentChildren },
  { error: Error | null; n: number }
> {
  state = { error: null as Error | null, n: 0 };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidCatch(error: Error) {
    console.error(error);
  }
  render() {
    const { error, n } = this.state;
    if (!error) return <div key={n}>{this.props.children}</div>;
    return (
      <main class="screen center stack gap20 density-parent" role="alert">
        <Icon name="hint" size={40} />
        <h1 class="title">Hoppla, da ist etwas schiefgegangen.</h1>
        <p class="lead">
          Nichts ist verloren: Alle Antworten bis jetzt sind gespeichert. Tippe auf „Weiter“, um
          zurück zum Start zu kommen.
        </p>
        <div class="row gap12 wrap center">
          <Button big onClick={() => this.setState({ error: null, n: n + 1 })}>
            {de.continue}
          </Button>
          <Button
            variant="secondary"
            icon="download"
            onClick={() =>
              saveFile(
                backupName(today()),
                JSON.stringify(makeBackup(this.props.store.get(), new Date().toISOString())),
                'application/json',
              )
            }
          >
            Sicherung herunterladen
          </Button>
        </div>
        <details class="small muted">
          <summary>Technische Angabe</summary>
          <code>{String(error.message || error)}</code>
        </details>
      </main>
    );
  }
}

export function App({ store, memoryOnly }: { store: Store; memoryOnly?: boolean }) {
  return (
    <StoreContext.Provider value={store}>
      <div class="app density-child">
        {memoryOnly && (
          <p class="notice notice--try banner" role="alert">
            <Icon name="hint" /> Dieser Browser erlaubt kein Speichern (z. B. privates Surfen).
            Fortschritt geht beim Schließen verloren.
          </p>
        )}
        <UpdateBanner />
        <Guard store={store}>
          <Screens />
        </Guard>
      </div>
    </StoreContext.Provider>
  );
}
