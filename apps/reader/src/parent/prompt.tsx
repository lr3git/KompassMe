/** "Anleitung für den KI-Chat": the prompt builder. The parent never edits a long prompt by hand. */
import { useState } from 'preact/hooks';
import {
  KIND_LABELS,
  PROMPT_VERSION,
  assistantInstructions,
  assistantSetup,
  makePrompt,
  type BandId,
  type PackKind,
  type PromptOptions,
} from '../../../../packages/core/src/index.ts';
import { Button, Card, Icon } from '../../../../packages/ui/src/index.ts';
import { saveFile } from '../backup.ts';
import { BAND_CHOICES } from '../child/profile.tsx';
import { today, useSnap } from '../context.ts';

const SUBJECTS = [
  'Sachunterricht',
  'Deutsch',
  'Mathematik',
  'Englisch',
  'Biologie',
  'Geschichte',
  'Geographie',
  'Physik',
];

/** Copies text; falls back to selecting it when the clipboard is not allowed. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const t = document.createElement('textarea');
    t.value = text;
    t.setAttribute('readonly', '');
    t.style.position = 'fixed';
    t.style.opacity = '0';
    document.body.appendChild(t);
    t.select();
    let ok: boolean;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    t.remove();
    return ok;
  }
}

export function PromptBuilder({ onPaste, onBack }: { onPaste: () => void; onBack: () => void }) {
  const snap = useSnap();
  const [kind, setKind] = useState<PackKind>('wissen');
  const [band, setBand] = useState<BandId>(snap.children[0]?.band ?? '8-9');
  const [grade, setGrade] = useState('');
  const [subject, setSubject] = useState('');
  const [title, setTitle] = useState('');
  const [pages, setPages] = useState('');
  const [examDate, setExamDate] = useState('');
  const [copied, setCopied] = useState<string | null>(null);
  const opts: PromptOptions = {
    kind,
    band,
    grade: grade.trim() || undefined,
    subject: subject.trim() || undefined,
    title: title.trim() || undefined,
    pages: Number(pages) > 0 ? Math.min(30, Math.round(Number(pages))) : undefined,
    examDate: examDate || null,
  };
  const prompt = makePrompt(opts);
  const copy = async (what: string, text: string) => {
    const ok = await copyText(text);
    setCopied(ok ? what : 'fehler');
  };

  return (
    <section class="stack gap16">
      <div class="row gap12 center-y">
        <button type="button" class="k-iconbtn" aria-label="Zurück" onClick={onBack}>
          <Icon name="back" />
        </button>
        <h2 class="h2">Anleitung für den KI-Chat</h2>
      </div>
      <p class="muted">
        Damit machst du aus Arbeitsblättern oder Buchseiten ein Lernpaket – mit dem KI-Chat, den du
        schon nutzt (ChatGPT, Gemini, Claude, Copilot …). Ein paar Angaben, dann kopierst du die
        fertige Anleitung.
      </p>
      <div class="grid2 printgrid">
        <Card class="stack gap12">
          <fieldset class="stack gap8 plain">
            <legend class="h2 small-h">Was steht im Material?</legend>
            <div class="tiles tiles--2">
              {(Object.keys(KIND_LABELS) as PackKind[]).map((k) => (
                <label key={k} class={`k-tile ${kind === k ? 'k-tile--chosen' : 'k-tile--idle'}`}>
                  <input
                    type="radio"
                    name="kind"
                    class="sr-only"
                    checked={kind === k}
                    onChange={() => setKind(k)}
                  />
                  {KIND_LABELS[k]}
                </label>
              ))}
            </div>
          </fieldset>
          <label class="stack gap6">
            <span>Alter des Kindes</span>
            <select
              class="k-input"
              value={band}
              onChange={(e) => setBand((e.target as HTMLSelectElement).value as BandId)}
            >
              {BAND_CHOICES.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.label} Jahre ({b.note})
                </option>
              ))}
            </select>
          </label>
          <div class="row gap12 wrap">
            <label class="stack gap6 grow">
              <span>Fach</span>
              <input
                class="k-input"
                list="faecher"
                value={subject}
                placeholder="z. B. Sachunterricht"
                onInput={(e) => setSubject((e.target as HTMLInputElement).value)}
              />
              <datalist id="faecher">
                {SUBJECTS.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            </label>
            <label class="stack gap6 grow">
              <span>Klasse (freiwillig)</span>
              <input
                class="k-input"
                value={grade}
                placeholder="z. B. 3. Klasse Volksschule"
                onInput={(e) => setGrade((e.target as HTMLInputElement).value)}
              />
            </label>
          </div>
          <label class="stack gap6">
            <span>Thema (freiwillig)</span>
            <input
              class="k-input"
              value={title}
              placeholder="z. B. Der Igel"
              onInput={(e) => setTitle((e.target as HTMLInputElement).value)}
            />
          </label>
          <div class="row gap12 wrap">
            <label class="stack gap6">
              <span>Wie viele Seiten/Fotos?</span>
              <input
                class="k-input narrow"
                type="number"
                min={1}
                max={30}
                inputMode="numeric"
                value={pages}
                onInput={(e) => setPages((e.target as HTMLInputElement).value)}
              />
            </label>
            <label class="stack gap6">
              <span>Testtermin (freiwillig)</span>
              <input
                class="k-input narrow"
                type="date"
                min={today()}
                value={examDate}
                onInput={(e) => setExamDate((e.target as HTMLInputElement).value)}
              />
            </label>
          </div>
        </Card>
        <div class="stack gap12">
          <Card class="stack gap12">
            <ol class="steps">
              <li>
                <strong>Anleitung kopieren.</strong>
                <div class="row gap8 wrap" style={{ marginTop: 6 }}>
                  <Button icon="copy" onClick={() => copy('anleitung', prompt)}>
                    {copied === 'anleitung' ? 'Kopiert!' : 'Anleitung kopieren'}
                  </Button>
                </div>
              </li>
              <li>
                <strong>Neuen Chat öffnen,</strong> die Anleitung einfügen, die Fotos oder das PDF
                anhängen und senden. Fotos gerade und hell, eine Seite pro Foto.
              </li>
              <li>
                <strong>Die ganze Antwort kopieren</strong> und hier einfügen.
                <div class="row gap8 wrap" style={{ marginTop: 6 }}>
                  <Button variant="secondary" icon="next" onClick={onPaste}>
                    Antwort einfügen
                  </Button>
                </div>
              </li>
            </ol>
            {copied === 'fehler' && (
              <p class="notice notice--try">
                Kopieren hat nicht geklappt. Öffne „Anleitung ansehen“, markiere den Text und
                kopiere ihn von Hand.
              </p>
            )}
            <details>
              <summary class="small">
                Anleitung ansehen ({prompt.length.toLocaleString('de-AT')} Zeichen)
              </summary>
              <pre class="pre" data-testid="prompt-text">
                {prompt}
              </pre>
            </details>
          </Card>
          <details class="k-card stack gap8">
            <summary>
              <strong>Für öfter: einen KompassMe-Helfer einrichten</strong>
            </summary>
            <p class="muted small">
              Einmal als eigenes GPT, Gem oder Claude-Projekt speichern – danach schickst du nur
              noch die Fotos. Anleitungs-Version {PROMPT_VERSION}.
            </p>
            <div class="row gap8 wrap">
              <Button
                variant="secondary"
                icon="copy"
                onClick={() => copy('helfer', assistantInstructions())}
              >
                {copied === 'helfer' ? 'Kopiert!' : 'Helfer-Anweisungen kopieren'}
              </Button>
              <Button
                variant="secondary"
                icon="download"
                onClick={() =>
                  saveFile(
                    'KompassMe-Anleitung.md',
                    makePrompt({ kind: 'gemischt', band }),
                    'text/markdown',
                  )
                }
              >
                KompassMe-Anleitung als Datei
              </Button>
            </div>
            <pre class="pre small">{assistantSetup()}</pre>
          </details>
        </div>
      </div>
    </section>
  );
}
