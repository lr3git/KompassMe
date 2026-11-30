/** First start, "Wer lernt heute?", and "Mein Bild" (avatar and colour). */
import { useState } from 'preact/hooks';
import type { BandId } from '../../../../packages/core/src/index.ts';
import { Button, Icon, Stepper, de } from '../../../../packages/ui/src/index.ts';
import { AVATARS, AVATAR_COLORS } from '../avatars.ts';
import { useSnap, useStore } from '../context.ts';
import { askPersistent, type Child } from '../db.ts';
import { Avatar } from '../picture.tsx';

export const BAND_CHOICES: { id: BandId; label: string; note: string }[] = [
  { id: '6-7', label: '6 oder 7', note: '1. Klasse' },
  { id: '8-9', label: '8 oder 9', note: '2.–3. Klasse' },
  { id: '10-11', label: '10 oder 11', note: '4. Klasse, 1. Klasse MS' },
  { id: '12-14', label: '12 bis 14', note: 'Mittelschule, Gymnasium' },
  { id: '15+', label: '15 oder älter', note: 'Oberstufe' },
];

/** Picks an animal and a colour; used by the child ("Mein Bild") and in setup. */
export function PicturePicker({
  avatar,
  color,
  onChange,
}: {
  avatar: string;
  color: string;
  onChange: (avatar: string, color: string) => void;
}) {
  return (
    <div class="stack gap16">
      <div class="avatars" role="radiogroup" aria-label={de.pickAnimal}>
        {AVATARS.map((a) => (
          <button
            type="button"
            key={a.id}
            role="radio"
            aria-checked={a.id === avatar}
            aria-label={a.name}
            class={`avatars__pick ${a.id === avatar ? 'is-on' : ''}`}
            onClick={() => onChange(a.id, color)}
          >
            <Avatar avatar={a.id} color={color} size={72} />
          </button>
        ))}
      </div>
      <div class="stack gap8">
        <span class="muted">{de.pickColor}</span>
        <div class="row gap12 wrap" role="radiogroup" aria-label={de.pickColor}>
          {AVATAR_COLORS.map((c) => (
            <button
              type="button"
              key={c.id}
              role="radio"
              aria-checked={c.hex === color}
              aria-label={c.name}
              class={`swatch ${c.hex === color ? 'is-on' : ''}`}
              style={{ background: c.hex }}
              onClick={() => onChange(avatar, c.hex)}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

/** Name, age group and picture: first start, and "Kind hinzufügen" in the parent area. */
export function ChildForm({
  initial,
  title,
  onDone,
  onCancel,
  submitLabel,
}: {
  initial?: Child;
  title: string;
  onDone: (c: { name: string; band: BandId; avatar: string; color: string }) => void;
  onCancel?: () => void;
  submitLabel: string;
}) {
  const snap = useSnap();
  const used = new Set(snap.children.filter((c) => c.id !== initial?.id).map((c) => c.avatar));
  const [step, setStep] = useState(0);
  const [name, setName] = useState(initial?.name ?? '');
  const [band, setBand] = useState<BandId | null>(initial?.band ?? null);
  const [avatar, setAvatar] = useState(
    initial?.avatar ?? (AVATARS.find((a) => !used.has(a.id)) || AVATARS[0]).id,
  );
  const [color, setColor] = useState(
    initial?.color ?? AVATAR_COLORS[snap.children.length % AVATAR_COLORS.length].hex,
  );
  const clean = name.trim().replace(/\s+/g, ' ').slice(0, 20);
  const steps = [de.setupName, de.setupBand, de.setupPicture];
  const can = [clean.length > 0, band != null, true][step];
  return (
    <main class="screen stack gap20 setup">
      <header class="row between wrap gap12">
        <h1 class="title">{title}</h1>
        <Stepper
          steps={['Name', 'Alter', 'Bild']}
          current={step}
          onPick={(i) => i < step && setStep(i)}
        />
      </header>
      <section class="k-card stack gap16">
        <h2 class="h2">{steps[step]}</h2>
        {step === 0 && (
          <input
            class="k-input"
            aria-label="Name oder Spitzname"
            value={name}
            maxLength={20}
            autoFocus
            autocomplete="off"
            placeholder="Name oder Spitzname"
            onInput={(e) => setName((e.target as HTMLInputElement).value)}
            onKeyDown={(e) => e.key === 'Enter' && clean && setStep(1)}
          />
        )}
        {step === 0 && (
          <p class="muted small">
            <Icon name="lock" size={14} /> Ein Spitzname reicht. Er bleibt auf diesem Gerät.
          </p>
        )}
        {step === 1 && (
          <div class="tiles" role="radiogroup" aria-label={de.setupBand}>
            {BAND_CHOICES.map((b) => (
              <button
                type="button"
                key={b.id}
                role="radio"
                aria-checked={band === b.id}
                class={`k-tile ${band === b.id ? 'k-tile--chosen' : 'k-tile--idle'}`}
                onClick={() => setBand(b.id)}
              >
                <span class="stack gap4">
                  <strong>{b.label}</strong>
                  <span class="muted small">{b.note}</span>
                </span>
              </button>
            ))}
          </div>
        )}
        {step === 2 && (
          <div class="row gap24 wrap">
            <Avatar avatar={avatar} color={color} size={128} />
            <div class="grow">
              <PicturePicker
                avatar={avatar}
                color={color}
                onChange={(a, c) => {
                  setAvatar(a);
                  setColor(c);
                }}
              />
            </div>
          </div>
        )}
      </section>
      <div class="row between">
        {step > 0 ? (
          <Button variant="ghost" icon="back" onClick={() => setStep(step - 1)}>
            {de.back}
          </Button>
        ) : onCancel ? (
          <Button variant="ghost" onClick={onCancel}>
            {de.cancel}
          </Button>
        ) : (
          <span />
        )}
        <Button
          big
          disabled={!can}
          onClick={() =>
            step < 2 ? setStep(step + 1) : onDone({ name: clean, band: band!, avatar, color })
          }
        >
          {step < 2 ? de.continue : submitLabel}
        </Button>
      </div>
    </main>
  );
}

export function Setup({ onDone }: { onDone: (c: Child) => void }) {
  const store = useStore();
  return (
    <ChildForm
      title={de.setupTitle}
      submitLabel={de.letsGo}
      onDone={(c) => {
        const child = store.addChild(c);
        askPersistent();
        onDone(child);
      }}
    />
  );
}

export function Who({ onPick }: { onPick: (c: Child) => void }) {
  const snap = useSnap();
  return (
    <main class="screen center">
      <h1 class="title">{de.whoLearns}</h1>
      <div class="who">
        {snap.children.map((c) => (
          <button type="button" class="who__tile" key={c.id} onClick={() => onPick(c)}>
            <Avatar avatar={c.avatar} color={c.color} size={120} />
            <span class="who__name">{c.name}</span>
          </button>
        ))}
      </div>
    </main>
  );
}

export function MyPicture({ child, onClose }: { child: Child; onClose: () => void }) {
  const store = useStore();
  const [avatar, setAvatar] = useState(child.avatar);
  const [color, setColor] = useState(child.color);
  return (
    <main class="screen stack gap20">
      <header class="row gap12">
        <button type="button" class="k-iconbtn" aria-label={de.back} onClick={onClose}>
          <Icon name="back" />
        </button>
        <h1 class="title">{de.myPicture}</h1>
      </header>
      <section class="k-card row gap24 wrap">
        <div class="stack gap8 center">
          <Avatar avatar={avatar} color={color} size={140} />
          <strong>{child.name}</strong>
        </div>
        <div class="grow stack gap12">
          <span class="muted">{de.pickAnimal}</span>
          <PicturePicker
            avatar={avatar}
            color={color}
            onChange={(a, c) => {
              setAvatar(a);
              setColor(c);
            }}
          />
        </div>
      </section>
      <div class="row end gap12">
        <Button variant="ghost" onClick={onClose}>
          {de.cancel}
        </Button>
        <Button
          big
          icon="check"
          onClick={() => {
            store.updateChild(child.id, { avatar, color });
            onClose();
          }}
        >
          {de.save}
        </Button>
      </div>
    </main>
  );
}
