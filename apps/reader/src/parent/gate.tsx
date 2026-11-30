/** The lock in front of "Für Eltern": hold a button, then solve a sum. Stops accidental taps. */
import { useMemo, useState } from 'preact/hooks';
import { Button, HoldButton, Icon, de } from '../../../../packages/ui/src/index.ts';
import { makeSum } from '../learn.ts';

export function Gate({ onOpen, onCancel }: { onOpen: () => void; onCancel: () => void }) {
  const [held, setHeld] = useState(false);
  const [sum, setSum] = useState('');
  const [wrong, setWrong] = useState(0);
  const task = useMemo(() => makeSum(), [wrong]);
  const ok = Number(sum.trim()) === task.a + task.b;
  const tryOpen = () => {
    if (ok) onOpen();
    else {
      setWrong(wrong + 1);
      setSum('');
    }
  };
  return (
    <main class="screen center stack gap20 density-parent gate">
      <Icon name="lock" size={40} />
      <h1 class="title">{de.parentArea}</h1>
      {!held ? (
        <>
          <p class="muted">Halte den Knopf zwei Sekunden lang gedrückt.</p>
          <HoldButton ms={2000} onDone={() => setHeld(true)}>
            {de.holdToOpen}
          </HoldButton>
        </>
      ) : (
        <form
          class="stack gap8 center"
          onSubmit={(e) => {
            e.preventDefault();
            tryOpen();
          }}
        >
          <label class="stack gap8 center">
            <span>
              Wie viel ist {task.a} + {task.b}?
            </span>
            <input
              class="k-input narrow"
              inputMode="numeric"
              autoFocus
              autocomplete="off"
              aria-describedby={wrong ? 'gate-wrong' : undefined}
              value={sum}
              onInput={(e) => setSum((e.target as HTMLInputElement).value)}
            />
          </label>
          {wrong > 0 && (
            <p id="gate-wrong" class="muted small">
              Das stimmt nicht. Hier ist eine neue Aufgabe.
            </p>
          )}
          <Button type="submit" disabled={!sum.trim()}>
            Öffnen
          </Button>
        </form>
      )}
      <Button variant="ghost" onClick={onCancel}>
        Zurück zu „{de.learn}“
      </Button>
    </main>
  );
}
