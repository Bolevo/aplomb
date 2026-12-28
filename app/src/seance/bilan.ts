// What remains of a session once it is over: what was done of it, for how long, and whether it counts.
import type { EtapeFaite, SeanceFaite } from '../contrat';
import type { EnCours } from '../donnees/enCours';
import { friseDe } from './frise';

type Faite = Pick<EnCours, 'seance' | 'faits'>;

/** Share of the session's effort really done, 0..1. */
export function partFaite({ seance, faits }: Faite): number {
  const total = seance.etapes.reduce((s, e) => s + e.duree, 0);
  return total ? Math.min(1, seance.etapes.reduce((s, e, i) => s + Math.min(e.duree, faits[i] || 0), 0) / total) : 0;
}
/** Seconds of the steps begun: effort done, and getting into place for them. */
export const tempsPasse = ({ seance, faits }: Faite) => seance.etapes.reduce((a, e, i) => a + (faits[i] ? faits[i] + e.prep : 0), 0);

/** The last effort is over: only the closing bowl is left, which nobody has to wait for. */
export const estAuBout = ({ seance, t }: Pick<EnCours, 'seance' | 't'>) => t >= (friseDe(seance).segments.at(-1)?.t1 ?? Infinity);

/** The session of its day? Gone through to the end, unless most of it was skipped; left on the way, from half of it. */
export const compteCommeFaite = (e: Faite & { t: number }) => partFaite(e) >= (estAuBout(e) ? 0.3 : 0.5);

/** What was done of a session: `faits[i]`, seconds of effort of step i. */
export function bilanDe({ seance, faits, debut, jour }: Omit<EnCours, 't' | 'vu'>, compte: boolean): SeanceFaite {
  const etapes: EtapeFaite[] = [];
  // a step passed over on the way to a later one is kept, at 0: it is proposed less often
  const derniere = seance.etapes.reduce((d, e, i) => ((faits[i] || 0) >= e.duree * 0.05 ? i : d), -1);
  seance.etapes.forEach((e, i) => {
    const fait = Math.min(1, Math.round(((faits[i] || 0) / Math.max(1, e.duree)) * 100) / 100);
    if (fait < 0.05 && i > derniere) return; // not reached
    etapes.push({ ex: e.ex, ...(e.cote ? { cote: e.cote } : {}), fait: fait < 0.05 ? 0 : fait, duree: e.duree, ...(e.niveau != null ? { niveau: e.niveau } : {}), ...(e.variante ? { variante: e.variante } : {}) });
  });
  // places and pauses between exercises included, but not the time away
  const duree = Math.min(friseDe(seance).total, tempsPasse({ seance, faits }));
  // its own id, whatever the day and the device: two sessions can be made from the same one, not begin at the same moment
  return { id: `${seance.id}-${debut.toString(36)}`, jour, debut, duree: Math.round(duree), compte, accent: seance.accent, ...(seance.theme ? { theme: seance.theme } : {}), ...(seance.niveau != null ? { niveau: seance.niveau } : {}), etapes };
}
