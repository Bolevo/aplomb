// Simule des mois d’usage, pour vérifier ce que les réglages produisent vraiment.
import { EXERCICES, composer } from '../index';
import { dureeTotale } from '../composer';
import { hasard } from '../commun';
import type { Demande, SeanceFaite } from '../types';

export interface Profil { niveau: number; assiduite: number; materiel: string[]; tapis?: boolean; minutes: number; accent?: string; echec: number }

const jour = (n: number) => new Date(Date.UTC(2027, 0, 1 + n)).toISOString().slice(0, 10);

export function simuler(p: Profil, jours: number, graine = 1) {
  const r = hasard(graine);
  const historique: SeanceFaite[] = [];
  const seances = [];
  for (let n = 0; n < jours; n++) {
    if (r() > p.assiduite) continue;
    const d: Demande = { jour: jour(n), minutes: p.minutes, accent: p.accent, materiel: p.materiel, ...(p.tapis === false ? { tapis: false } : {}), exclus: [], favoris: [], niveau: p.niveau, historique };
    const s = composer(d);
    seances.push({ n, s });
    historique.push({
      id: s.id, jour: d.jour, debut: 0, duree: dureeTotale(s.etapes), compte: true, accent: s.accent, theme: s.theme, niveau: s.niveau,
      etapes: s.etapes.map((e) => ({ ex: e.ex, cote: e.cote, duree: e.duree, niveau: e.niveau, variante: e.variante, fait: r() < p.echec * Math.max(0, EXERCICES[e.ex]!.niveau - 2) ? 0.5 : 1 })),
    });
  }
  return { historique, seances, fin: { jour: jour(jours), minutes: p.minutes, materiel: p.materiel, ...(p.tapis === false ? { tapis: false } : {}), exclus: [], favoris: [], niveau: p.niveau, historique } as Demande };
}

