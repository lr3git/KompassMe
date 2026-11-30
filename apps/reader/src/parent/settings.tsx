/** "Einstellungen": Kinder, Familien-Sicherung, Vorlesen, about. */
import { useRef, useState } from 'preact/hooks';
import { Button, Card, Dialog, Icon, de } from '../../../../packages/ui/src/index.ts';
import {
  backupDue,
  backupName,
  makeBackup,
  readBackup,
  saveFile,
  type BackupSummary,
} from '../backup.ts';
import { BAND_CHOICES, ChildForm } from '../child/profile.tsx';
import { now, today, useSnap, useStore } from '../context.ts';
import type { Child, Snapshot } from '../db.ts';
import { Avatar } from '../picture.tsx';
import { hasGermanVoice, speak } from '../speak.ts';
import { APP_VERSION } from '../version.ts';

export function Settings({ onToast }: { onToast: (t: string) => void }) {
  const [form, setForm] = useState<null | { child?: Child }>(null);
  const store = useStore();
  if (form)
    return (
      <ChildForm
        initial={form.child}
        title={form.child ? `${form.child.name} bearbeiten` : 'Kind hinzufügen'}
        submitLabel={de.save}
        onCancel={() => setForm(null)}
        onDone={(c) => {
          if (form.child) store.updateChild(form.child.id, c);
          else store.addChild(c);
          setForm(null);
          onToast(form.child ? 'Gespeichert.' : `${c.name} ist dabei.`);
        }}
      />
    );
  return (
    <section class="stack gap16">
      <Kids onEdit={(child) => setForm({ child })} onAdd={() => setForm({})} onToast={onToast} />
      <Backup onToast={onToast} />
      <Voice />
      <Install />
      <Card class="stack gap8">
        <h2 class="h2">Über KompassMe</h2>
        <p class="muted small">
          Version {APP_VERSION}. Kostenlos, ohne Konto und ohne Werbung. Alles, was ihr eingebt und
          übt, bleibt auf diesem Gerät; die App schickt nichts ins Internet.
        </p>
      </Card>
    </section>
  );
}

function Kids({
  onEdit,
  onAdd,
  onToast,
}: {
  onEdit: (c: Child) => void;
  onAdd: () => void;
  onToast: (t: string) => void;
}) {
  const snap = useSnap();
  const store = useStore();
  const [confirm, setConfirm] = useState<null | { kind: 'reset' | 'delete'; child: Child }>(null);
  return (
    <Card class="stack gap12">
      <div class="row between wrap gap8">
        <h2 class="h2 row gap8 center-y">
          <Icon name="kids" /> Kinder
        </h2>
        <Button variant="secondary" icon="plus" onClick={onAdd}>
          Kind hinzufügen
        </Button>
      </div>
      {snap.children.map((c) => (
        <div key={c.id} class="row between wrap gap12 kidrow">
          <span class="row gap12 center-y">
            <Avatar avatar={c.avatar} color={c.color} size={44} />
            <span class="stack">
              <strong>{c.name}</strong>
              <span class="muted small">
                Alter {BAND_CHOICES.find((b) => b.id === c.band)?.label ?? c.band}
              </span>
            </span>
          </span>
          <span class="row gap8 wrap">
            <Button variant="ghost" icon="pen" onClick={() => onEdit(c)}>
              Bearbeiten
            </Button>
            <Button
              variant="ghost"
              icon="refresh"
              onClick={() => setConfirm({ kind: 'reset', child: c })}
            >
              Fortschritt zurücksetzen
            </Button>
            <Button
              variant="ghost"
              icon="trash"
              onClick={() => setConfirm({ kind: 'delete', child: c })}
            >
              Löschen
            </Button>
          </span>
        </div>
      ))}
      {confirm && (
        <Dialog
          title={
            confirm.kind === 'reset'
              ? `Fortschritt von ${confirm.child.name} zurücksetzen?`
              : `${confirm.child.name} löschen?`
          }
          onClose={() => setConfirm(null)}
        >
          <p>
            {confirm.kind === 'reset'
              ? `Alle Lernpakete beginnen für ${confirm.child.name} wieder von vorn. Testtermine bleiben.`
              : `${confirm.child.name} und der ganze Fortschritt werden von diesem Gerät gelöscht. Die Lernpakete bleiben für die anderen Kinder.`}{' '}
            Eine Familien-Sicherung von vorher behält alles.
          </p>
          <div class="row end gap8">
            <Button variant="ghost" onClick={() => setConfirm(null)}>
              Abbrechen
            </Button>
            <Button
              icon={confirm.kind === 'reset' ? 'refresh' : 'trash'}
              onClick={() => {
                if (confirm.kind === 'reset') store.resetProgress(confirm.child.id);
                else store.removeChild(confirm.child.id);
                onToast(
                  confirm.kind === 'reset'
                    ? `Fortschritt von ${confirm.child.name} zurückgesetzt.`
                    : `${confirm.child.name} wurde gelöscht.`,
                );
                setConfirm(null);
              }}
            >
              {confirm.kind === 'reset' ? 'Zurücksetzen' : 'Löschen'}
            </Button>
          </div>
        </Dialog>
      )}
    </Card>
  );
}

function Backup({ onToast }: { onToast: (t: string) => void }) {
  const snap = useSnap();
  const store = useStore();
  const fileRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<null | { data: Snapshot; summary: BackupSummary }>(null);
  const [error, setError] = useState<string | null>(null);
  const last = snap.meta.lastBackup;
  return (
    <Card class="stack gap12">
      <h2 class="h2 row gap8 center-y">
        <Icon name="save" /> Familien-Sicherung
      </h2>
      <p class="muted small">
        Eine Datei mit allen Kindern, Lernpaketen und dem Fortschritt. Bewahre sie außerhalb der App
        auf (z. B. in „Dateien“ oder auf dem Computer). Damit holst du alles zurück – auch auf ein
        neues Gerät.
        {last
          ? ` Letzte Sicherung: ${new Date(last).toLocaleDateString('de-AT', { day: 'numeric', month: 'long', year: 'numeric' })}.`
          : ' Noch keine Sicherung.'}
      </p>
      <div class="row gap8 wrap">
        <Button
          icon="download"
          onClick={async () => {
            const when = now().toISOString();
            const r = await saveFile(
              backupName(today()),
              JSON.stringify(makeBackup(store.get(), when)),
              'application/json',
            );
            if (r !== 'cancelled') {
              store.markBackup(when);
              onToast('Familien-Sicherung erstellt.');
            }
          }}
        >
          Sicherung erstellen
        </Button>
        <Button variant="secondary" icon="upload" onClick={() => fileRef.current?.click()}>
          Sicherung zurückholen
        </Button>
        {backupDue(snap, today()) && (
          <Button variant="ghost" onClick={() => store.snoozeBackup(now().toISOString())}>
            Später erinnern
          </Button>
        )}
        <input
          ref={fileRef}
          type="file"
          accept=".json,application/json"
          class="sr-only"
          aria-label="Sicherungsdatei auswählen"
          onChange={async (e) => {
            const f = (e.target as HTMLInputElement).files?.[0];
            (e.target as HTMLInputElement).value = '';
            if (!f) return;
            const r = readBackup(await f.text());
            if (r.ok) setPreview({ data: r.data, summary: r.summary });
            else setError(r.error);
          }}
        />
      </div>
      {error && <p class="notice notice--try">{error}</p>}
      {preview && (
        <Dialog title="Sicherung zurückholen?" onClose={() => setPreview(null)}>
          <p>
            Sicherung vom{' '}
            {new Date(preview.summary.made).toLocaleString('de-AT', {
              day: 'numeric',
              month: 'long',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            })}
            :
          </p>
          <ul>
            <li>Kinder: {preview.summary.children.join(', ') || '–'}</li>
            <li>Lernpakete: {preview.summary.packs.join(', ') || '–'}</li>
            <li>{preview.summary.answers} gespeicherte Antworten</li>
          </ul>
          <p class="notice notice--try">
            <Icon name="hint" /> Alles, was jetzt auf diesem Gerät ist, wird dadurch ersetzt.
          </p>
          <div class="row end gap8">
            <Button variant="ghost" onClick={() => setPreview(null)}>
              Abbrechen
            </Button>
            <Button
              icon="check"
              onClick={async () => {
                await store.restore(preview.data);
                setPreview(null);
                setError(null);
                onToast('Die Sicherung wurde zurückgeholt.');
              }}
            >
              Ersetzen und zurückholen
            </Button>
          </div>
        </Dialog>
      )}
    </Card>
  );
}

function Voice() {
  const ok = hasGermanVoice();
  return (
    <Card class="stack gap8">
      <h2 class="h2 row gap8 center-y">
        <Icon name="speaker" /> Vorlesen
      </h2>
      <p class="muted small">
        {ok
          ? 'Eine deutsche Stimme ist da. Lernwörter werden vorgelesen.'
          : 'Keine deutsche Stimme gefunden. Lernwörter werden dann kurz gezeigt statt vorgelesen. Am iPad: Einstellungen › Bedienungshilfen › Gesprochene Inhalte › Stimmen › Deutsch.'}
      </p>
      <div>
        <Button
          variant="secondary"
          icon="speaker"
          onClick={() => speak('Das Fahrrad steht im Garten.')}
        >
          Stimme testen
        </Button>
      </div>
    </Card>
  );
}

/** How to put the app on the home screen, and the file for computers without internet. */
function Install() {
  const standalone =
    matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  const fromFile = location.protocol === 'file:';
  return (
    <Card class="stack gap8">
      <h2 class="h2 row gap8 center-y">
        <Icon name="download" /> Ohne Internet lernen
      </h2>
      {standalone ? (
        <p class="muted small">
          KompassMe ist auf dem Home-Bildschirm und funktioniert auch ohne Internet.
        </p>
      ) : fromFile ? (
        <p class="muted small">
          Du nutzt die Datei-Version. Sie läuft ohne Internet; der Fortschritt bleibt in diesem
          Browser auf diesem Computer.
        </p>
      ) : (
        <>
          <p class="muted small">
            Nach dem ersten Öffnen funktioniert KompassMe auch ohne Internet. Am iPad kommt es so
            auf den Home-Bildschirm:
          </p>
          <ol class="small steps">
            <li>In Safari oben auf das Teilen-Symbol tippen (Quadrat mit Pfeil).</li>
            <li>„Zum Home-Bildschirm“ wählen und „Hinzufügen“ tippen.</li>
            <li>Ab jetzt KompassMe über das Kompass-Symbol öffnen.</li>
          </ol>
          <p class="muted small">
            Achtung: Die App am Home-Bildschirm hat ihren eigenen Speicher. Wer vorher in Safari
            geübt hat, macht dort eine Familien-Sicherung und holt sie in der App zurück.
          </p>
          <p class="small">
            Für einen Computer ohne Internet:{' '}
            <a href="./kompassme-offline.html" download>
              KompassMe als eine Datei herunterladen
            </a>
            .
          </p>
        </>
      )}
    </Card>
  );
}
