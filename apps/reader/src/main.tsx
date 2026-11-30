/** Starts the app: opens the local database (or memory when the browser forbids storage). */
import { render } from 'preact';
import { App } from './app.tsx';
import { today } from './context.ts';
import { openDb, type Db } from './db.ts';
import { registerOffline } from './offline.tsx';
import { createStore } from './store.ts';

/** Keeps data in memory only; used when IndexedDB is not available. */
function memoryDb(): Db {
  return {
    load: async () => null,
    put: async () => undefined,
    del: async () => undefined,
    replace: async () => undefined,
    close: () => undefined,
  };
}

async function start() {
  const root = document.getElementById('app')!;
  let db: Db,
    memoryOnly = false;
  try {
    db = await openDb();
  } catch {
    db = memoryDb();
    memoryOnly = true;
  }
  try {
    const store = await createStore(db, today());
    render(<App store={store} memoryOnly={memoryOnly} />, root);
  } catch (e) {
    root.innerHTML = '';
    const p = document.createElement('p');
    p.className = 'screen notice notice--try';
    p.textContent =
      'KompassMe konnte die gespeicherten Daten nicht öffnen: ' +
      ((e as Error).message || String(e)) +
      ' Bitte lade die Seite neu.';
    root.appendChild(p);
  }
  registerOffline();
}

start();
