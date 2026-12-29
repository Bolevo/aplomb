// A new version is fetched and installed in the background (the service worker). The page open at that
// moment is still the old one: it is loaded again as soon as nothing is under way, so that the person
// sees the new version the first time they open the app, not the second.
import { effect, signal, type ReadonlySignal } from '@preact/signals';
import { chez } from './donnees/garde';

const REPOS_MS = 800;
/** once the app has read what it opens with, and before it starts keeping the sounds (son/horsLigne.ts) */
const OUVERTURE_MS = 3000;
/** the version this tab has been loaded again for: once each, whatever the browser then shows */
const CLE = chez('rechargee');
const dite = (page: Document) => page.querySelector('meta[name="version"]')?.getAttribute('content') ?? '';

/** `libre`: nothing on screen would be lost. */
export function suivreVersion(libre: ReadonlySignal<boolean>): () => void {
  const sw = navigator.serviceWorker as ServiceWorkerContainer | undefined;
  if (!sw) return () => {};
  const nouvelle = signal('');
  // The page kept by the service worker in charge is the one a reload would show: compared with this one,
  // on opening too, since on a slow device the worker can take over before the app listens. Not more often:
  // each reading keeps the worker in charge busy, and the next one waits until it is not.
  const comparer = async () => {
    if (!sw.controller) return;
    const v = dite(new DOMParser().parseFromString(await (await fetch('./index.html')).text(), 'text/html'));
    if (v && v !== dite(document) && v !== sessionStorage.getItem(CLE)) nouvelle.value = v;
  };
  const regarder = () => void comparer().catch(() => {});
  // Asked on opening: by itself the browser waits until nothing is read any more, and the sounds are read for minutes.
  // Not at the very first moment: a new version that arrives while the app is reading its files can be left waiting by
  // Chrome, for half a minute. An app left open for days asks again each time it comes back.
  const revenue = () => {
    if (!document.hidden) void sw.getRegistration().then((r) => r?.update()).catch(() => {});
  };
  regarder();
  const ouverture = setTimeout(revenue, OUVERTURE_MS);
  sw.addEventListener('controllerchange', regarder);
  document.addEventListener('visibilitychange', revenue);
  // after a moment of rest: leaving a session also steps back in the browser's history, which would
  // cancel a reload asked for at the same instant
  const fin = effect(() => {
    const v = nouvelle.value;
    if (!v || !libre.value) return;
    const attente = setTimeout(() => {
      sessionStorage.setItem(CLE, v);
      location.reload();
    }, REPOS_MS);
    return () => clearTimeout(attente);
  });
  return () => {
    fin();
    clearTimeout(ouverture);
    sw.removeEventListener('controllerchange', regarder);
    document.removeEventListener('visibilitychange', revenue);
  };
}
