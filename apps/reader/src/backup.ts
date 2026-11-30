/**
 * Familien-Sicherung: one file with all children, packs and progress, to keep elsewhere
 * (Files, a computer, a USB stick) and to restore on this or another device.
 */
import { daysBetween } from '../../../packages/core/src/index.ts';
import { DATA_VERSION, migrate, type Snapshot } from './db.ts';

export const BACKUP_KIND = 'kompassme-familien-sicherung';

export interface BackupFile {
  kind: typeof BACKUP_KIND;
  version: number;
  made: string;
  data: Snapshot;
}

export interface BackupSummary {
  made: string;
  children: string[];
  packs: string[];
  answers: number;
}

export function makeBackup(s: Snapshot, made: string): BackupFile {
  return { kind: BACKUP_KIND, version: DATA_VERSION, made, data: structuredClone(s) };
}

export const backupName = (day: string) => `kompassme-sicherung-${day}.json`;

export function summarise(s: Snapshot, made: string): BackupSummary {
  return {
    made,
    children: s.children.map((c) => c.name),
    packs: s.packs.map((p) => p.pack.pack.title),
    answers: Object.values(s.progress).reduce((n, p) => n + p.log.length, 0),
  };
}

/** Reads a backup file; says in German what is wrong if it is not one. */
export function readBackup(
  text: string,
): { ok: true; data: Snapshot; summary: BackupSummary } | { ok: false; error: string } {
  let f: BackupFile;
  try {
    f = JSON.parse(text);
  } catch {
    return { ok: false, error: 'Die Datei ist keine KompassMe-Sicherung (kein gültiges JSON).' };
  }
  if (!f || f.kind !== BACKUP_KIND || !f.data)
    return {
      ok: false,
      error: 'Das ist keine Familien-Sicherung. Ein Lernpaket fügst du unter „Lernpakete“ hinzu.',
    };
  const d = f.data;
  if (!Array.isArray(d.children) || !Array.isArray(d.packs) || typeof d.progress !== 'object')
    return { ok: false, error: 'Die Sicherung ist unvollständig oder beschädigt.' };
  try {
    const data = migrate(d);
    return { ok: true, data, summary: summarise(data, f.made) };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

/** The reminder shows when there is something to lose and the last backup is a week old. */
export function backupDue(s: Snapshot, today: string): boolean {
  const something = s.children.length > 0 && s.packs.length > 0;
  if (!something) return false;
  const answers = Object.values(s.progress).some((p) => p.log.length > 0);
  if (!answers) return false;
  if (s.meta.backupSnoozed && daysBetween(s.meta.backupSnoozed.slice(0, 10), today) < 3)
    return false;
  if (!s.meta.lastBackup) {
    const first = Object.values(s.progress)
      .flatMap((p) => Object.keys(p.days))
      .sort()[0];
    return !!first && daysBetween(first, today) >= 7;
  }
  return daysBetween(s.meta.lastBackup.slice(0, 10), today) >= 7;
}

/** Saves a file: the share sheet on iPad and phones, a download elsewhere. */
export async function saveFile(
  name: string,
  text: string,
  type: string,
): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const blob = new Blob([text], { type });
  const file = typeof File !== 'undefined' ? new File([blob], name, { type }) : null;
  const touch = matchMedia?.('(pointer: coarse)').matches;
  if (touch && file && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: name });
      return 'shared';
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'cancelled';
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return 'downloaded';
}
