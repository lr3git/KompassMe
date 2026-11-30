/** Shared access to the store from every screen. */
import { createContext } from 'preact';
import { useContext, useEffect, useState } from 'preact/hooks';
import type { Snapshot } from './db.ts';
import { localDay, type Store } from './store.ts';

export const StoreContext = createContext<Store | null>(null);

export function useStore(): Store {
  const s = useContext(StoreContext);
  if (!s) throw new Error('Store fehlt');
  return s;
}

/** The current data; the screen re-renders on every change. */
export function useSnap(): Snapshot {
  const store = useStore();
  const [snap, setSnap] = useState(store.get());
  useEffect(() => store.subscribe(() => setSnap(store.get())), [store]);
  return snap;
}

/** Today's date on this device. Tests can pin it with ?heute=2026-12-01. */
export function today(): string {
  const pinned = new URLSearchParams(location.search).get('heute');
  return pinned && /^\d{4}-\d{2}-\d{2}$/.test(pinned) ? pinned : localDay(new Date());
}

/** The current time; with a pinned date, the time of day on that date. */
export function now(): Date {
  const d = new Date();
  const t = today();
  if (t === localDay(d)) return d;
  const [y, m, day] = t.split('-').map(Number);
  return new Date(y, m - 1, day, d.getHours(), d.getMinutes(), d.getSeconds());
}
