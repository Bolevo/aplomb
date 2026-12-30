// Offline: the sounds are kept by the service worker the first time each is read (vite.config.ts).
// Once the app has been open a moment, the missing ones are read, one after the other, so that a
// session never needs the network. Not on a phone's mobile data (40 MB), nor where the person asked to
// spare the connection: there, a sound is kept when it is heard. Safari and Firefox do not say what the
// connection is: there, the other musics come on their day.
import type { Plage } from '../contrat';
import { tousLesSons } from '../modules';

export function garderSons(seance: () => string[], duJour: (p: Plage) => boolean) {
  const sw = navigator.serviceWorker as ServiceWorkerContainer | undefined;
  if (!sw || !('caches' in window)) return;
  const reseau = (navigator as Navigator & { connection?: { saveData?: boolean; type?: string } }).connection;
  const lire = async (adresse: string) => {
    // the name Workbox gives to what it keeps: that of the address, as for the rest (donnees/garde.ts)
    const cache = await caches.open(`workbox-runtime-${adresse}`);
    const la = new Set((await cache.keys()).map((r) => r.url));
    const { aujourdhui, ensuite } = tousLesSons(seance(), duJour);
    const entiere = (u: string) => new URL(u, document.baseURI).href;
    // those of an older version of the app
    const connus = new Set([...aujourdhui, ...ensuite].map(entiere));
    for (const u of la) if (!connus.has(u)) void cache.delete(u);
    // (loaded again past the service worker, nothing read here would be kept)
    if (reseau?.saveData || reseau?.type === 'cellular' || !sw.controller) return;
    for (const u of (reseau ? [...aujourdhui, ...ensuite] : aujourdhui).map(entiere)) {
      if (la.has(u)) continue;
      if (!navigator.onLine) return;
      // a new version of the app waits for these readings to stop; it goes on with them once open
      if ((await sw.getRegistration())?.waiting) return;
      await fetch(u, { priority: 'low' } as RequestInit)
        .then((r) => r.arrayBuffer())
        .catch(() => {});
    }
  };
  void sw.ready.then((r) => setTimeout(() => void lire(r.scope).catch(() => {}), 8000));
}
