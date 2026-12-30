// Ce que le corps encaisse au fil d'une séance et d'une semaine : quand vient l'effort, combien il dure, à quel rythme il monte.
import { describe, expect, it } from 'vitest';
import { composer, EXERCICES, NIVEAUX } from '../index';
import { COEUR, dureeCycle, estCardio, LIGNEES, NIVEAU, REGLAGES } from '../commun';
import { simuler } from '../outils/simuler';
import type { Etape, Exercice, Seance } from '../types';

type Pas = Etape & { e: Exercice };
const pas = (s: Seance): Pas[] => s.etapes.map((x) => ({ ...x, e: EXERCICES[x.ex]! }));
const corps = (s: Seance) => pas(s).filter((x) => x.bloc === 'corps');
const vif = (e: Exercice) => e.effort >= 5 || e.sollicite.includes('impact');

const simulees = new Map<string, { n: number; s: Seance }[]>();
/** Un mois, tous les jours, calculé une seule fois par routine, niveau et durée ; `graine` : une autre personne. */
function mois(accent: string, niveau: number, minutes = 15, graine = 1) {
  const cle = `${accent} ${niveau} ${minutes} ${graine}`;
  if (!simulees.has(cle)) simulees.set(cle, simuler({ accent, niveau, assiduite: 1, materiel: [], minutes, echec: 0.05 }, 30, graine).seances);
  return simulees.get(cle)!;
}
const cas = (accents: string[], minutes = [15]) => accents.flatMap((a) => NIVEAUX.flatMap(({ id }) => minutes.map((m) => [a, id, m] as const)));
const part = <T,>(l: T[], f: (x: T) => boolean) => l.filter(f).length / l.length;

describe('l’effort attend que le corps soit chaud', () => {
  it.each(cas(['equilibre', 'muscle', 'cardio', 'pilates', 'jambes', 'haut', 'haut-du-corps']))('%s, niveau %i, %i minutes', (accent, niveau, minutes) => {
    const chaud = Math.min(REGLAGES.chauffe.max, REGLAGES.chauffe.part * minutes * 60);
    const tot = mois(accent, niveau, minutes).filter(({ s }) => {
      let t = 0;
      return pas(s).some((x) => {
        const debut = t + x.prep;
        t = debut + x.duree;
        return vif(x.e) && debut < 0.75 * chaud;
      });
    });
    expect(tot.map(({ n }) => n)).toEqual([]);
  });
});

describe('une série a une fin', () => {
  it('aucune tenue ni aucun mouvement ne s’éternise, à aucun niveau', () => {
    const { tenue, mouvement } = REGLAGES.serie;
    for (const [accent, niveau, minutes] of cas(['equilibre', 'abdos', 'dos'], [10, 30])) for (const { s } of mois(accent, niveau, minutes)) for (const x of corps(s)) {
      if (!COEUR.includes(x.e.famille)) continue;
      const max = Math.max(x.e.mode === 'tenue' ? tenue : mouvement, x.e.doses[2] * dureeCycle(x.e));
      expect(x.duree, `${x.ex}, ${accent} ${niveau}`).toBeLessThanOrEqual(max);
    }
  });

  it('aucune fiche ne demande de tenir plus longtemps que la limite', () => {
    for (const e of Object.values(EXERCICES)) if (COEUR.includes(e.famille) && e.mode === 'tenue') expect(e.doses[2] * dureeCycle(e), e.id).toBeLessThanOrEqual(REGLAGES.serie.tenue);
  });

  it('un niveau plus haut n’allonge pas ce qui est facile', () => {
    for (const niveau of [1, 2]) for (const { s } of mois('abdos', niveau, 10)) for (const x of corps(s)) {
      if (x.e.effort < 3) expect(x.duree, x.ex).toBeLessThanOrEqual(Math.ceil(1.3 * x.e.doses[2]) * dureeCycle(x.e));
    }
  });

  it('rarement plus de trois minutes de suite sur les mains, ou plus de deux et demie à plat ventre', () => {
    const plusLongue = (s: Seance, sur: (e: Exercice) => boolean) => {
      let t = 0, max = 0;
      for (const x of pas(s)) if (x.bloc !== 'retour') max = Math.max(max, (t = sur(x.e) ? t + x.prep + x.duree : 0));
      return max;
    };
    for (const [accent, niveau, minutes] of cas(['equilibre', 'muscle', 'pilates', 'dos', 'haut-du-corps'])) {
      const l = [1, 2, 3].flatMap((graine) => mois(accent, niveau, minutes, graine)); // un mois ne suffit pas pour dire « rarement »
      expect(part(l, ({ s }) => plusLongue(s, (e) => e.sollicite.includes('poignets')) > 180), `${accent} ${niveau}, mains`).toBeLessThan(0.1);
      expect(part(l, ({ s }) => plusLongue(s, (e) => e.position === 'ventre') > 150), `${accent} ${niveau}, ventre`).toBeLessThan(0.15);
    }
  });
});

describe('la semaine', () => {
  it('le cardio se sent : un geste au moins aussi soutenu que le niveau le demande', () => {
    for (const [accent, niveau] of cas(['equilibre', 'cardio'])) {
      const fortes = mois(accent, niveau).filter(({ s }) => s.recette !== 'doux');
      const vise = Math.min(4, Math.round(NIVEAU(niveau).vise));
      expect(part(fortes, ({ s }) => corps(s).some((x) => estCardio(x.e) && ((x.e.cardio ?? 0) >= 3 || x.e.effort >= vise))), `${accent} ${niveau}`).toBeGreaterThan(0.9);
    }
  });

  it('le gainage latéral ne manque jamais longtemps, à aucun niveau', () => {
    for (const [accent, niveau] of cas(['equilibre', 'equilibre-sans-cardio', 'pilates'])) {
      let dernier = -1, trou = 0;
      for (const { n, s } of mois(accent, niveau)) if (pas(s).some((x) => x.e.lignee === 'lateral')) (trou = Math.max(trou, n - dernier), (dernier = n));
      expect(trou, `${accent} ${niveau}`).toBeLessThanOrEqual(REGLAGES.assidus.lateral + 2);
    }
  });

  it('« Dos » : toujours ses deux gestes de contrôle, jamais le dos creusé à fond', () => {
    for (const [accent, niveau] of cas(['dos'])) for (const { n, s } of mois(accent, niveau)) {
      const l = corps(s).map((x) => x.e.lignee);
      expect(l, `niveau ${niveau}, jour ${n}`).toEqual(expect.arrayContaining(['oiseau-chien', 'lateral']));
      expect(l).not.toContain('superman');
    }
  });
});

describe('la pente au fil des mois', () => {
  it('sans rien toucher, on progresse encore après trois mois, sans jamais bondir', () => {
    for (const niveau of [-1, 0, 1]) {
      const { seances } = simuler({ niveau, assiduite: 0.85, materiel: [], minutes: 15, echec: 0.03 }, 180);
      const fortes = seances.filter(({ s }) => s.recette !== 'doux').map(({ n, s }) => ({ n, corps: corps(s) }));
      const moyenne = (de: number, a: number, f: (x: Pas) => number) => {
        const l = fortes.filter(({ n }) => n >= de && n < a).flatMap((x) => x.corps);
        return l.reduce((t, x) => t + f(x) * x.duree, 0) / l.reduce((t, x) => t + x.duree, 0);
      };
      const mesure = (f: (x: Pas) => number) => [[0, 10], [25, 55], [85, 115], [145, 180]].map(([de, a]) => moyenne(de!, a!, f)) as [number, number, number, number];
      const [durs, longs] = [mesure((x) => x.e.niveau), mesure((x) => x.duree)];
      const dit = `niveau ${niveau} : ${durs.map((x) => x.toFixed(2))} ; ${longs.map((x) => x.toFixed(0))} s`;
      expect(durs[1], dit).toBeGreaterThan(durs[0] + 0.2);
      expect(durs[2], dit).toBeGreaterThan(durs[1]);
      // Au plafond de son niveau, ce sont les séries qui s'allongent.
      expect(durs[3] * longs[3], dit).toBeGreaterThan(durs[2] * longs[2]);
      expect(durs[3], dit).toBeGreaterThan(durs[0] + 0.4);
      // D'une fois à la suivante, une lignée ne monte que d'une variante.
      const vus = new Map<string, number>();
      for (const { corps: l } of fortes) for (const x of l) {
        const avant = vus.get(x.e.lignee);
        if (avant !== undefined) expect(x.e.rang - avant, `${x.ex}, niveau ${niveau}`).toBeLessThanOrEqual(1);
        vus.set(x.e.lignee, Math.max(avant ?? 0, x.e.rang));
      }
    }
  });

  it('les notes d’une lignée ne redescendent pas : plus dur demande au moins autant d’effort', () => {
    for (const exos of LIGNEES.values()) exos.forEach((e, i) => expect(e.effort, e.id).toBeGreaterThanOrEqual(exos[i - 1]?.effort ?? 0));
  });

  it('« Trop facile » deux fois de suite, et la séance suivante demande davantage', () => {
    const { historique, fin } = simuler({ niveau: 0, assiduite: 1, materiel: [], minutes: 15, echec: 0 }, 2);
    const effort = (h: typeof historique) => {
      let t = 0;
      for (let graine = 0; graine < 20; graine++) for (const x of corps(composer({ ...fin, historique: h, graine }))) t += x.e.effort * x.duree;
      return t;
    };
    expect(effort(historique.map((s) => ({ ...s, ressenti: -1 as const })))).toBeGreaterThan(effort(historique));
  });
});
