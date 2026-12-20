/** "Drucken": pick sheets for a pack and a child, preview, print; enter paper results later. */
import { createPortal } from 'preact/compat';
import { useEffect, useMemo, useState } from 'preact/hooks';
import {
  buildSheet,
  index,
  rng,
  sheetChoices,
  type Sheet,
  type SheetKind,
} from '../../../../packages/core/src/index.ts';
import { Button, Card, Dialog, Icon } from '../../../../packages/ui/src/index.ts';
import { now, today, useSnap, useStore } from '../context.ts';
import { progressKey, type PrintedSheet, type ShelfEntry } from '../db.ts';
import { Avatar } from '../picture.tsx';
import { SheetView } from '../print/sheet.tsx';

export function PrintScreen({
  entry,
  onBack,
  onToast,
}: {
  entry: ShelfEntry;
  onBack: () => void;
  onToast: (t: string) => void;
}) {
  const snap = useSnap();
  const store = useStore();
  const day = today();
  const kids = snap.children.filter((c) => entry.kids.includes(c.id));
  const [childId, setChildId] = useState<string | null>(kids[0]?.id ?? null);
  const idx = useMemo(
    () => (childId ? store.idx(childId, entry) : index(entry.pack)),
    [childId, entry, snap.children],
  );
  const progress = childId ? snap.progress[progressKey(childId, entry.id)] : undefined;
  const choices = sheetChoices(idx, progress, day);
  const [picked, setPicked] = useState<SheetKind[]>(() =>
    choices
      .filter((c) => !c.personal)
      .slice(0, 1)
      .map((c) => c.kind),
  );
  const [answers, setAnswers] = useState(false);
  const [seed, setSeed] = useState(() => Date.now() % 100000);
  const sheets: Sheet[] = useMemo(
    () =>
      picked
        .filter((k) => choices.some((c) => c.kind === k))
        .map((k, i) =>
          buildSheet(k, idx, rng(seed + i * 7919), {
            progress: structuredClone(progress),
            today: day,
          }),
        ),
    [picked.join(), seed, idx, childId],
  );
  const [printing, setPrinting] = useState(false);
  const [preview, setPreview] = useState(0);
  const [results, setResults] = useState<PrintedSheet | null>(null);
  const child = kids.find((c) => c.id === childId);

  useEffect(() => {
    if (!printing) return;
    const done = () => setPrinting(false);
    addEventListener('afterprint', done);
    const t = setTimeout(() => {
      try {
        print();
      } finally {
        // Safari may not send afterprint; the print root is harmless on screen anyway
        setTimeout(done, 1500);
      }
    }, 300);
    return () => {
      clearTimeout(t);
      removeEventListener('afterprint', done);
    };
  }, [printing]);

  const doPrint = () => {
    for (const s of sheets) {
      const items = s.items
        .filter((i) => i.n != null && i.unit && i.level)
        .map((i) => ({
          n: i.n!,
          unit: i.unit!,
          level: i.level!,
          prompt: i.prompt || i.display || '',
          answer: i.answer,
        }));
      if (items.length && childId)
        store.addPrinted({
          packId: entry.id,
          childId,
          title: s.title,
          made: now().toISOString(),
          items,
        });
    }
    setPrinting(true);
  };

  const recent = (snap.meta.printed || []).filter((x) => x.packId === entry.id);
  const shown = sheets[Math.min(preview, sheets.length - 1)];

  return (
    <section class="stack gap16">
      <div class="row gap12 center-y">
        <button
          type="button"
          class="k-iconbtn"
          aria-label="Zurück zu den Lernpaketen"
          onClick={onBack}
        >
          <Icon name="back" />
        </button>
        <h2 class="h2">Drucken: {entry.pack.pack.title}</h2>
      </div>

      <div class="grid2 printgrid">
        <div class="stack gap16">
          {kids.length > 1 && (
            <Card class="stack gap8">
              <strong>Für wen?</strong>
              <div class="row gap8 wrap" role="radiogroup" aria-label="Kind">
                {kids.map((c) => (
                  <button
                    type="button"
                    key={c.id}
                    role="radio"
                    aria-checked={c.id === childId}
                    class={`seg seg--kid ${c.id === childId ? 'is-on' : ''}`}
                    onClick={() => setChildId(c.id)}
                  >
                    <Avatar avatar={c.avatar} color={c.color} size={28} />
                    {c.name}
                  </button>
                ))}
              </div>
            </Card>
          )}
          <Card class="stack gap8">
            <strong>Welche Blätter?</strong>
            {choices.map((c) => (
              <label key={c.kind} class="row gap10 center-y sheetpick">
                <input
                  type="checkbox"
                  checked={picked.includes(c.kind)}
                  onChange={() =>
                    setPicked(
                      picked.includes(c.kind)
                        ? picked.filter((k) => k !== c.kind)
                        : [...picked, c.kind],
                    )
                  }
                />
                <span class="stack">
                  <span>{c.title}</span>
                  <span class="muted small">
                    {c.note}
                    {c.personal && child ? ` · für ${child.name}` : ''}
                  </span>
                </span>
              </label>
            ))}
            <label class="row gap10 center-y sheetpick">
              <input type="checkbox" checked={answers} onChange={() => setAnswers(!answers)} />
              <span>Lösungsblatt mitdrucken (für Eltern)</span>
            </label>
          </Card>
          <div class="row gap8 wrap">
            <Button icon="print" disabled={!sheets.length} onClick={doPrint}>
              Drucken
            </Button>
            <Button
              variant="secondary"
              icon="refresh"
              disabled={!sheets.length}
              onClick={() => setSeed(seed + 1)}
            >
              Neue Aufgaben
            </Button>
          </div>
          <p class="muted small">
            Am iPad öffnet sich das Drucken-Fenster: Drucker wählen (AirPrint) oder über „Teilen“
            als PDF sichern.
          </p>
          {recent.length > 0 && (
            <Card class="stack gap8">
              <strong>Ergebnisse eintragen (freiwillig)</strong>
              <p class="muted small">
                Wenn du ein Blatt kontrolliert hast, kannst du hier ankreuzen, was richtig war. Dann
                zählt es im Lernplan. Wenn nicht, passiert nichts.
              </p>
              {recent.map((r) => (
                <div key={r.id} class="row between wrap gap8">
                  <span>
                    {r.title}
                    <span class="muted small">
                      {' '}
                      · {snap.children.find((c) => c.id === r.childId)?.name} ·{' '}
                      {new Date(r.made).toLocaleDateString('de-AT', {
                        day: 'numeric',
                        month: 'short',
                      })}
                    </span>
                  </span>
                  <span class="row gap4">
                    <Button variant="secondary" onClick={() => setResults(r)}>
                      Eintragen
                    </Button>
                    <button
                      type="button"
                      class="k-iconbtn small"
                      aria-label={`${r.title} vergessen`}
                      onClick={() => store.dropPrinted(r.id)}
                    >
                      <Icon name="close" size={18} />
                    </button>
                  </span>
                </div>
              ))}
            </Card>
          )}
        </div>
        <div class="stack gap8">
          <div class="row between center-y">
            <strong>Vorschau</strong>
            {sheets.length > 1 && (
              <div class="row gap4">
                {sheets.map((s, i) => (
                  <button
                    type="button"
                    key={s.kind}
                    class={`seg ${i === preview ? 'is-on' : ''}`}
                    onClick={() => setPreview(i)}
                  >
                    {i + 1}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div class="preview" aria-label="Vorschau des Blatts">
            {shown ? (
              <div class="preview__page">
                <SheetView sheet={shown} pack={entry.pack} answers={answers} />
              </div>
            ) : (
              <p class="muted">Wähle ein Blatt aus.</p>
            )}
          </div>
        </div>
      </div>

      {printing &&
        createPortal(
          <div id="print-root">
            {sheets.map((s) => (
              <SheetView key={s.kind} sheet={s} pack={entry.pack} answers={answers} />
            ))}
          </div>,
          document.body,
        )}

      {results && (
        <ResultsDialog
          sheet={results}
          onClose={(n) => {
            setResults(null);
            if (n != null) onToast(n ? `${n} Ergebnisse eingetragen.` : 'Nichts eingetragen.');
          }}
        />
      )}
    </section>
  );
}

function ResultsDialog({ sheet, onClose }: { sheet: PrintedSheet; onClose: (n?: number) => void }) {
  const store = useStore();
  const [marks, setMarks] = useState<Record<number, boolean>>({});
  return (
    <Dialog title={`Ergebnis: ${sheet.title}`} onClose={() => onClose()}>
      <p class="muted small">Tipp auf ✓ oder ✗. Was du nicht ankreuzt, zählt nicht.</p>
      <div class="stack gap6 results">
        {sheet.items.map((it) => (
          <div key={it.n} class="row between gap8 center-y">
            <span class="small">
              <strong>{it.n}.</strong> {it.prompt} <span class="muted">({it.answer})</span>
            </span>
            <span class="row gap4">
              <button
                type="button"
                class={`mark ${marks[it.n] === true ? 'is-ok' : ''}`}
                aria-pressed={marks[it.n] === true}
                aria-label={`Aufgabe ${it.n} richtig`}
                onClick={() => setMarks({ ...marks, [it.n]: true })}
              >
                ✓
              </button>
              <button
                type="button"
                class={`mark ${marks[it.n] === false ? 'is-no' : ''}`}
                aria-pressed={marks[it.n] === false}
                aria-label={`Aufgabe ${it.n} falsch`}
                onClick={() => setMarks({ ...marks, [it.n]: false })}
              >
                ✗
              </button>
            </span>
          </div>
        ))}
      </div>
      <div class="row end gap8">
        <Button variant="ghost" onClick={() => onClose()}>
          Abbrechen
        </Button>
        <Button icon="check" onClick={() => onClose(store.enterResults(sheet.id, marks, now()))}>
          Eintragen
        </Button>
      </div>
    </Dialog>
  );
}
