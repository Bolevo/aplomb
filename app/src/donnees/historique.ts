// The sessions done, on this device only (IndexedDB). They are the app's only memory of the person's
// progress: everything else is deduced from them (exercices/). Nothing breaks when days are missed or
// a session is erased.
import { createStore, promisifyRequest } from 'idb-keyval';
import type { SeanceFaite } from '../contrat';
import { chez } from './garde';
import { ecartJours } from './jour';

// One entry per session, added and removed one by one: two windows open at the same time do not undo
// what the other one keeps, and nothing is ever written over the whole.
const magasin = createStore(chez('seances'), 'seances');
/** What the device has not accepted yet: kept here, and tried again. */
const attente = new Map<string, SeanceFaite>();

/** The sessions kept; null when they cannot be read, which does not mean that there are none. */
export async function chargerHistorique(): Promise<SeanceFaite[] | null> {
  try {
    if (attente.size) await garderSeances([]);
    return fusionner(await magasin('readonly', (m) => promisifyRequest(m.getAll())), [...attente.values()]);
  } catch {
    return null;
  }
}
/** Adds these sessions, or replaces them by what they have become; false when the device refuses. */
export async function garderSeances(l: SeanceFaite[]): Promise<boolean> {
  for (const s of l) attente.set(s.id, s);
  const lot = [...attente.values()];
  try {
    await magasin('readwrite', (m) => {
      for (const s of lot) m.put(s, s.id);
      return promisifyRequest(m.transaction);
    });
  } catch {
    return false;
  }
  for (const s of lot) if (attente.get(s.id) === s) attente.delete(s.id);
  return true;
}
export async function oublierSeance(id: string): Promise<void> {
  attente.delete(id);
  await magasin('readwrite', (m) => promisifyRequest(m.delete(id))).catch(() => {});
}
export async function oublierTout(): Promise<void> {
  attente.clear();
  await magasin('readwrite', (m) => promisifyRequest(m.clear())).catch(() => {});
}

const jourValide = (j: unknown): j is string => {
  if (typeof j !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(j)) return false;
  const ms = Date.parse(`${j}T12:00:00Z`);
  return !Number.isNaN(ms) && new Date(ms).toISOString().slice(0, 10) === j;
};
/** Any saved or imported list, cleaned: damaged entries are left out, the oldest first. */
export function lireHistorique(brut: unknown): SeanceFaite[] {
  if (!Array.isArray(brut)) return [];
  const vus = new Set<string>();
  return brut
    .filter((s): s is SeanceFaite => !!s && typeof s === 'object' && typeof s.id === 'string' && jourValide(s.jour) && Number.isFinite(s.debut) && Number.isFinite(s.duree) && s.duree >= 0 && Array.isArray(s.etapes))
    .map((s) => ({
      ...s,
      compte: s.compte !== false,
      accent: String(s.accent ?? ''),
      ...(s.ressenti === -1 || s.ressenti === 0 || s.ressenti === 1 ? { ressenti: s.ressenti } : { ressenti: undefined }),
      etapes: s.etapes
        .filter((e) => e && typeof e.ex === 'string' && Number.isFinite(e.fait) && (e.duree === undefined || (Number.isFinite(e.duree) && e.duree >= 0)))
        .map((e) => ({ ...e, fait: Math.max(0, Math.min(1, e.fait)) })),
    }))
    .filter((s) => !vus.has(s.id) && vus.add(s.id))
    .sort((a, b) => a.jour.localeCompare(b.jour) || a.debut - b.debut);
}

/** Two lists in one: nothing lost, nothing twice; the first has the last word on a session both have. */
export const fusionner = (a: SeanceFaite[], b: SeanceFaite[]) => lireHistorique([...a, ...b]);

/** What tells one history from another, for what is deduced from it: its sessions, what counts, how they felt. */
export const empreinteDe = (h: SeanceFaite[]) => h.map((s) => `${s.id}${s.compte ? '' : '!'}${s.ressenti ?? ''}`).join();

export const feuilles = (h: SeanceFaite[], jour: string) => h.filter((s) => s.compte && ecartJours(s.jour, jour) >= 0 && ecartJours(s.jour, jour) < 30).length;
export const faiteLe = (h: SeanceFaite[], jour: string) => h.some((s) => s.compte && s.jour === jour);
export function dejaFait(h: SeanceFaite[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const s of h) for (const ex of new Set(s.etapes.filter((e) => e.fait > 0.5).map((e) => e.ex))) m.set(ex, (m.get(ex) ?? 0) + 1);
  return m;
}
