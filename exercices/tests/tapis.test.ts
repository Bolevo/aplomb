// Avec ou sans tapis : l'absence de tapis restreint le choix à ce qui se fait debout ; sa présence ne change rien à rien.
import { describe, expect, it } from 'vitest';
import { ACCENTS, ajuster, composer, EXERCICES, MATERIEL, NIVEAUX, programme, remplacer, varier, ZONES, type Demande, type Seance, type SeanceFaite } from '../index';
import { dureeTotale } from '../composer';
import { COEUR, hasard } from '../commun';
import { simuler } from '../outils/simuler';

const base: Demande = { jour: '2027-03-01', minutes: 15, materiel: [], exclus: [], favoris: [], historique: [] };
const DEBOUT = Object.values(EXERCICES).filter((e) => e.sansTapis).map((e) => e.id);
const r = hasard(11);
const un = <T,>(l: readonly T[]) => l[Math.floor(r() * l.length)]!;
const quelques = <T,>(l: readonly T[], p: number) => l.filter(() => r() < p);
/** Des mois de séances avec un tapis, des mois sans, et les deux. */
const avec = simuler({ niveau: 0, assiduite: 0.9, materiel: [], minutes: 15, echec: 0.05 }, 40).historique;
const sans = simuler({ niveau: 0, assiduite: 0.9, materiel: [], tapis: false, minutes: 15, echec: 0.05 }, 40).historique;
const PASSES: SeanceFaite[][] = [[], avec, sans, avec.map((s, i) => (i % 4 ? s : sans[i] ?? s))].map((h) => h.filter((s) => s.jour < base.jour));
const tirer = (n: number, plus: Partial<Demande> = {}) => Array.from({ length: n }, (_, graine): Demande => ({
  ...base, graine, historique: un(PASSES), accent: un(ACCENTS).id, niveau: un(NIVEAUX).id, minutes: un([5, 10, 15, 15, 20, 30]),
  materiel: quelques(MATERIEL.map((m) => m.id), 0.3), menager: r() < 0.3 ? quelques(ZONES.map((z) => z.id), 0.25) : [],
  exclus: r() < 0.3 ? quelques(Object.keys(EXERCICES), 0.1) : [], favoris: r() < 0.3 ? quelques(Object.keys(EXERCICES), 0.2) : [], ...plus,
}));
const dit = (d: Demande) => JSON.stringify({ ...d, historique: d.historique.length, exclus: d.exclus.length, favoris: d.favoris.length });
/** La séance, et tout ce que la personne peut en faire ensuite. */
const suites = (s: Seance, d: Demande): Seance[] => [s, ajuster(s, d.minutes + 10, 2, d), ajuster(s, 6, 0, d), ...s.etapes.slice(0, 10).flatMap((_, k) => [remplacer(s, k, d), varier(s, k, 1, d), varier(s, k, -1, d)])];

describe('avec un tapis', () => {
  it('les exercices qui tiennent lieu des gestes au sol n’existent pas, quoi qu’on en ait dit', () => {
    for (const d of tirer(60)) {
      const ecartes = { ...d, exclus: [...d.exclus, ...DEBOUT], favoris: d.favoris.filter((x) => !DEBOUT.includes(x)) };
      const s = composer(d);
      expect(composer(ecartes), dit(d)).toEqual(s);
      expect(composer({ ...d, tapis: true }), dit(d)).toEqual(s);
      expect(suites(s, ecartes), dit(d)).toEqual(suites(s, d));
      expect(s.etapes.filter((x) => EXERCICES[x.ex]!.sansTapis), dit(d)).toEqual([]);
    }
  });
});

describe('sans tapis', () => {
  it('ce qui se fait debout n’en parle pas, sinon il ne vient qu’avec', () => {
    const debout = Object.values(EXERCICES).filter((e) => e.position === 'debout');
    expect(debout.filter((e) => /tapis/.test(JSON.stringify([e.nom, e.paroles, e.detail, e.phases, e.accessoires])) !== (e.sansTapis === false)).map((e) => e.id)).toEqual([]);
    expect(Object.values(EXERCICES).filter((e) => e.sansTapis !== undefined && e.position !== 'debout')).toEqual([]);
  });

  it('rien au sol, ni en remplaçant, en durcissant ou en allongeant, et la durée est tenue', () => {
    for (const d of tirer(60, { tapis: false })) {
      const s = composer(d);
      for (const q of suites(s, d)) {
        expect(q.tapis, dit(d)).toBe(false);
        for (const x of q.etapes) expect(EXERCICES[x.ex]!.position, `${dit(d)} ${x.ex}`).toBe('debout');
      }
      expect(Math.abs(dureeTotale(s.etapes) - d.minutes * 60), dit(d)).toBeLessThanOrEqual(45);
      if (!d.exclus.includes('souffle-debout')) expect(s.etapes.at(-1)!.ex, dit(d)).toBe('souffle-debout');
    }
  });

  it('le programme de la semaine reste le même', () => {
    for (const historique of PASSES) expect(programme({ ...base, historique, tapis: false }, 14)).toEqual(programme({ ...base, historique }, 14));
  });

  it('chaque type de séance reste lui-même, varié, dès la première fois comme après des mois sur un tapis', () => {
    for (const historique of PASSES.slice(0, 3)) for (const { id: accent } of ACCENTS) for (const { id: niveau } of NIVEAUX) for (const graine of [1, 2, 3]) {
      const d = { ...base, historique, accent, routine: 'equilibre', niveau, graine, tapis: false };
      const s = composer(d), corps = s.etapes.filter((x) => x.bloc === 'corps').map((x) => ({ ...x, e: EXERCICES[x.ex]! }));
      const fois = Object.values(Object.groupBy(s.etapes.filter((x) => x.cote !== 'G'), (x) => x.ex)).map((l) => l!.length);
      const nom = `${accent}, niveau ${niveau}, ${historique.length} séances, graine ${graine} : ${s.etapes.map((x) => x.ex).join(' ')}`;
      // Debout et sans accessoire, le haut du corps a peu de gestes accessibles : des séries de plus y sont normales.
      expect(Math.max(...fois), nom).toBeLessThanOrEqual(accent === 'haut' ? 4 : 3);
      const part = (garder: (e: (typeof corps)[number]['e']) => boolean) => corps.filter((x) => garder(x.e)).reduce((t, x) => t + x.duree, 0) / corps.reduce((t, x) => t + x.duree, 0);
      if (accent === 'abdos') expect(part((e) => e.famille === 'centre'), nom).toBeGreaterThan(0.55);
      if (accent === 'souplesse' || accent === 'calme') expect(new Set(s.etapes.filter((x) => EXERCICES[x.ex]!.famille === 'souplesse').map((x) => x.ex)).size, nom).toBeGreaterThanOrEqual(4);
      if (accent.startsWith('equilibre') || accent === 'muscle') for (const zone of [['centre'], ['bas'], ['haut', 'dos']]) expect(corps.some((x) => zone.includes(x.e.famille)), `${nom} ${zone}`).toBe(true);
      expect(corps.every((x) => COEUR.includes(x.e.famille)), nom).toBe(true);
    }
  });
});
