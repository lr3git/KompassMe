/**
 * The app's state: everything from the database in memory, with actions that change it and
 * write the change straight back. Screens subscribe and re-render on every change.
 */
import {
  index,
  newProgress,
  record,
  type AnswerResult,
  type BandId,
  type Pack,
  type PackIndex,
  type Progress,
  type Unit,
} from '../../../packages/core/src/index.ts';
import {
  emptySnapshot,
  migrate,
  progressKey,
  type Child,
  type Db,
  type PrintedSheet,
  type ShelfEntry,
  type Snapshot,
  type StoreName,
} from './db.ts';

export type Listener = () => void;

export interface Store {
  get(): Snapshot;
  subscribe(fn: Listener): () => void;
  /** last write that failed; the data is still in memory and in the next backup */
  saveError(): string | null;
  addChild(c: { name: string; band: BandId; avatar: string; color: string }): Child;
  updateChild(id: string, patch: Partial<Omit<Child, 'id' | 'created'>>): void;
  removeChild(id: string): void;
  resetProgress(childId: string): void;
  addPack(pack: Pack, kids: string[], testDate: string | null, hidden: string[]): ShelfEntry;
  updatePack(id: string, patch: Partial<Pick<ShelfEntry, 'kids' | 'hidden'>>): void;
  removePack(id: string): void;
  progress(childId: string, packId: string): Progress;
  setTestDate(childId: string, packId: string, date: string | null): void;
  answer(childId: string, entry: ShelfEntry, u: Unit, res: AnswerResult, now: Date): void;
  markBackup(when: string): void;
  addPrinted(sheet: Omit<PrintedSheet, 'id'>): void;
  /** enters the results the parent ticked and forgets the sheet */
  enterResults(id: string, results: Record<number, boolean>, now: Date): number;
  dropPrinted(id: string): void;
  snoozeBackup(when: string): void;
  restore(s: Snapshot): Promise<void>;
  /** the pack as one child sees it: their age group, without hidden cards */
  idx(childId: string, entry: ShelfEntry): PackIndex;
}

const uid = (prefix: string) =>
  prefix + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

const localDay = (d: Date) =>
  d.getFullYear() +
  '-' +
  String(d.getMonth() + 1).padStart(2, '0') +
  '-' +
  String(d.getDate()).padStart(2, '0');
const localIso = (d: Date) => localDay(d) + 'T' + d.toTimeString().slice(0, 8);

export async function createStore(db: Db, today: string): Promise<Store> {
  let snap: Snapshot;
  const loaded = await db.load();
  if (loaded) snap = migrate(loaded);
  else {
    snap = emptySnapshot(today);
    await db.put('meta', 'app', snap.meta);
  }
  const listeners = new Set<Listener>();
  let error: string | null = null;
  const idxCache = new Map<string, PackIndex>();

  const changed = () => {
    snap = { ...snap };
    listeners.forEach((f) => f());
  };
  const write = (store: StoreName, key: string, value: unknown) =>
    db.put(store, key, value).then(
      () => {
        if (error) {
          error = null;
          changed();
        }
      },
      (e: Error) => {
        error = e?.message || 'Speichern fehlgeschlagen';
        changed();
      },
    );
  const drop = (store: StoreName, key: string) =>
    db.del(store, key).catch((e: Error) => {
      error = e?.message || 'Löschen fehlgeschlagen';
      changed();
    });

  const progressOf = (childId: string, entry: ShelfEntry): Progress => {
    const key = progressKey(childId, entry.id);
    if (!snap.progress[key]) snap.progress[key] = newProgress(entry.pack);
    return snap.progress[key];
  };

  const store: Store = {
    get: () => snap,
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    saveError: () => error,

    addChild(c) {
      const child: Child = { id: uid('kind'), created: new Date().toISOString(), ...c };
      snap.children = [...snap.children, child];
      write('children', child.id, child);
      changed();
      return child;
    },
    updateChild(id, patch) {
      snap.children = snap.children.map((c) => (c.id === id ? { ...c, ...patch } : c));
      const c = snap.children.find((x) => x.id === id);
      if (c) write('children', id, c);
      idxCache.clear();
      changed();
    },
    removeChild(id) {
      snap.children = snap.children.filter((c) => c.id !== id);
      drop('children', id);
      for (const key of Object.keys(snap.progress))
        if (key.startsWith(id + '|')) {
          delete snap.progress[key];
          drop('progress', key);
        }
      snap.packs = snap.packs.map((p) =>
        p.kids.includes(id) ? { ...p, kids: p.kids.filter((k) => k !== id) } : p,
      );
      snap.packs.forEach((p) => write('packs', p.id, p));
      changed();
    },
    resetProgress(childId) {
      for (const key of Object.keys(snap.progress))
        if (key.startsWith(childId + '|')) {
          const old = snap.progress[key];
          const entry = snap.packs.find((p) => p.id === old.packId);
          if (!entry) continue;
          const fresh = newProgress(entry.pack);
          fresh.examDate = old.examDate;
          snap.progress[key] = fresh;
          write('progress', key, fresh);
        }
      changed();
    },

    addPack(pack, kids, testDate, hidden) {
      // The same pack added again replaces the old copy but keeps the progress.
      const id = pack.pack.id;
      const entry: ShelfEntry = { id, pack, added: new Date().toISOString(), kids, hidden };
      snap.packs = [...snap.packs.filter((p) => p.id !== id), entry];
      write('packs', id, entry);
      for (const k of kids) {
        const p = progressOf(k, entry);
        p.examDate = testDate;
        write('progress', progressKey(k, id), p);
      }
      idxCache.clear();
      changed();
      return entry;
    },
    updatePack(id, patch) {
      snap.packs = snap.packs.map((p) => (p.id === id ? { ...p, ...patch } : p));
      const e = snap.packs.find((p) => p.id === id);
      if (e) write('packs', id, e);
      idxCache.clear();
      changed();
    },
    removePack(id) {
      snap.packs = snap.packs.filter((p) => p.id !== id);
      drop('packs', id);
      for (const key of Object.keys(snap.progress))
        if (key.endsWith('|' + id)) {
          delete snap.progress[key];
          drop('progress', key);
        }
      idxCache.clear();
      changed();
    },

    progress(childId, packId) {
      const entry = snap.packs.find((p) => p.id === packId);
      if (!entry) throw new Error('Unbekanntes Lernpaket ' + packId);
      return progressOf(childId, entry);
    },
    setTestDate(childId, packId, date) {
      const p = store.progress(childId, packId);
      p.examDate = date || null;
      write('progress', progressKey(childId, packId), p);
      changed();
    },
    answer(childId, entry, u, res, now) {
      const p = progressOf(childId, entry);
      const day = localDay(now);
      if (!p.planStart) p.planStart = day;
      record(p, u, res, day, store.idx(childId, entry), localIso(now));
      write('progress', progressKey(childId, entry.id), p);
      changed();
    },

    markBackup(when) {
      snap.meta = { ...snap.meta, lastBackup: when, backupSnoozed: null };
      write('meta', 'app', snap.meta);
      changed();
    },
    addPrinted(sheet) {
      const entry: PrintedSheet = { id: uid('blatt'), ...sheet };
      const printed = [entry, ...(snap.meta.printed || [])].slice(0, 12);
      snap.meta = { ...snap.meta, printed };
      write('meta', 'app', snap.meta);
      changed();
    },
    enterResults(id, results, now) {
      const sheet = (snap.meta.printed || []).find((x) => x.id === id);
      let n = 0;
      if (sheet?.childId) {
        const entry = snap.packs.find((p) => p.id === sheet.packId);
        if (entry)
          for (const it of sheet.items) {
            const ok = results[it.n];
            const u = store.idx(sheet.childId, entry).byId[it.unit];
            if (ok === undefined || !u) continue;
            store.answer(sheet.childId, entry, u, { ok, level: it.level, format: 'paper' }, now);
            n++;
          }
      }
      store.dropPrinted(id);
      return n;
    },
    dropPrinted(id) {
      snap.meta = { ...snap.meta, printed: (snap.meta.printed || []).filter((x) => x.id !== id) };
      write('meta', 'app', snap.meta);
      changed();
    },
    snoozeBackup(when) {
      snap.meta = { ...snap.meta, backupSnoozed: when };
      write('meta', 'app', snap.meta);
      changed();
    },
    async restore(s) {
      const next = migrate(s);
      await db.replace(next);
      snap = next;
      idxCache.clear();
      error = null;
      changed();
    },

    idx(childId, entry) {
      const child = snap.children.find((c) => c.id === childId);
      const band = child?.band ?? entry.pack.learner.band;
      const key = `${entry.id}|${entry.added}|${band}|${entry.hidden.join(',')}`;
      let i = idxCache.get(key);
      if (!i) {
        const hidden = new Set(entry.hidden);
        const pack: Pack = {
          ...entry.pack,
          learner: { ...entry.pack.learner, band },
          units: entry.pack.units.filter((u) => !hidden.has(u.id)),
        };
        i = index(pack);
        idxCache.set(key, i);
      }
      return i;
    },
  };
  return store;
}

export { localDay, localIso };
