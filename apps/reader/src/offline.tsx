/** Offline use: registers the service worker and offers an update when a new version is ready. */
import { useEffect, useState } from 'preact/hooks';
import { Button, Icon } from '../../../packages/ui/src/index.ts';

let waiting: ServiceWorker | null = null;
const listeners = new Set<() => void>();
const announce = (w: ServiceWorker) => {
  waiting = w;
  listeners.forEach((f) => f());
};

/** Only over http(s); the single-file version opened from disk has no service worker. */
export function registerOffline() {
  if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;
  if (location.hostname === 'localhost' && new URLSearchParams(location.search).has('ohne-sw'))
    return;
  navigator.serviceWorker
    .register('./sw.js', { scope: './' })
    .then((reg) => {
      if (reg.waiting && navigator.serviceWorker.controller) announce(reg.waiting);
      reg.addEventListener('updatefound', () => {
        const nw = reg.installing;
        nw?.addEventListener('statechange', () => {
          if (nw.state === 'installed' && navigator.serviceWorker.controller) announce(nw);
        });
      });
      // look for a new version when the app comes back to the front
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') reg.update().catch(() => undefined);
      });
    })
    .catch(() => undefined);
  // Reload only when a new version takes over, not when the first version starts.
  const hadController = !!navigator.serviceWorker.controller;
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloaded || !hadController) return;
    reloaded = true;
    location.reload();
  });
}

export function UpdateBanner() {
  const [w, setW] = useState(waiting);
  useEffect(() => {
    const f = () => setW(waiting);
    listeners.add(f);
    return () => {
      listeners.delete(f);
    };
  }, []);
  if (!w) return null;
  return (
    <div class="notice notice--good banner row between wrap gap8" role="status">
      <span class="row gap8 center-y">
        <Icon name="sparkle" /> Eine neue Version von KompassMe ist da.
      </span>
      <Button variant="secondary" icon="refresh" onClick={() => w.postMessage('aktualisieren')}>
        Jetzt aktualisieren
      </Button>
    </div>
  );
}
