/** Lern-Studio prototype: the six steps with sample pages, cards and crops (all invented). */
import { useEffect, useState } from 'preact/hooks';
import { genQuestion, index, rng } from '../../../packages/core/src/index.ts';
import {
  Button,
  Card,
  Chip,
  Dialog,
  Icon,
  Stepper,
  Toast,
} from '../../../packages/ui/src/index.ts';
import { SHELF } from './data.ts';

const STEPS = ['Material', 'Zum Test', 'Lesen', 'Prüfen', 'Kontrolle', 'Fertig'];

/** An invented worksheet, drawn here, so no real school material is ever shown. */
const PAGE = (
  n: number,
) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 594"><rect width="420" height="594" fill="#fffdf8"/>
<text x="28" y="50" font-family="sans-serif" font-size="22" font-weight="700" fill="#22313F">${n === 1 ? 'Unser Sonnensystem' : 'Erde und Mond'}</text>
<text x="28" y="74" font-family="sans-serif" font-size="12" fill="#5B6672">Arbeitsblatt ${n} (Beispiel)</text>
${[0, 1, 2, 3, 4].map((i) => `<rect x="28" y="${100 + i * 22}" width="${330 - (i % 3) * 40}" height="9" rx="4" fill="#D8DEE3"/>`).join('')}
${n === 1 ? '<circle cx="70" cy="300" r="34" fill="#F2B705"/><circle cx="140" cy="300" r="8" fill="#9AA0A6"/><circle cx="175" cy="300" r="12" fill="#E8C27A"/><circle cx="215" cy="300" r="13" fill="#3A7BD5"/><circle cx="252" cy="300" r="10" fill="#C1440E"/><circle cx="310" cy="300" r="26" fill="#D9A066"/><circle cx="375" cy="300" r="20" fill="#E3C77C"/><ellipse cx="375" cy="300" rx="34" ry="7" fill="none" stroke="#C9A94F" stroke-width="3"/>' : '<rect x="28" y="230" width="364" height="110" rx="10" fill="#1B2B3A"/><circle cx="90" cy="285" r="30" fill="#F3E7A6"/><path d="M190 255a30 30 0 0 1 0 60Z" fill="#F3E7A6"/><circle cx="290" cy="285" r="30" fill="none" stroke="#5B6B7A" stroke-dasharray="4 5"/><path d="M350 255a30 30 0 0 0 0 60Z" fill="#F3E7A6"/>'}
${[0, 1, 2, 3].map((i) => `<rect x="28" y="${380 + i * 22}" width="${300 - (i % 2) * 70}" height="9" rx="4" fill="#D8DEE3"/>`).join('')}
<text x="28" y="540" font-family="Comic Sans MS, cursive" font-size="16" fill="#2A5C8F">Name: ________</text></svg>`;
const pageSrc = (n: number) => 'data:image/svg+xml;utf8,' + encodeURIComponent(PAGE(n));

interface Draft {
  id: string;
  topic: string;
  text: string;
  page: number;
  crop: [number, number, number, number];
  flag?: string;
  status: 'open' | 'ok' | 'removed';
}

const DRAFTS: Draft[] = [
  {
    id: 'd1',
    topic: 'Planeten',
    text: 'Von der Sonne aus: Merkur, Venus, Erde, Mars, Jupiter, Saturn, Uranus, Neptun.',
    page: 1,
    crop: [20, 255, 390, 95],
    status: 'open',
  },
  {
    id: 'd2',
    topic: 'Planeten',
    text: 'Merkur, Venus, Erde und Mars sind Gesteinsplaneten.',
    page: 1,
    crop: [20, 90, 360, 110],
    status: 'open',
  },
  {
    id: 'd3',
    topic: 'Planeten',
    text: 'Der Jupiter ist der größte Planet.',
    page: 1,
    crop: [272, 266, 76, 68],
    status: 'open',
  },
  {
    id: 'd4',
    topic: 'Sonne, Erde und Mond',
    text: 'Der Mond kreist um die Erde.',
    page: 2,
    crop: [20, 90, 360, 110],
    status: 'open',
  },
  {
    id: 'd5',
    topic: 'Sonne, Erde und Mond',
    text: 'Das ist der Vollmond.',
    page: 2,
    crop: [50, 245, 80, 80],
    status: 'open',
  },
  {
    id: 'd6',
    topic: 'Sonne, Erde und Mond',
    text: 'Bei uns ist beim zunehmenden Halbmond die linke Hälfte hell.',
    page: 2,
    crop: [150, 245, 80, 80],
    flag: 'Zweitlesung: Auf dem Blatt ist die rechte Hälfte hell.',
    status: 'open',
  },
];

function Crop({ d, size = 150 }: { d: Draft; size?: number }) {
  const [x, y, w, h] = d.crop;
  return (
    <svg
      width={size}
      height={(size * h) / w}
      viewBox={`${x} ${y} ${w} ${h}`}
      role="img"
      aria-label="Ausschnitt aus dem Arbeitsblatt"
      class="crop"
    >
      <image href={pageSrc(d.page)} width="420" height="594" />
    </svg>
  );
}

export function Studio({ onBack }: { onBack: () => void }) {
  const [step, setStep] = useState(0);
  const [pages, setPages] = useState([1, 2]);
  const [read, setRead] = useState(0);
  const [drafts, setDrafts] = useState(DRAFTS);
  const [crop, setCrop] = useState<Draft | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  useEffect(() => {
    if (step !== 2) return;
    setRead(0);
    const t = setInterval(() => setRead((r) => (r >= 100 ? 100 : r + 4)), 80);
    return () => clearInterval(t);
  }, [step]);
  const open = drafts.filter((d) => d.status === 'open').length;
  const set = (id: string, status: Draft['status']) =>
    setDrafts(drafts.map((d) => (d.id === id ? { ...d, status } : d)));
  const sp = SHELF[0];
  const firstQ = genQuestion(sp.pack.units[2], 1, index(sp.pack), rng(4));

  return (
    <main class="screen density-parent studio">
      <header class="row between wrap gap12">
        <div class="row gap12">
          <button type="button" class="k-iconbtn" aria-label="Zurück" onClick={onBack}>
            <Icon name="back" />
          </button>
          <div>
            <h1 class="title">Lern-Studio</h1>
            <p class="muted small">Fotos rein, geprüftes Lernpaket raus.</p>
          </div>
        </div>
        <Stepper steps={STEPS} current={step} onPick={setStep} />
      </header>

      {step === 0 && (
        <Card class="stack gap16">
          <div class="drop">
            <Icon name="camera" size={36} />
            <strong>Fotos oder PDF hier ablegen</strong>
            <span class="muted small">oder</span>
            <div class="row gap8">
              <Button
                icon="camera"
                onClick={() => setPages([...pages, pages.length + 1].slice(0, 2))}
              >
                Foto aufnehmen
              </Button>
              <Button variant="secondary" icon="upload">
                Dateien auswählen
              </Button>
            </div>
          </div>
          <div class="row gap16 wrap">
            {pages.map((n) => (
              <figure class="thumb" key={n}>
                <img src={pageSrc(n)} alt={`Seite ${n}`} />
                <figcaption class="small">Seite {n}</figcaption>
              </figure>
            ))}
          </div>
          <p class="muted small row gap6">
            <Icon name="lock" size={16} /> Deck vorher Namen und Noten ab. Die Fotos werden nach dem
            Export gelöscht.
          </p>
          <div class="row end">
            <Button disabled={!pages.length} onClick={() => setStep(1)}>
              Weiter
            </Button>
          </div>
        </Card>
      )}

      {step === 1 && (
        <Card class="stack gap16 form">
          <label class="stack gap6">
            Fach
            <input class="k-input narrow" value="Sachunterricht" />
          </label>
          <label class="stack gap6">
            Alter des Kindes
            <select class="k-input narrow">
              <option>8–9 Jahre</option>
              <option selected>10–11 Jahre</option>
              <option>12–14 Jahre</option>
            </select>
          </label>
          <label class="stack gap6">
            Testtermin (wenn bekannt)
            <input type="date" class="k-input narrow" value="2026-12-10" />
          </label>
          <label class="stack gap6">
            Art
            <select class="k-input narrow">
              <option>Wissen (Fakten, Bilder, Reihenfolgen)</option>
              <option>Lernwörter</option>
              <option>Mathe</option>
            </select>
          </label>
          <div class="row end">
            <Button onClick={() => setStep(2)}>Lesen starten</Button>
          </div>
        </Card>
      )}

      {step === 2 && (
        <Card class="stack gap16">
          {pages.map((n) => (
            <div key={n} class="stack gap6">
              <div class="row between small">
                <span>Seite {n}</span>
                <span class="muted">
                  {read >= 100 || (n === 1 && read >= 50) ? 'gelesen' : 'wird gelesen …'}
                </span>
              </div>
              <div class="k-bar">
                <div
                  class="k-bar__fill"
                  style={{
                    width: `${Math.min(100, n === 1 ? read * 2 : Math.max(0, read * 2 - 100))}%`,
                  }}
                />
              </div>
            </div>
          ))}
          <div class="row gap8 wrap">
            {drafts.slice(0, Math.round((read / 100) * drafts.length)).map((d) => (
              <Chip key={d.id} tone="plain">
                {d.text.slice(0, 38)}…
              </Chip>
            ))}
          </div>
          <div class="row end">
            <Button disabled={read < 100} onClick={() => setStep(3)}>
              Karten prüfen
            </Button>
          </div>
        </Card>
      )}

      {step === 3 && (
        <div class="stack gap12">
          <p>
            Prüfe jede Karte mit dem Ausschnitt daneben. <strong>{open}</strong> noch offen.
          </p>
          {['Planeten', 'Sonne, Erde und Mond'].map((t) => (
            <div key={t} class="stack gap8">
              <h2 class="h2">{t}</h2>
              {drafts
                .filter((d) => d.topic === t)
                .map((d) => (
                  <Card
                    key={d.id}
                    class={`draft draft--${d.status} ${d.flag ? 'draft--flag' : ''}`}
                  >
                    <button
                      type="button"
                      class="draft__crop"
                      aria-label="Ausschnitt anpassen"
                      onClick={() => setCrop(d)}
                    >
                      <Crop d={d} size={130} />
                    </button>
                    <div class="stack gap6 grow">
                      <span>{d.text}</span>
                      {d.flag && (
                        <span class="flagline">
                          <Icon name="hint" size={18} /> {d.flag}
                        </span>
                      )}
                    </div>
                    <div class="row gap6">
                      <Button
                        variant={d.status === 'ok' ? 'good' : 'secondary'}
                        icon="check"
                        onClick={() => set(d.id, 'ok')}
                      >
                        Passt
                      </Button>
                      <Button variant="ghost" icon="pen" aria-label="Bearbeiten" />
                      <Button
                        variant="ghost"
                        icon="trash"
                        aria-label="Entfernen"
                        onClick={() => set(d.id, 'removed')}
                      />
                    </div>
                  </Card>
                ))}
            </div>
          ))}
          <div class="row end">
            <Button onClick={() => setStep(4)}>Weiter zur Kontrolle</Button>
          </div>
        </div>
      )}

      {step === 4 && (
        <Card class="stack gap16">
          {[
            ['Abdeckung', 'Alle 5 Teile der Blätter sind gelernt oder bewusst ausgelassen.', 1],
            ['Fragen', '1 960 Fragen erzeugt, keine Probleme.', 1],
            [
              'Eigene Worte',
              '1 Karte übernimmt das Blatt wörtlich: zu Hause in Ordnung, vor dem Teilen umformulieren.',
              0.8,
            ],
          ].map(([t, s, v]) => (
            <div key={t as string} class="stack gap6">
              <div class="row between">
                <strong>{t}</strong>
                <Chip tone={(v as number) === 1 ? 'good' : 'try'}>
                  {(v as number) === 1 ? 'in Ordnung' : 'Hinweis'}
                </Chip>
              </div>
              <span class="muted small">{s}</span>
            </div>
          ))}
          <div class="stack gap6">
            <strong>Nicht gelernt</strong>
            <span class="muted small">Seite 1 unten: Ausmalbild (bewusst ausgelassen).</span>
          </div>
          <div class="row end">
            <Button onClick={() => setStep(5)}>Weiter</Button>
          </div>
        </Card>
      )}

      {step === 5 && (
        <div class="grid2">
          <Card class="stack gap12">
            <h2 class="h2">So sieht die erste Frage aus</h2>
            <div class="preview density-child">
              <p class="question small-q">{firstQ.prompt}</p>
              <div class="tiles tiles--small">
                {(firstQ.options || []).map((o) => (
                  <span key={o.v} class="k-tile">
                    {o.v}
                  </span>
                ))}
              </div>
            </div>
          </Card>
          <Card class="stack gap12">
            <h2 class="h2">Lernpaket speichern</h2>
            <p class="muted small">
              Auf dem iPad öffnet sich das Teilen-Menü: Wähle AirDrop oder „In Dateien sichern“.
            </p>
            <Button
              icon="save"
              onClick={() => {
                const blob = new Blob([JSON.stringify(sp.pack)], { type: 'application/json' });
                const a = document.createElement('a');
                a.href = URL.createObjectURL(blob);
                a.download = 'sonnensystem-beispiel.lernpaket';
                a.click();
                setToast('Lernpaket gespeichert.');
              }}
            >
              Lernpaket speichern
            </Button>
            <label class="row gap8 small">
              <input type="checkbox" /> Zusätzlich eine teilbare Version ohne Buchbilder
            </label>
            <p class="notice notice--good small">
              <Icon name="check" /> Fotos gelöscht. Nur die Karten und die gewählten Ausschnitte
              sind im Lernpaket.
            </p>
          </Card>
        </div>
      )}

      {crop && (
        <Dialog title="Ausschnitt anpassen" onClose={() => setCrop(null)}>
          <div class="cropper">
            <img src={pageSrc(crop.page)} alt="Arbeitsblatt" />
            <div
              class="cropper__box"
              style={{
                left: `${(crop.crop[0] / 420) * 100}%`,
                top: `${(crop.crop[1] / 594) * 100}%`,
                width: `${(crop.crop[2] / 420) * 100}%`,
                height: `${(crop.crop[3] / 594) * 100}%`,
              }}
            >
              {['nw', 'ne', 'sw', 'se'].map((h) => (
                <span key={h} class={`cropper__h cropper__h--${h}`} />
              ))}
            </div>
          </div>
          <div class="row gap8 wrap">
            <Button variant="secondary">Beschriftung abdecken</Button>
            <Button variant="secondary">Ganzes Foto</Button>
            <span class="grow" />
            <Button onClick={() => setCrop(null)}>Übernehmen</Button>
          </div>
        </Dialog>
      )}
      {toast && <Toast onDone={() => setToast(null)}>{toast}</Toast>}
    </main>
  );
}
