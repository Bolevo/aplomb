// Les séances telles qu'elles seront une fois animées les fiches de donnees/en-attente.json.
import { describe, expect, it, vi } from 'vitest';
import { ACCENTS, EXERCICES, NIVEAUX, composer } from '../index';
import { dureeTotale } from '../composer';
import { simuler } from '../outils/simuler';
import type { Demande, Seance } from '../types';

vi.mock('../donnees/exercices.json', async (original) => {
  const publiees = await original<{ default: unknown[] }>();
  const attente = await import('../donnees/en-attente.json');
  return { default: [...publiees.default, ...attente.default] };
});

const base: Demande = { jour: '2027-01-04', minutes: 15, materiel: [], exclus: [], favoris: [], historique: [] };
const TOUT = ['poids', 'elastique', 'coussin'];

describe('avec toutes les fiches', () => {
  it('une séance ordinaire est active : le corps de séance en prend plus de la moitié, avec un peu de cardio', () => {
    for (const minutes of [15, 30, 45]) {
      const { seances } = simuler({ niveau: 0, assiduite: 1, materiel: [], minutes, echec: 0 }, 30);
      let cardio = 0, total = 0;
      for (const { s } of seances.filter(({ s }) => s.recette === 'complet')) {
        const duree = (f: (x: Seance['etapes'][number]) => boolean) => s.etapes.filter(f).reduce((t, x) => t + x.duree, 0);
        expect(duree((x) => x.bloc === 'corps') / duree(() => true)).toBeGreaterThan(0.6);
        total += duree(() => true);
        cardio += duree((x) => EXERCICES[x.ex]!.famille === 'cardio');
      }
      // La même dose, que la séance soit courte ou longue.
      expect(cardio / total, `${minutes}`).toBeGreaterThan(0.1);
      expect(cardio / total, `${minutes}`).toBeLessThan(0.15);
    }
  });

  it('chaque routine a sa couleur', () => {
    const part = (accent: string, f: (e: (typeof EXERCICES)[string]) => boolean) => {
      const seances = [-1, 0, 1].flatMap((niveau) => simuler({ niveau, assiduite: 1, materiel: TOUT, minutes: 15, accent, echec: 0 }, 28).seances);
      const x = seances.flatMap(({ s }) => (s.recette === 'doux' ? [] : s.etapes));
      return x.filter((e) => f(EXERCICES[e.ex]!)).reduce((t, e) => t + e.duree, 0) / x.reduce((t, e) => t + e.duree, 0);
    };
    expect(part('cardio', (e) => (e.cardio ?? 0) >= 2)).toBeGreaterThan(0.4);
    expect(part('pilates', (e) => e.style === 'pilates')).toBeGreaterThan(0.45);
    expect(part('muscle', (e) => ['centre', 'bas', 'haut', 'dos'].includes(e.famille))).toBeGreaterThan(0.6);
    expect(part('souplesse', (e) => e.etire.length > 0 || e.famille === 'souplesse')).toBeGreaterThan(0.5);
  });

  it('chaque accent tient la durée, à chaque niveau', () => {
    for (const { id: accent } of ACCENTS) for (const { id: niveau } of NIVEAUX) for (const minutes of [5, 15, 30]) for (let graine = 0; graine < 4; graine++) {
      const s = composer({ ...base, accent, niveau, minutes, graine });
      expect(Math.abs(dureeTotale(s.etapes) - minutes * 60), `${accent} ${niveau} ${minutes}`).toBeLessThanOrEqual(30);
    }
  }, 20_000);

  it('la routine complète travaille aussi l’arrière des cuisses et l’équilibre, chaque semaine', () => {
    for (const niveau of [-1, 0, 1]) {
      const { seances } = simuler({ niveau, assiduite: 1, materiel: [], minutes: 15, echec: 0.05 }, 28);
      const jours = (f: (e: (typeof EXERCICES)[string]) => boolean) => seances.filter(({ s }) => s.etapes.some((x) => x.bloc === 'corps' && f(EXERCICES[x.ex]!))).length / 4;
      expect(jours((e) => e.effort >= 2 && e.famille !== 'cardio' && e.muscles.principaux.includes('ischios')), `ischios ${niveau}`).toBeGreaterThanOrEqual(2.5);
      expect(jours((e) => e.sollicite.includes('equilibre')), `équilibre ${niveau}`).toBeGreaterThanOrEqual(2);
    }
  });

  it('« Bras et épaules » sans matériel ne tourne pas en rond', () => {
    for (const niveau of [-1, 0, 1]) for (let graine = 0; graine < 8; graine++) {
      const corps = composer({ ...base, accent: 'haut', routine: 'equilibre', niveau, graine }).etapes.filter((x) => x.bloc === 'corps' && x.cote !== 'G').map((x) => x.ex);
      const gestes = [...new Set(corps)];
      expect(gestes.length, `${niveau} ${graine}`).toBeGreaterThanOrEqual(8);
      expect(Math.max(...gestes.map((g) => corps.filter((x) => x === g).length)), `${niveau} ${graine}`).toBeLessThanOrEqual(3);
    }
  });

  it('aucun saut quand on les écarte', () => {
    for (const { id: niveau } of NIVEAUX) for (let graine = 0; graine < 10; graine++) {
      const s = composer({ ...base, accent: 'cardio', niveau, graine, menager: ['impact'] });
      for (const x of s.etapes) expect(EXERCICES[x.ex]!.sollicite).not.toContain('impact');
      // En temps plutôt qu'en nombre d'exercices : plus on est fort, plus chacun dure.
      expect(s.etapes.reduce((t, x) => t + ((EXERCICES[x.ex]!.cardio ?? 0) >= 2 ? x.duree : 0), 0)).toBeGreaterThanOrEqual(180);
    }
  });
});
