/** Parent screens: gate, overview with statistics, adding a pack, backup. */
import { useState } from 'preact/hooks';
import {
  activity,
  compile,
  daysBetween,
  forecast,
  readPack,
  readinessByTopic,
  repairPrompt,
  statement,
  troubleSpots,
  type Issue,
  type Pack,
} from '../../../packages/core/src/index.ts';
import {
  Button,
  Card,
  Chip,
  Dialog,
  HoldButton,
  Icon,
  Stepper,
  Toast,
} from '../../../packages/ui/src/index.ts';
import { CHILDREN, SAMPLE_BROKEN, SAMPLE_GOOD, SHELF, TODAY, type Child } from './data.ts';

export function Gate({ onOpen, onCancel }: { onOpen: () => void; onCancel: () => void }) {
  const [held, setHeld] = useState(false);
  const [sum, setSum] = useState('');
  const ok = sum.trim() === '12';
  return (
    <main class="screen center stack gap20 density-parent">
      <Icon name="lock" size={40} />
      <h1 class="title">Elternbereich</h1>
      {!held ? (
        <>
          <p class="muted">Halte den Knopf zwei Sekunden lang gedrückt.</p>
          <HoldButton onDone={() => setHeld(true)}>Gedrückt halten zum Öffnen</HoldButton>
        </>
      ) : (
        <label class="stack gap8 center">
          <span>Wie viel ist 7 + 5?</span>
          <input
            class="k-input narrow"
            inputMode="numeric"
            value={sum}
            onInput={(e) => setSum((e.target as HTMLInputElement).value)}
            onKeyDown={(e) => e.key === 'Enter' && ok && onOpen()}
          />
          <Button disabled={!ok} onClick={onOpen}>
            Öffnen
          </Button>
        </label>
      )}
      <Button variant="ghost" onClick={onCancel}>
        Zurück zur Kinderansicht
      </Button>
    </main>
  );
}

export function Overview({ onBack, onAdd }: { onBack: () => void; onAdd: () => void }) {
  const [child, setChild] = useState<Child>(CHILDREN[0]);
  const [pack, setPack] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [cards, setCards] = useState(false);
  const sp = SHELF[pack];
  const p = child.progress[sp.pack.pack.id];
  const topics = readinessByTopic(p, sp.idx);
  const fc = forecast(p, sp.idx, TODAY);
  const trouble = troubleSpots(p, 4);
  const act = activity(p, TODAY, 14);
  const practised = act.filter((a) => a.answers > 0).length;
  const unitName = (id: string) => {
    const u = sp.idx.byId[id];
    return u ? (u.type === 'word' ? `„${u.data.word}“` : statement(u, sp.idx)) : id;
  };
  return (
    <main class="screen density-parent">
      <header class="row between wrap gap12">
        <div class="row gap12 wrap">
          <button
            type="button"
            class="k-iconbtn"
            aria-label="Zurück zur Kinderansicht"
            onClick={onBack}
          >
            <Icon name="back" />
          </button>
          <h1 class="title">Elternbereich</h1>
          <div class="row gap6" role="group" aria-label="Kind">
            {CHILDREN.map((c) => (
              <button
                type="button"
                key={c.id}
                class={`seg ${c.id === child.id ? 'is-on' : ''}`}
                aria-pressed={c.id === child.id}
                onClick={() => setChild(c)}
              >
                {c.name}
              </button>
            ))}
          </div>
        </div>
        <div class="row gap8 wrap">
          <Button
            variant="secondary"
            icon="save"
            onClick={() => setToast('Familien-Sicherung gespeichert (im Prototyp nur angedeutet).')}
          >
            Sicherung erstellen
          </Button>
          <Button icon="plus" onClick={onAdd}>
            Lernpaket hinzufügen
          </Button>
        </div>
      </header>

      <div class="row gap8 wrap" role="group" aria-label="Lernpaket">
        {SHELF.map((s, i) => (
          <button
            type="button"
            key={s.pack.pack.id}
            class={`seg ${i === pack ? 'is-on' : ''}`}
            aria-pressed={i === pack}
            onClick={() => setPack(i)}
          >
            {s.pack.pack.title}
          </button>
        ))}
      </div>

      <div class="grid2">
        <Card class="stack gap16">
          <div>
            <h2 class="h2">{sp.pack.pack.title}</h2>
            <p class="muted small">
              {sp.testDate
                ? `Test am ${new Date(sp.testDate).toLocaleDateString('de-AT', { weekday: 'long', day: 'numeric', month: 'long' })}`
                : 'Kein Testtermin'}{' '}
              · {sp.pack.topics.length} {sp.pack.topics.length === 1 ? 'Thema' : 'Themen'} ·{' '}
              {sp.pack.units.length} Karten
              {sp.pack.pack.private && ' · '}
              {sp.pack.pack.private && (
                <span>
                  <Icon name="lock" size={14} /> privat
                </span>
              )}
            </p>
          </div>
          {topics.map((t) => (
            <div key={t.topic} class="stack gap6">
              <div class="row between small">
                <span>{t.name}</span>
                <span class="muted">{t.pct} % sicher</span>
              </div>
              <div class="k-bar">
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
          <div class={`notice ${fc.onTrack === false ? 'notice--try' : 'notice--good'}`}>
            <Icon name={fc.onTrack === false ? 'hint' : 'check'} />
            <span>
              {fc.daysNeeded === 0
                ? 'Alles sicher. Kurze Wiederholungen halten es frisch.'
                : fc.onTrack === false
                  ? `Knapp: Es braucht noch etwa ${fc.daysNeeded} Übungstage, bis zum Test sind es ${fc.left}. Der Plan übt jetzt zuerst das Wichtigste.`
                  : `Auf Kurs. Mit ${fc.daysNeeded} weiteren Übungstagen ist alles sicher${fc.left != null ? `, ${daysBetween(fc.readyBy, sp.testDate!) >= 1 ? 'vor dem Test' : 'rechtzeitig'}` : ''}.`}
            </span>
          </div>
          <div class="row gap16 small wrap">
            <Button variant="ghost" onClick={() => setCards(true)}>
              Alle Karten ansehen
            </Button>
            <Button
              variant="ghost"
              onClick={() => setToast('Probetest wird gedruckt (kommt in M6).')}
            >
              Probetest drucken
            </Button>
          </div>
        </Card>

        <div class="stack gap16">
          <Card class="stack gap8">
            <h2 class="h2">Stolpersteine</h2>
            {trouble.length === 0 && <p class="muted">Noch keine.</p>}
            {trouble.map((t) => (
              <div key={t.unit} class="row between trouble">
                <span>
                  {unitName(t.unit)}
                  {t.typical && t.typical !== 'falsch' && (
                    <span class="muted"> – oft „{t.typical}“</span>
                  )}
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
      <p class="muted small row gap6">
        <Icon name="lock" size={16} /> Alles bleibt auf diesem iPad. Letzte Sicherung: vor 3 Tagen.
      </p>
      {cards && (
        <Dialog title={`Alle Karten: ${sp.pack.pack.title}`} onClose={() => setCards(false)}>
          <CardList pack={sp.pack} />
        </Dialog>
      )}
      {toast && <Toast onDone={() => setToast(null)}>{toast}</Toast>}
    </main>
  );
}

function CardList({
  pack,
  hidden,
  toggle,
}: {
  pack: Pack;
  hidden?: Set<string>;
  toggle?: (id: string) => void;
}) {
  const idx = SHELF.find((s) => s.pack.pack.id === pack.pack.id)?.idx;
  return (
    <div class="stack gap16">
      {pack.topics.map((t) => (
        <div key={t.id} class="stack gap6">
          <strong>{t.name}</strong>
          {pack.units
            .filter((u) => u.topic === t.id)
            .map((u) => (
              <div
                key={u.id}
                class={`row between gap12 cardrow ${hidden?.has(u.id) ? 'is-hidden' : ''}`}
              >
                <span>
                  {u.type === 'word' ? u.data.word : idx ? statement(u, idx) : u.statement || u.id}
                  {u.scope === 'bonus' && <Chip tone="plain">Bonus</Chip>}
                </span>
                {toggle && (
                  <button
                    type="button"
                    class="k-iconbtn small"
                    aria-label={hidden?.has(u.id) ? 'Wieder zeigen' : 'Ausblenden'}
                    onClick={() => toggle(u.id)}
                  >
                    <Icon name={hidden?.has(u.id) ? 'eyeOff' : 'eye'} size={18} />
                  </button>
                )}
              </div>
            ))}
        </div>
      ))}
    </div>
  );
}

const ADD_STEPS = ['Einfügen', 'Prüfen', 'Karten ansehen', 'Fertig'];

export function AddPack({ onClose }: { onClose: () => void }) {
  const [step, setStep] = useState(0);
  const [text, setText] = useState('');
  const [errors, setErrors] = useState<Issue[]>([]);
  const [repairs, setRepairs] = useState<string[]>([]);
  const [pack, setPack] = useState<Pack | null>(null);
  const [hidden, setHidden] = useState(new Set<string>());
  const [copied, setCopied] = useState(false);
  const [date, setDate] = useState('2026-12-10');
  const [kids, setKids] = useState<string[]>(['mia']);
  const checkIt = () => {
    const r = readPack(text);
    setRepairs(r.repairs);
    if (!r.ok) {
      setErrors([{ level: 'error', where: 'Text', message: r.error! }]);
      setStep(1);
      return;
    }
    const c = compile(r.value);
    setErrors(c.errors);
    setPack(c.errors.length ? null : c.pack);
    setStep(c.errors.length ? 1 : 2);
  };
  return (
    <main class="screen density-parent">
      <header class="row between wrap gap12">
        <div class="row gap12">
          <button type="button" class="k-iconbtn" aria-label="Zurück" onClick={onClose}>
            <Icon name="back" />
          </button>
          <h1 class="title">Lernpaket hinzufügen</h1>
        </div>
        <Stepper steps={ADD_STEPS} current={step} onPick={(i) => setStep(i)} />
      </header>

      {step === 0 && (
        <div class="grid2">
          <Card class="stack gap12">
            <h2 class="h2">Text aus dem KI-Chat einfügen</h2>
            <p class="muted small">
              Kopiere die ganze Antwort des Chats und füge sie hier ein. Den Rest erledigt die App.
            </p>
            <textarea
              class="k-textarea"
              aria-label="Antwort aus dem KI-Chat"
              value={text}
              onInput={(e) => setText((e.target as HTMLTextAreaElement).value)}
              placeholder="Hier einfügen …"
            />
            <div class="row gap8 wrap">
              <Button variant="secondary" onClick={() => setText(SAMPLE_BROKEN)}>
                Beispiel mit Fehlern
              </Button>
              <Button variant="secondary" onClick={() => setText(SAMPLE_GOOD)}>
                Beispiel ohne Fehler
              </Button>
              <span class="grow" />
              <Button disabled={!text.trim()} onClick={checkIt}>
                Prüfen
              </Button>
            </div>
          </Card>
          <Card class="stack gap12">
            <h2 class="h2">Oder eine Datei öffnen</h2>
            <p class="muted small">
              Eine .lernpaket-Datei aus dem Lern-Studio, per AirDrop oder E-Mail.
            </p>
            <Button variant="secondary" icon="upload">
              Datei auswählen
            </Button>
            <hr class="hr" />
            <h2 class="h2">Noch kein Lernpaket?</h2>
            <p class="muted small">
              Mach Fotos vom Arbeitsblatt und nutz das Lern-Studio oder die Anleitung für deinen
              KI-Chat.
            </p>
          </Card>
        </div>
      )}

      {step === 1 && (
        <Card class="stack gap12">
          <div class="notice notice--try">
            <Icon name="hint" />
            <span>
              Die App hat {errors.length} {errors.length === 1 ? 'Stelle' : 'Stellen'} gefunden, die
              der KI-Chat korrigieren muss.
            </span>
          </div>
          {repairs.length > 0 && (
            <p class="muted small">Schon automatisch erledigt: {repairs.join(' ')}</p>
          )}
          <ol class="errors">
            {errors.map((e, i) => (
              <li key={i}>
                <strong>{e.where}:</strong> {e.message}
              </li>
            ))}
          </ol>
          <p>
            So geht's weiter: Kopiere die Fix-Anfrage, füge sie im selben Chat ein und kopiere die
            neue Antwort wieder hierher.
          </p>
          <div class="row gap8 wrap">
            <Button
              icon="copy"
              onClick={() => {
                navigator.clipboard?.writeText(repairPrompt(errors)).catch(() => undefined);
                setCopied(true);
              }}
            >
              {copied ? 'Kopiert!' : 'Fix-Anfrage kopieren'}
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setText('');
                setStep(0);
              }}
            >
              Neue Antwort einfügen
            </Button>
          </div>
          <details>
            <summary class="small">Fix-Anfrage ansehen</summary>
            <pre class="pre">{repairPrompt(errors)}</pre>
          </details>
        </Card>
      )}

      {step === 2 && pack && (
        <Card class="stack gap12">
          <div class="notice notice--good">
            <Icon name="check" />
            <span>
              „{pack.pack.title}“ ist in Ordnung: {pack.units.length} Karten.{' '}
              {repairs.length > 0 && `(${repairs.join(' ')})`}
            </span>
          </div>
          <p>
            Lies die Karten einmal durch. Was nicht im Test vorkommt oder falsch ist, blendest du
            mit dem Auge aus.
          </p>
          <CardList
            pack={pack}
            hidden={hidden}
            toggle={(id) => {
              const n = new Set(hidden);
              if (n.has(id)) n.delete(id);
              else n.add(id);
              setHidden(n);
            }}
          />
          <div class="row end">
            <Button onClick={() => setStep(3)}>Karten passen</Button>
          </div>
        </Card>
      )}

      {step === 3 && pack && (
        <Card class="stack gap16">
          <label class="stack gap6">
            <span>Wann ist der Test?</span>
            <input
              type="date"
              class="k-input narrow"
              value={date}
              onInput={(e) => setDate((e.target as HTMLInputElement).value)}
            />
          </label>
          <fieldset class="stack gap6 plain">
            <legend>Für wen?</legend>
            {CHILDREN.map((c) => (
              <label key={c.id} class="row gap8">
                <input
                  type="checkbox"
                  checked={kids.includes(c.id)}
                  onChange={() =>
                    setKids(kids.includes(c.id) ? kids.filter((k) => k !== c.id) : [...kids, c.id])
                  }
                />
                {c.name}
              </label>
            ))}
          </fieldset>
          <div class="row end">
            <Button disabled={!kids.length} onClick={onClose}>
              Zum Regal hinzufügen
            </Button>
          </div>
        </Card>
      )}
    </main>
  );
}
