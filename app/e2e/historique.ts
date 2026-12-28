import type { Page } from '@playwright/test';

export interface Faite {
  id: string;
  jour: string;
  debut: number;
  duree: number;
  compte: boolean;
  accent: string;
  theme?: string;
  ressenti?: number;
  etapes: { ex: string; fait: number; duree: number }[];
}

/** The sessions the device keeps, read as another page would. */
export const lireGardees = (p: Page) =>
  p.evaluate(
    () =>
      new Promise<Faite[]>((ok, ko) => {
        const r = indexedDB.open('/#seances');
        r.onerror = ko;
        r.onsuccess = () => {
          const q = r.result.transaction('seances').objectStore('seances').getAll();
          q.onsuccess = () => (r.result.close(), ok(q.result));
        };
      }),
  );
/** Adds sessions behind the app's back: seen when it is opened again, or comes back on screen. */
export const garderFaites = (p: Page, l: Faite[]) =>
  p.evaluate(
    (l) =>
      new Promise<void>((ok, ko) => {
        const r = indexedDB.open('/#seances');
        r.onerror = ko;
        r.onsuccess = () => {
          const x = r.result.transaction('seances', 'readwrite');
          for (const s of l) x.objectStore('seances').put(s, s.id);
          x.oncomplete = () => (r.result.close(), ok());
        };
      }),
    l,
  );
/** The app's own day, where the browser is: it ends at four in the morning. */
export const jourDe = (p: Page) => p.evaluate(() => new Date(Date.now() - 4 * 3600_000).toLocaleDateString('sv'));
export const faite = (jour: string, p: Partial<Faite> = {}): Faite => {
  const debut = Date.parse(`${jour}T10:00:00Z`);
  return { id: `${jour}-essai-${debut.toString(36)}`, jour, debut, duree: 900, compte: true, accent: 'equilibre', etapes: [{ ex: 'squat', fait: 1, duree: 40 }], ...p };
};
