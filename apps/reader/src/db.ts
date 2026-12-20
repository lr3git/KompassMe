/**
 * Local storage of the app in IndexedDB: children, packs, progress and app settings.
 * Everything stays on this device. The whole family's data is small, so it is loaded into
 * memory at start and every change is written straight back.
 */
import type { BandId, Pack, Progress } from '../../../packages/core/src/index.ts';

/** Version of the saved data layout. Raise it and add a step to `migrate` when the layout changes. */
export const DATA_VERSION = 1;
const DB_NAME = 'kompassme';
const DB_VERSION = 1;
export const STORES = ['meta', 'children', 'packs', 'progress'] as const;
export type StoreName = (typeof STORES)[number];

export interface Child {
  id: string;
  name: string;
  /** avatar picture id from avatars.ts */
  avatar: string;
  /** one of the avatar colours */
  color: string;
  band: BandId;
  created: string;
}

export interface ShelfEntry {
  id: string;
  pack: Pack;
  added: string;
  /** children who learn this pack */
  kids: string[];
  /** units the parent hid in the card review */
  hidden: string[];
}

export interface Meta {
  dataVersion: number;
  created: string;
  lastBackup: string | null;
  /** last time the backup reminder was dismissed */
  backupSnoozed: string | null;
  /** sheets printed lately, so the parent can enter the results afterwards (newest first) */
  printed?: PrintedSheet[];
}

export interface PrintedSheet {
  id: string;
  packId: string;
  childId: string | null;
  title: string;
  made: string;
  /** the items behind cards; only these can be entered */
  items: { n: number; unit: string; level: number; prompt: string; answer: string }[];
}

export interface Snapshot {
  meta: Meta;
  children: Child[];
  packs: ShelfEntry[];
  /** key: childId|packId */
  progress: Record<string, Progress>;
}

export const progressKey = (childId: string, packId: string) => `${childId}|${packId}`;

export const emptySnapshot = (today: string): Snapshot => ({
  meta: { dataVersion: DATA_VERSION, created: today, lastBackup: null, backupSnoozed: null },
  children: [],
  packs: [],
  progress: {},
});

/** Brings data saved by an older app version up to the current layout. */
export function migrate(s: Snapshot): Snapshot {
  const v = s.meta?.dataVersion ?? 1;
  if (v > DATA_VERSION)
    throw new Error(
      'Diese Daten stammen von einer neueren App-Version. Bitte lade die Seite neu, damit die neue Version startet.',
    );
  // Future steps go here: if (v < 2) { … }
  return { ...s, meta: { ...s.meta, dataVersion: DATA_VERSION } };
}

export interface Db {
  load(): Promise<Snapshot | null>;
  put(store: StoreName, key: string, value: unknown): Promise<void>;
  del(store: StoreName, key: string): Promise<void>;
  /** replaces everything (restore from a backup) */
  replace(s: Snapshot): Promise<void>;
  close(): void;
}

const req = <T>(r: IDBRequest<T>) =>
  new Promise<T>((ok, fail) => {
    r.onsuccess = () => ok(r.result);
    r.onerror = () => fail(r.error);
  });
const done = (tx: IDBTransaction) =>
  new Promise<void>((ok, fail) => {
    tx.oncomplete = () => ok();
    tx.onerror = () => fail(tx.error);
    tx.onabort = () => fail(tx.error || new Error('Speichern abgebrochen'));
  });

export async function openDb(factory: IDBFactory = indexedDB, name = DB_NAME): Promise<Db> {
  const open = factory.open(name, DB_VERSION);
  open.onupgradeneeded = () => {
    const db = open.result;
    for (const s of STORES) if (!db.objectStoreNames.contains(s)) db.createObjectStore(s);
  };
  const db = await req(open);
  const all = async (store: StoreName) => {
    const tx = db.transaction(store, 'readonly');
    const os = tx.objectStore(store);
    const [keys, values] = await Promise.all([req(os.getAllKeys()), req(os.getAll())]);
    return keys.map((k, i) => [String(k), values[i]] as [string, unknown]);
  };
  return {
    async load() {
      const meta = await all('meta');
      if (!meta.length) return null;
      const s: Snapshot = {
        meta: meta.find(([k]) => k === 'app')?.[1] as Meta,
        children: (await all('children')).map(([, v]) => v as Child),
        packs: (await all('packs')).map(([, v]) => v as ShelfEntry),
        progress: Object.fromEntries(await all('progress')) as Record<string, Progress>,
      };
      s.children.sort((a, b) => a.created.localeCompare(b.created) || a.name.localeCompare(b.name));
      s.packs.sort((a, b) => a.added.localeCompare(b.added));
      return s;
    },
    async put(store, key, value) {
      const tx = db.transaction(store, 'readwrite');
      tx.objectStore(store).put(value, key);
      await done(tx);
    },
    async del(store, key) {
      const tx = db.transaction(store, 'readwrite');
      tx.objectStore(store).delete(key);
      await done(tx);
    },
    async replace(s) {
      const tx = db.transaction([...STORES], 'readwrite');
      for (const st of STORES) tx.objectStore(st).clear();
      tx.objectStore('meta').put(s.meta, 'app');
      for (const c of s.children) tx.objectStore('children').put(c, c.id);
      for (const p of s.packs) tx.objectStore('packs').put(p, p.id);
      for (const [k, v] of Object.entries(s.progress)) tx.objectStore('progress').put(v, k);
      await done(tx);
    },
    close: () => db.close(),
  };
}

/** Asks the browser to keep the data even when space runs low. Safari may say no; that is fine. */
export async function askPersistent(): Promise<boolean> {
  try {
    if (navigator.storage?.persisted && (await navigator.storage.persisted())) return true;
    return (await navigator.storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}
