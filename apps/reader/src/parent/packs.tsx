/** "Lernpakete": the packs on this device, who learns them, test dates, cards; adding a pack. */
import { useRef, useState } from 'preact/hooks';
import {
  checkPrompt,
  index,
  readPack,
  repairPrompt,
  statement,
  validatePack,
  type Pack,
  type Unit,
} from '../../../../packages/core/src/index.ts';
import { Button, Card, Chip, Dialog, Icon, Stepper } from '../../../../packages/ui/src/index.ts';
import { today, useSnap, useStore } from '../context.ts';
import { progressKey, type ShelfEntry } from '../db.ts';
import { Avatar } from '../picture.tsx';
import { readInput, type ReadOutcome } from '../addpack.ts';
import { PrintScreen } from './print.tsx';
import { PromptBuilder, copyText } from './prompt.tsx';

export function Packs({ onToast }: { onToast: (t: string) => void }) {
  const snap = useSnap();
  const [adding, setAdding] = useState(false);
  const [printing, setPrinting] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const lib = library(snap, today(), query);
  const printEntry = snap.packs.find((p) => p.id === printing);
  if (printEntry)
    return <PrintScreen entry={printEntry} onBack={() => setPrinting(null)} onToast={onToast} />;
  if (adding)
    return (
      <AddPack
        onClose={(title) => {
          setAdding(false);
          if (title) onToast(`„${title}“ ist jetzt im Regal.`);
        }}
      />
    );
  return (
    <section class="stack gap16">
      <div class="row between wrap gap12">
        <h2 class="h2">
          {snap.packs.length ? `${snap.packs.length} Lernpakete` : 'Noch keine Lernpakete'}
        </h2>
        <Button icon="plus" onClick={() => setAdding(true)}>
          Lernpaket hinzufügen
        </Button>
      </div>
      {!snap.packs.length && (
        <Card class="stack gap8">
          <p>
            Ein Lernpaket entsteht aus dem Schulmaterial: mit dem Lern-Studio oder mit der Anleitung
            für deinen KI-Chat. Dann fügst du es hier ein.
          </p>
        </Card>
      )}
      {snap.packs.length >= 4 && (
        <input
          class="k-input"
          type="search"
          aria-label="Lernpakete suchen"
          placeholder="Suchen: Titel oder Fach"
          value={query}
          onInput={(e) => setQuery((e.target as HTMLInputElement).value)}
        />
      )}
      {lib.current.map((g) => (
        <div key={g.subject} class="stack gap12">
          <h3 class="libhead">{g.subject}</h3>
          {g.packs.map((e) => (
            <PackCard key={e.id} entry={e} onToast={onToast} onPrint={() => setPrinting(e.id)} />
          ))}
        </div>
      ))}
      {lib.archive.length > 0 && (
        <details class="stack gap12">
          <summary class="libhead">
            Archiv – Test vorbei ({lib.archive.reduce((n, g) => n + g.packs.length, 0)})
          </summary>
          {lib.archive.map((g) => (
            <div key={g.subject} class="stack gap12">
              <h3 class="libhead small">{g.subject}</h3>
              {g.packs.map((e) => (
                <PackCard
                  key={e.id}
                  entry={e}
                  onToast={onToast}
                  onPrint={() => setPrinting(e.id)}
                />
              ))}
            </div>
          ))}
        </details>
      )}
      {query && !lib.current.length && !lib.archive.length && (
        <p class="muted">Kein Lernpaket passt zu „{query}“.</p>
      )}
    </section>
  );
}

/**
 * The pack library: current packs and the archive (every child's test date has passed),
 * each grouped by subject, soonest test first.
 */
export function library(snap: ReturnType<typeof useSnap>, day: string, query: string) {
  const q = query.trim().toLowerCase();
  const dates = (e: ShelfEntry) =>
    e.kids.map((k) => snap.progress[progressKey(k, e.id)]?.examDate ?? null);
  const archived = (e: ShelfEntry) => {
    const d = dates(e);
    return d.length > 0 && d.every((x) => x != null && x < day);
  };
  const next = (e: ShelfEntry) =>
    dates(e)
      .filter((x): x is string => !!x && x >= day)
      .sort()[0] ?? '9999';
  const match = (e: ShelfEntry) =>
    !q ||
    e.pack.pack.title.toLowerCase().includes(q) ||
    (e.pack.pack.subject || '').toLowerCase().includes(q);
  const group = (list: ShelfEntry[]) => {
    const by = new Map<string, ShelfEntry[]>();
    for (const e of list) {
      const s = e.pack.pack.subject || 'Ohne Fach';
      by.set(s, [...(by.get(s) || []), e]);
    }
    return [...by.entries()]
      .sort(([a], [b]) =>
        a === 'Ohne Fach' ? 1 : b === 'Ohne Fach' ? -1 : a.localeCompare(b, 'de'),
      )
      .map(([subject, packs]) => ({
        subject,
        packs: packs.sort(
          (a, b) => next(a).localeCompare(next(b)) || b.added.localeCompare(a.added),
        ),
      }));
  };
  const shown = snap.packs.filter(match);
  return {
    current: group(shown.filter((e) => !archived(e))),
    archive: group(shown.filter(archived)),
  };
}

function PackCard({
  entry,
  onToast,
  onPrint,
}: {
  entry: ShelfEntry;
  onToast: (t: string) => void;
  onPrint: () => void;
}) {
  const snap = useSnap();
  const store = useStore();
  const [cards, setCards] = useState(false);
  const [remove, setRemove] = useState(false);
  const p = entry.pack;
  const shown = p.units.length - entry.hidden.length;
  return (
    <Card class="stack gap12">
      <div class="row between wrap gap12">
        <div class="stack gap4">
          <h3 class="h2">{p.pack.title}</h3>
          <span class="muted small">
            {p.pack.subject ? p.pack.subject + ' · ' : ''}
            {p.pack.subtitle ? p.pack.subtitle + ' · ' : ''}
            {shown} Karten{entry.hidden.length ? ` (${entry.hidden.length} ausgeblendet)` : ''}
            {p.pack.private && (
              <>
                {' · '}
                <Icon name="lock" size={14} /> privat, nur für die Familie
              </>
            )}
          </span>
        </div>
        <div class="row gap8 wrap">
          <Button variant="secondary" icon="print" onClick={onPrint}>
            Drucken
          </Button>
          <Button variant="secondary" icon="eye" onClick={() => setCards(true)}>
            Karten
          </Button>
          <Button variant="ghost" icon="trash" onClick={() => setRemove(true)}>
            Entfernen
          </Button>
        </div>
      </div>
      <div class="stack gap8">
        {snap.children.map((c) => {
          const on = entry.kids.includes(c.id);
          const date = snap.progress[progressKey(c.id, entry.id)]?.examDate ?? '';
          return (
            <div key={c.id} class="row gap12 wrap center-y kidrow">
              <label class="row gap8 center-y">
                <input
                  type="checkbox"
                  checked={on}
                  onChange={() =>
                    store.updatePack(entry.id, {
                      kids: on ? entry.kids.filter((k) => k !== c.id) : [...entry.kids, c.id],
                    })
                  }
                />
                <Avatar avatar={c.avatar} color={c.color} size={28} />
                {c.name} lernt es
              </label>
              {on && (
                <label class="row gap8 center-y small">
                  Test am
                  <input
                    type="date"
                    class="k-input narrow"
                    value={date}
                    min={today()}
                    onChange={(e) =>
                      store.setTestDate(
                        c.id,
                        entry.id,
                        (e.target as HTMLInputElement).value || null,
                      )
                    }
                  />
                </label>
              )}
            </div>
          );
        })}
      </div>
      {cards && (
        <Dialog title={`Karten: ${p.pack.title}`} onClose={() => setCards(false)}>
          <p class="muted small">Was nicht im Test vorkommt, blendest du mit dem Auge aus.</p>
          <CardList
            pack={p}
            hidden={new Set(entry.hidden)}
            toggle={(id) =>
              store.updatePack(entry.id, {
                hidden: entry.hidden.includes(id)
                  ? entry.hidden.filter((h) => h !== id)
                  : [...entry.hidden, id],
              })
            }
          />
        </Dialog>
      )}
      {remove && (
        <Dialog title="Lernpaket entfernen?" onClose={() => setRemove(false)}>
          <p>
            „{p.pack.title}“ und der Fortschritt aller Kinder darin werden von diesem Gerät
            gelöscht. Eine Familien-Sicherung behält ihn.
          </p>
          <div class="row end gap8">
            <Button variant="ghost" onClick={() => setRemove(false)}>
              Abbrechen
            </Button>
            <Button
              icon="trash"
              onClick={() => {
                store.removePack(entry.id);
                setRemove(false);
                onToast(`„${p.pack.title}“ wurde entfernt.`);
              }}
            >
              Entfernen
            </Button>
          </div>
        </Dialog>
      )}
    </Card>
  );
}

const cardText = (u: Unit, pack: Pack) => {
  const idx = index(pack);
  return statement(u, idx);
};

export function CardList({
  pack,
  hidden,
  toggle,
  edit,
}: {
  pack: Pack;
  hidden?: Set<string>;
  toggle?: (id: string) => void;
  edit?: (id: string) => void;
}) {
  return (
    <div class="stack gap16">
      {pack.topics.map((t) => {
        const us = pack.units.filter((u) => u.topic === t.id);
        if (!us.length) return null;
        return (
          <div key={t.id} class="stack gap6">
            <strong>
              {t.name} ({us.length})
            </strong>
            {us.map((u) => {
              const off = hidden?.has(u.id);
              return (
                <div key={u.id} class={`row between gap12 cardrow ${off ? 'is-hidden' : ''}`}>
                  <span>
                    {cardText(u, pack)}
                    {u.scope === 'bonus' && (
                      <>
                        {' '}
                        <Chip tone="plain">Bonus</Chip>
                      </>
                    )}
                  </span>
                  <span class="row gap4">
                    {edit && (
                      <button
                        type="button"
                        class="k-iconbtn small"
                        aria-label="Tippfehler ausbessern"
                        onClick={() => edit(u.id)}
                      >
                        <Icon name="pen" size={18} />
                      </button>
                    )}
                    {toggle && (
                      <button
                        type="button"
                        class="k-iconbtn small"
                        aria-label={off ? 'Wieder zeigen' : 'Ausblenden'}
                        aria-pressed={off}
                        onClick={() => toggle(u.id)}
                      >
                        <Icon name={off ? 'eyeOff' : 'eye'} size={18} />
                      </button>
                    )}
                  </span>
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

const ADD_STEPS = ['Einfügen', 'Prüfen', 'Karten', 'Für wen?'];

function AddPack({ onClose }: { onClose: (title?: string) => void }) {
  const snap = useSnap();
  const store = useStore();
  const [step, setStep] = useState(0);
  const [text, setText] = useState('');
  const [out, setOut] = useState<ReadOutcome | null>(null);
  const [pack, setPack] = useState<Pack | null>(null);
  const [hidden, setHidden] = useState(new Set<string>());
  const [copied, setCopied] = useState(false);
  const [date, setDate] = useState('');
  const [kids, setKids] = useState<string[]>(
    snap.children.length === 1 ? [snap.children[0].id] : [],
  );
  const [editing, setEditing] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);
  const [builder, setBuilder] = useState(false);
  const [checkCopied, setCheckCopied] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const run = (t: string) => {
    const o = readInput(t, today());
    setOut(o);
    setPack(o.pack);
    // a test date written in the pack is suggested; the parent can still change it
    const d = o.pack?.pack.examDate;
    setDate(d && d >= today() ? d : '');
    setHidden(new Set());
    setCopied(false);
    setStep(o.pack ? 2 : 1);
  };
  const openFile = async (f: File | undefined) => {
    if (!f) return;
    if (f.size > 8 * 1024 * 1024) {
      setOut({
        pack: null,
        errors: [
          {
            level: 'error',
            where: 'Datei',
            message: 'Die Datei ist größer als 8 MB. Ein Lernpaket ist viel kleiner.',
          },
        ],
        warnings: [],
        repairs: [],
        grammar: null,
        file: true,
      });
      setStep(1);
      return;
    }
    const t = await f.text();
    setText(t);
    run(t);
  };
  const existing = pack ? snap.packs.find((p) => p.id === pack.pack.id) : null;

  return (
    <section class="stack gap16">
      <div class="row between wrap gap12">
        <div class="row gap12 center-y">
          <button
            type="button"
            class="k-iconbtn"
            aria-label="Zurück zu den Lernpaketen"
            onClick={() => onClose()}
          >
            <Icon name="back" />
          </button>
          <h2 class="h2">Lernpaket hinzufügen</h2>
        </div>
        <Stepper steps={ADD_STEPS} current={step} onPick={(i) => i < step && setStep(i)} />
      </div>

      {step === 0 && builder && (
        <PromptBuilder
          onBack={() => setBuilder(false)}
          onPaste={() => {
            setBuilder(false);
            setTimeout(
              () => document.querySelector<HTMLTextAreaElement>('.k-textarea')?.focus(),
              50,
            );
          }}
        />
      )}

      {step === 0 && !builder && (
        <Card class="row between wrap gap12 center-y howto">
          <span class="stack gap4">
            <strong>Noch kein Lernpaket?</strong>
            <span class="muted small">
              So machst du eins aus Arbeitsblättern – mit ChatGPT, Gemini, Claude oder einem anderen
              KI-Chat.
            </span>
          </span>
          <Button icon="sparkle" onClick={() => setBuilder(true)}>
            Anleitung für den KI-Chat
          </Button>
        </Card>
      )}

      {step === 0 && !builder && (
        <div class="grid2">
          <Card class="stack gap12">
            <h3 class="h2">Antwort aus dem KI-Chat einfügen</h3>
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
            <div class="row end">
              <Button disabled={!text.trim()} onClick={() => run(text)}>
                Prüfen
              </Button>
            </div>
          </Card>
          <Card
            class={`stack gap12 drop ${drag ? 'is-drag' : ''}`}
            onDragOver={(e: DragEvent) => {
              e.preventDefault();
              setDrag(true);
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e: DragEvent) => {
              e.preventDefault();
              setDrag(false);
              openFile(e.dataTransfer?.files?.[0]);
            }}
          >
            <h3 class="h2">Oder eine Datei öffnen</h3>
            <p class="muted small">
              Eine .lernpaket-Datei aus dem Lern-Studio, per AirDrop oder E-Mail. Am Computer kannst
              du sie auch hierher ziehen.
            </p>
            <input
              ref={fileRef}
              type="file"
              accept=".lernpaket,.json,.txt,application/json,text/plain"
              class="sr-only"
              aria-label="Lernpaket-Datei auswählen"
              onChange={(e) => openFile((e.target as HTMLInputElement).files?.[0])}
            />
            <div>
              <Button variant="secondary" icon="upload" onClick={() => fileRef.current?.click()}>
                Datei auswählen
              </Button>
            </div>
          </Card>
        </div>
      )}

      {step === 1 && out && (
        <Card class="stack gap12">
          <div class="notice notice--try">
            <Icon name="hint" />
            <span>
              Die App hat {out.errors.length} {out.errors.length === 1 ? 'Stelle' : 'Stellen'}{' '}
              gefunden,
              {out.file
                ? ' die verhindern, dass die Datei geladen wird.'
                : ' die der KI-Chat korrigieren muss.'}
            </span>
          </div>
          {out.repairs.length > 0 && (
            <p class="muted small">Schon automatisch erledigt: {out.repairs.join(' ')}</p>
          )}
          <ol class="errors">
            {out.errors.map((e, i) => (
              <li key={i}>
                <strong>{e.where}:</strong> {e.message}
              </li>
            ))}
          </ol>
          {out.file ? (
            <p>Lass die Datei im Lern-Studio neu erstellen oder öffne eine andere.</p>
          ) : (
            <>
              <p>
                So geht's weiter: Kopiere die Fix-Anfrage, füge sie im selben Chat ein und kopiere
                die neue Antwort wieder hierher.
              </p>
              <div class="row gap8 wrap">
                <Button
                  icon="copy"
                  onClick={() => {
                    navigator.clipboard?.writeText(repairPrompt(out.errors)).then(
                      () => setCopied(true),
                      () => setCopied(false),
                    );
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
                <pre class="pre">{repairPrompt(out.errors)}</pre>
              </details>
            </>
          )}
        </Card>
      )}

      {step === 2 && pack && out && (
        <Card class="stack gap12">
          <div class="notice notice--good">
            <Icon name="check" />
            <span>
              „{pack.pack.title}“ ist in Ordnung: {pack.units.length} Karten
              {(() => {
                const n = pack.topics.reduce((k, t) => k + (t.paper?.length ?? 0), 0);
                return n
                  ? ` und ${n} ${n === 1 ? 'Papieraufgabe' : 'Papieraufgaben'} zum Ausdrucken`
                  : '';
              })()}
              .{out.repairs.length > 0 && ` (${out.repairs.join(' ')})`}
            </span>
          </div>
          {out.grammar && (
            <div class="notice">
              <Icon name="pen" />
              <span>
                {out.grammar} Passt das zum Arbeitsblatt? Wenn nicht, lass das Paket im Chat
                korrigieren.
              </span>
            </div>
          )}
          {!out.file && (
            <details class="stack gap8">
              <summary class="small">Zweite Prüfung durch einen anderen Chat (empfohlen)</summary>
              <p class="muted small">
                Öffne einen neuen Chat, füge die Prüf-Anleitung ein und häng dieselben Fotos an. Der
                Chat vergleicht jede Karte mit dem Material und gibt ein verbessertes Paket zurück –
                das fügst du dann hier ein.
              </p>
              <div class="row gap8 wrap">
                <Button
                  variant="secondary"
                  icon="copy"
                  onClick={async () => {
                    const r = readPack(text);
                    setCheckCopied(
                      await copyText(checkPrompt(r.ok ? JSON.stringify(r.value, null, 1) : text)),
                    );
                  }}
                >
                  {checkCopied ? 'Kopiert!' : 'Prüf-Anleitung kopieren'}
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => {
                    setText('');
                    setStep(0);
                  }}
                >
                  Verbesserte Antwort einfügen
                </Button>
              </div>
            </details>
          )}
          {out.warnings.length > 0 && (
            <details>
              <summary class="small">
                {out.warnings.length} {out.warnings.length === 1 ? 'Hinweis' : 'Hinweise'} zum Paket
              </summary>
              <ul class="errors">
                {out.warnings.map((w, i) => (
                  <li key={i}>
                    <strong>{w.where}:</strong> {w.message}
                  </li>
                ))}
              </ul>
            </details>
          )}
          {existing && (
            <p class="notice notice--try">
              <Icon name="refresh" /> Dieses Lernpaket ist schon im Regal. Es wird durch die neue
              Fassung ersetzt; der Fortschritt bleibt.
            </p>
          )}
          <p>
            Lies die Karten einmal durch. Was nicht im Test vorkommt, blendest du mit dem Auge aus;
            Tippfehler besserst du mit dem Stift aus.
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
            edit={setEditing}
          />
          <div class="row end">
            <Button onClick={() => setStep(3)}>Karten passen</Button>
          </div>
          {editing && (
            <EditCard
              pack={pack}
              id={editing}
              onClose={(next) => {
                if (next) setPack(next);
                setEditing(null);
              }}
            />
          )}
        </Card>
      )}

      {step === 3 && pack && (
        <Card class="stack gap16">
          <fieldset class="stack gap8 plain">
            <legend class="h2">Wer lernt es?</legend>
            {snap.children.map((c) => (
              <label key={c.id} class="row gap8 center-y">
                <input
                  type="checkbox"
                  checked={kids.includes(c.id)}
                  onChange={() =>
                    setKids(kids.includes(c.id) ? kids.filter((k) => k !== c.id) : [...kids, c.id])
                  }
                />
                <Avatar avatar={c.avatar} color={c.color} size={32} />
                {c.name}
              </label>
            ))}
          </fieldset>
          <label class="stack gap6">
            <span>Wann ist der Test? (Wenn es keinen gibt, leer lassen.)</span>
            <input
              type="date"
              class="k-input narrow"
              value={date}
              min={today()}
              onInput={(e) => setDate((e.target as HTMLInputElement).value)}
            />
          </label>
          <div class="row end">
            <Button
              icon="check"
              disabled={!kids.length}
              onClick={() => {
                store.addPack(pack, kids, date || null, [...hidden]);
                onClose(pack.pack.title);
              }}
            >
              Ins Regal stellen
            </Button>
          </div>
        </Card>
      )}
    </section>
  );
}

/** Fixes a typo in a card: the word of a Lernwort, or the sentence and answer of a fact. */
function EditCard({
  pack,
  id,
  onClose,
}: {
  pack: Pack;
  id: string;
  onClose: (next?: Pack) => void;
}) {
  const u = pack.units.find((x) => x.id === id)!;
  const isWord = u.type === 'word';
  const [main, setMain] = useState<string>(isWord ? u.data.word : cardText(u, pack));
  const [answer, setAnswer] = useState<string>(
    typeof u.data.answer === 'string' ? u.data.answer : '',
  );
  const [error, setError] = useState<string | null>(null);
  return (
    <Dialog title="Tippfehler ausbessern" onClose={() => onClose()}>
      <label class="stack gap6">
        <span>{isWord ? 'Lernwort' : 'Satz auf der Karte'}</span>
        <input
          class="k-input"
          value={main}
          onInput={(e) => setMain((e.target as HTMLInputElement).value)}
        />
      </label>
      {!isWord && typeof u.data.answer === 'string' && (
        <label class="stack gap6">
          <span>Antwort</span>
          <input
            class="k-input"
            value={answer}
            onInput={(e) => setAnswer((e.target as HTMLInputElement).value)}
          />
        </label>
      )}
      {error && <p class="notice notice--try">{error}</p>}
      <div class="row end gap8">
        <Button variant="ghost" onClick={() => onClose()}>
          Abbrechen
        </Button>
        <Button
          icon="check"
          onClick={() => {
            const next: Pack = structuredClone(pack);
            const n = next.units.find((x) => x.id === id)!;
            if (!main.trim()) return setError('Das Feld darf nicht leer sein.');
            if (isWord) n.data.word = main.trim();
            else {
              n.statement = main.trim();
              if (typeof n.data.answer === 'string' && answer.trim()) n.data.answer = answer.trim();
            }
            const problems = validatePack(next);
            if (problems.length) return setError(problems[0]);
            onClose(next);
          }}
        >
          Übernehmen
        </Button>
      </div>
    </Dialog>
  );
}
