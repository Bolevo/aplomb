import { beforeEach, describe, expect, it, vi } from 'vitest';

// the device: what is written there outlives the app
const tiroir = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (k: string) => tiroir.get(k) ?? null,
  setItem: (k: string, v: string) => void tiroir.set(k, v),
  removeItem: (k: string) => void tiroir.delete(k),
});
const base = new Map<string, unknown>();
vi.mock('idb-keyval', () => ({
  createStore: () => async (_: string, f: (m: object) => unknown) =>
    f({ getAll: () => structuredClone([...base.values()]), put: (v: unknown, k: string) => void base.set(k, structuredClone(v)), delete: (k: string) => void base.delete(k), clear: () => base.clear() }),
  promisifyRequest: async (x: unknown) => x,
}));

import { EXERCICES } from '../../exercices';
import * as C from '../src/choix';
import type { SeanceFaite } from '../src/contrat';
import { jourPlus } from '../src/donnees/jour';
import { DEFAUTS, lireReglages, MINUTES, ROUTINES, type Reglages } from '../src/donnees/reglages';
import { exercices } from '../src/modules';
import { bilanDe } from '../src/seance/bilan';

const EX = Object.keys(exercices.EXERCICES);
const [ACCENTS, MATERIEL, ZONES, NIVEAUX] = [exercices.ACCENTS, exercices.MATERIEL, exercices.ZONES, exercices.NIVEAUX].map((l) => (l as { id: string | number }[]).map((x) => x.id)) as [string[], string[], string[], number[]];
/** Always the same draws. */
const hasard = (g: number) => () => ((g = (g * 1103515245 + 12345) >>> 0) >>> 8) / 2 ** 24;
const un = <T>(h: () => number, l: readonly T[]) => l[Math.floor(h() * l.length)];
const quelques = <T>(h: () => number, l: readonly T[], p = 0.4) => l.filter(() => h() < p);

/** The app closed, then opened again: all it knows is what the device kept. */
const rouvrir = async () => {
  for (const [k, v] of tiroir) tiroir.set(k, ` ${v}`); // the same, but read again
  await C.relireChoix();
  C.historique.value = [];
  await C.ouvrirChoix();
};
/** A device that has never seen the app. */
const neuf = async () => {
  tiroir.clear();
  base.clear();
  C.effacee.value = null;
  await C.relireChoix();
  C.annulerRetouches();
  C.regler({ ...DEFAUTS, profil: false });
  C.historique.value = [];
};
beforeEach(neuf);

/** Everything that shows. */
const vue = () => ({ reglages: normal(C.reglages.value), voulu: normal(C.voulu.value), retouchee: C.retouchee.value, seance: C.preparee.value, programme: [...C.programme()] });
const normal = <T extends object>(o: T) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Array.isArray(v) ? [...v].sort() : v]).sort());
/** The next session, done to its end. */
const faire = (): SeanceFaite => {
  const s = C.preparee.value;
  return bilanDe({ seance: s, faits: s.etapes.map((e) => e.duree), debut: Date.parse(C.jour.value) + C.historique.value.length * 1000, jour: C.jour.value }, true);
};

describe('choices', () => {
  it('the usual routine is the first one of the data, and each one gives a session', () => {
    expect(DEFAUTS.accent).toBe(exercices.ACCENTS.find((a) => a.profil)!.id);
    for (const { id } of ROUTINES) {
      C.regler({ accent: id });
      expect(C.preparee.value).toMatchObject({ accent: id });
      expect(C.retouchee.value).toBe(false);
    }
  });

  it('whatever was tried before, only the last answers count', async () => {
    for (let g = 0; g < 15; g++) {
      const h = hasard(g);
      const profil = (): Partial<Reglages> => ({ minutes: un(h, MINUTES), accent: un(h, ROUTINES).id, materiel: quelques(h, MATERIEL), tapis: h() < 0.5, menager: quelques(h, ZONES, 0.2), niveau: un(h, NIVEAUX), voix: h() });
      const jour = () => ({ minutes: un(h, MINUTES), accent: un(h, ACCENTS), materiel: quelques(h, MATERIEL), tapis: h() < 0.5 });
      const morceau = <T extends object>(o: T) => Object.fromEntries(Object.entries(o).filter(() => h() < 0.4)) as Partial<T>;
      const gestes = [
        () => C.regler(morceau(profil())),
        () => C.regler(morceau(profil())),
        () => C.pourAujourdhui(morceau(jour())),
        () => C.pourAujourdhui(morceau(jour())),
        () => C.gouter(quelques(h, EX, 0.1), un(h, ['plus', 'normal', 'jamais'] as const)),
        () => C.retoucher({ ...C.preparee.value, etapes: C.preparee.value.etapes.slice(1) }),
        () => C.annulerRetouches(),
        () => C.reinitialiser(),
        () => C.importer([], lireReglages(JSON.parse(JSON.stringify({ ...C.reglages.value, ...morceau(profil()) })))),
        () => C.historique.value.forEach((s) => C.effacerSeance(s.id)),
        () => void C.garder([faire()]),
        rouvrir,
      ];
      for (let k = 0; k < 25; k++) await un(h, gestes)();

      const hier: SeanceFaite = { ...faire(), id: 'hier', jour: jourPlus(C.jour.value, -1), debut: 5, ressenti: 1 };
      // the last answers, said in any order, here and on a new device
      const [p, j, jamais, plus] = [{ ...DEFAUTS, ...profil() }, jour(), quelques(h, EX, 0.05), quelques(h, EX, 0.05)];
      const dire = async (melange: boolean) => {
        C.historique.value.forEach((s) => C.effacerSeance(s.id));
        C.regler({ exclus: [], favoris: [] });
        for (const cle of Object.keys(p) as (keyof Reglages)[]) if (cle !== 'exclus' && cle !== 'favoris') C.regler({ [cle]: p[cle] });
        C.annulerRetouches();
        const mots = [...jamais.map((x) => () => C.gouter([x], 'jamais')), ...plus.filter((x) => !jamais.includes(x)).map((x) => () => C.gouter([x], 'plus')), () => C.pourAujourdhui({ minutes: j.minutes }), () => C.pourAujourdhui({ accent: j.accent }), () => C.pourAujourdhui({ materiel: [...j.materiel].reverse() }), () => C.pourAujourdhui({ tapis: j.tapis }), () => void C.garder([hier])];
        if (melange) mots.sort(() => h() - 0.5);
        for (const f of mots) {
          f();
          void C.preparee.value; // shown after each of them
        }
      };
      await dire(true);
      const ici = vue();
      await rouvrir();
      expect(vue()).toEqual(ici);
      await neuf();
      await dire(false);
      expect(vue()).toEqual(ici);
    }
  });

  it('of the profile and of what was asked for today, the last one said holds, for that choice only', () => {
    C.pourAujourdhui({ minutes: 30, accent: 'abdos' });
    C.regler({ minutes: 10 });
    expect(C.voulu.value).toMatchObject({ minutes: 10, accent: 'abdos' });
    C.pourAujourdhui({ minutes: 20 });
    expect(C.voulu.value).toMatchObject({ minutes: 20, accent: 'abdos' });
    expect(C.reglages.value).toMatchObject({ minutes: 10, accent: DEFAUTS.accent });
  });
  it('back to the same as every day, nothing is left to take back', () => {
    C.regler({ materiel: ['elastique', 'poids'] });
    const avant = vue();
    C.pourAujourdhui({ minutes: 30, materiel: [] });
    expect(C.retouchee.value).toBe(true);
    C.pourAujourdhui({ minutes: 15 });
    C.pourAujourdhui({ materiel: ['poids', 'elastique'] });
    expect(vue()).toEqual(avant);
    expect(avant.retouchee).toBe(false);
  });
  it('without a mat, for once: nothing on the floor, and the mat is back with the usual session', () => {
    const debout = () => C.preparee.value.etapes.every((e) => EXERCICES[e.ex].position === 'debout');
    const avant = vue();
    expect(debout()).toBe(false);
    C.pourAujourdhui({ tapis: false });
    expect([debout(), C.retouchee.value, C.reglages.value.tapis]).toEqual([true, true, true]);
    C.pourAujourdhui({ tapis: true });
    expect(vue()).toEqual(avant);
    // never at home, for once elsewhere
    C.regler({ tapis: false });
    expect([debout(), C.retouchee.value]).toEqual([true, false]);
    C.pourAujourdhui({ tapis: true });
    expect([debout(), C.retouchee.value]).toEqual([false, true]);
  });
  it('someone who used the app before it asked has a mat, and the session they had', async () => {
    const { tapis: _, ...dAvant } = { ...DEFAUTS, profil: true, materiel: ['poids'] };
    C.regler(dAvant);
    const avant = vue();
    tiroir.clear();
    await C.relireChoix();
    tiroir.set('/#reglages', JSON.stringify(dAvant));
    await C.relireChoix();
    expect(C.reglages.value.tapis).toBe(true);
    expect(vue()).toEqual(avant);
    expect(C.demande()).not.toHaveProperty('tapis');
  });
  it('an exercise changed: kept with the choices it was changed under, and gone with the session', async () => {
    const prevue = C.preparee.value;
    const courte = { ...prevue, etapes: prevue.etapes.slice(2) };
    C.retoucher(courte);
    expect([C.preparee.value, C.retouchee.value]).toEqual([courte, true]);
    // other choices, another session; back to the first ones, it is there again
    C.pourAujourdhui({ minutes: 20 });
    expect(C.preparee.value.minutes).toBe(20);
    C.pourAujourdhui({ minutes: 15 });
    const mis = courte.etapes.at(-1)!.ex;
    C.gouter([mis], 'jamais');
    expect(C.preparee.value.etapes.map((e) => e.ex)).not.toContain(mis);
    C.gouter([mis], 'normal');
    await rouvrir();
    expect([C.preparee.value, C.retouchee.value]).toEqual([courte, true]);
    await C.garder([faire()]);
    expect(C.retouchee.value).toBe(false);
  });
  it('an exercise changed by an update: the session is made again', async () => {
    const prevue = C.preparee.value;
    const vieille = structuredClone(prevue);
    vieille.etapes[0].phases[0].id = 'ancienne';
    C.retoucher(vieille);
    await rouvrir();
    expect([C.preparee.value, C.retouchee.value]).toEqual([prevue, false]);
  });
  it('another window has the last word on what it wrote, and on nothing else', async () => {
    C.regler({ minutes: 20 });
    tiroir.set('/#reglages', JSON.stringify({ ...C.reglages.value, minutes: 30, accent: 'pilates' }));
    await C.relireChoix();
    C.regler({ voix: 0.2 });
    expect(JSON.parse(tiroir.get('/#reglages')!)).toMatchObject({ minutes: 30, accent: 'pilates', voix: 0.2 });
  });
});
