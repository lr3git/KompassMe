/** Component kit page: every shared component in both densities (step 2.4). */
import { useState } from 'preact/hooks';
import {
  AnswerTile,
  Button,
  Card,
  Chip,
  HoldButton,
  Icon,
  NumberPad,
  ProgressBar,
  ProgressRing,
  StarRow,
  Stepper,
  Toast,
  UmlautRow,
} from '../../../packages/ui/src/index.ts';
import catalog from '../../../packages/pictures/index.json';

function Sample({ density }: { density: 'child' | 'parent' }) {
  const [toast, setToast] = useState(false);
  const [typed, setTyped] = useState('');
  return (
    <section class={`k-card stack gap16 density-${density}`}>
      <h2 class="h2">{density === 'child' ? 'Kind (geräumig)' : 'Eltern und Studio (kompakt)'}</h2>
      <div class="row gap12 wrap">
        <Button icon="play">Los geht's</Button>
        <Button variant="secondary">Zweitrangig</Button>
        <Button variant="good" icon="check">
          Weiter
        </Button>
        <Button variant="ghost">Textknopf</Button>
        <button type="button" class="k-iconbtn" aria-label="Vorlesen">
          <Icon name="speaker" />
        </button>
      </div>
      <div class="tiles">
        <AnswerTile>Innsbruck</AnswerTile>
        <AnswerTile state="chosen">Salzburg</AnswerTile>
        <AnswerTile state="right">Graz</AnswerTile>
        <AnswerTile state="wrong">Linz</AnswerTile>
      </div>
      <div class="row gap12 wrap center-y">
        <Chip>Thema</Chip>
        <Chip tone="good">Neu</Chip>
        <Chip tone="try">Hinweis</Chip>
        <ProgressRing value={0.6} />
        <div style={{ width: 200 }}>
          <ProgressBar value={0.4} label="Fortschritt" />
        </div>
      </div>
      <StarRow stars={2} size={density === 'child' ? 56 : 36} />
      <div class="row gap16 wrap">
        <div style={{ width: 300 }}>
          <NumberPad
            withRest
            onKey={(k) => setTyped((t) => (k === '⌫' ? t.slice(0, -1) : t + k))}
          />
        </div>
        <div class="stack gap12">
          <input
            class="k-input"
            aria-label="Eingabe"
            value={typed}
            onInput={(e) => setTyped((e.target as HTMLInputElement).value)}
          />
          <UmlautRow onKey={(k) => setTyped((t) => t + k)} />
          <HoldButton onDone={() => setToast(true)}>Gedrückt halten</HoldButton>
        </div>
      </div>
      <Stepper
        steps={['Material', 'Lesen', 'Prüfen', 'Fertig']}
        current={1}
        onPick={() => undefined}
      />
      <Card>Eine Karte in der Karte.</Card>
      {toast && <Toast onDone={() => setToast(false)}>Geöffnet.</Toast>}
    </section>
  );
}

export function Kit({ pictures }: { pictures: Record<string, string> }) {
  return (
    <main class="screen stack gap20">
      <h1 class="title">Bausteine</h1>
      <Sample density="child" />
      <Sample density="parent" />
      <section class="k-card stack gap12 density-parent">
        <h2 class="h2">Bilderkatalog ({catalog.pictures.length})</h2>
        <div class="catalog">
          {catalog.pictures.map((p) => (
            <figure key={p.id} class="catalog__item">
              <span class="pic" dangerouslySetInnerHTML={{ __html: pictures[p.id] || '' }} />
              <figcaption class="small">{p.label}</figcaption>
            </figure>
          ))}
        </div>
      </section>
    </main>
  );
}
