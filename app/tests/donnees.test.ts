import { describe, expect, it } from 'vitest';
import type { Seance, SeanceFaite } from '../src/contrat';
import { lireDuJour } from '../src/donnees/duJour';
import { lireEnCours } from '../src/donnees/enCours';
import { dejaFait, empreinteDe, faiteLe, feuilles, fusionner, lireHistorique } from '../src/donnees/historique';
import { ecartJours, jourDe, jourPlus } from '../src/donnees/jour';
import { DEFAUTS, lireReglages } from '../src/donnees/reglages';
import { CLOTURE, friseDe } from '../src/seance/frise';
import { bilanDe, compteCommeFaite, estAuBout, partFaite } from '../src/seance/bilan';
import { dureeDe, heuresDe, minutesDe, secondes } from '../src/ui/textes';

const faite = (jour: string, p: Partial<SeanceFaite> = {}): SeanceFaite => ({ id: jour, jour, debut: Date.parse(jour), duree: 900, compte: true, accent: 'abdos', etapes: [{ ex: 'planche', fait: 1, duree: 30 }], ...p });
const seance: Seance = { id: 'x', titre: '', accent: 'abdos', minutes: 5, etapes: [10, 20, 30].map((duree, i) => ({ ex: `e${i}`, prep: 5, duree, phases: [], bloc: 'corps' as const })) };

describe('days', () => {
  it('end at four in the morning', () => {
    expect(jourDe(new Date(2026, 2, 5, 1, 30).getTime())).toBe('2026-03-04');
    expect(jourDe(new Date(2026, 2, 5, 6, 0).getTime())).toBe('2026-03-05');
  });
  it('are counted across months, years and clock changes', () => {
    expect(ecartJours('2026-12-30', '2027-01-02')).toBe(3);
    expect(jourPlus('2026-03-28', 2)).toBe('2026-03-30');
    expect(jourPlus('2026-03-01', -1)).toBe('2026-02-28');
  });
});

describe('saved data', () => {
  it('settings survive anything', () => {
    for (const x of [null, 3, 'a', [], { minutes: 'x', materiel: 4, voix: NaN }]) expect(lireReglages(x)).toEqual(DEFAUTS);
    expect(lireReglages({ minutes: 500, voix: 3, niveau: 7, exclus: ['a', 'a'], favoris: ['a', 'b'] })).toMatchObject({ minutes: 60, voix: 1, niveau: 2, profil: false, exclus: ['a'], favoris: ['b'] });
  });
  it('there is a mat, unless the person said there is none', () => {
    for (const x of [{}, { tapis: 'non' }, { tapis: null }, { tapis: true }]) expect(lireReglages(x).tapis).toBe(true);
    expect(lireReglages({ tapis: false }).tapis).toBe(false);
  });
  it('a routine that is no longer one gives way to the usual one', () => {
    for (const accent of ['abdos', 'disparue']) expect(lireReglages({ accent }).accent).toBe(DEFAUTS.accent);
  });
  it('the history leaves out what is damaged, and joins two devices without doubles', () => {
    const a = faite('2026-01-02');
    const b = faite('2026-01-01');
    expect(lireHistorique([a, null, { id: 3 }, { ...b, etapes: 'x' }, { ...b, id: 'bad-date', jour: '2026-02-31' }, { ...b, id: 'bad-month', jour: '2026-12-99' }, { ...b, id: 'neg', duree: -10 }, b]).map((s) => s.jour)).toEqual(['2026-01-01', '2026-01-02']);
    const nettoye = lireHistorique([{ ...a, ressenti: 'haut' as never, etapes: [{ ex: 'planche', fait: 2, duree: 30 }, { ex: 'squat', fait: 1, duree: NaN }] }])[0]!;
    expect(nettoye.ressenti).toBeUndefined();
    expect(nettoye.etapes).toEqual([{ ex: 'planche', fait: 1, duree: 30 }]);
    expect(fusionner([a], [a, b])).toHaveLength(2);
  });
  it('two sessions made from the same one are two sessions', () => {
    const faire = (debut: number) => bilanDe({ seance, faits: [10, 20, 30], debut, jour: '2026-01-01' }, true);
    const [un, deux] = [faire(1000), faire(2000)];
    expect(fusionner([un], [deux])).toHaveLength(2);
    // filed again, a session takes its own place
    expect(fusionner([{ ...un, compte: false }], [un, deux]).map((s) => s.compte)).toEqual([false, true]);
    expect(empreinteDe([un])).not.toBe(empreinteDe([{ ...un, ressenti: 1 }]));
  });
  it('a damaged session under way is forgotten', () => {
    for (const x of [null, {}, { seance: { etapes: [] } }, { seance, t: 'x' }]) expect(lireEnCours(x)).toBeNull();
    expect(lireEnCours({ seance, t: 12, faits: [], debut: 1, jour: '2026-01-01' })).toMatchObject({ t: 12 });
  });
  it('what was asked for the day survives anything', () => {
    for (const x of [null, 3, [], { jour: 4, n: 0 }, { jour: '2026-01-01' }]) expect(lireDuJour(x)).toBeNull();
    expect(lireDuJour({ jour: '2026-01-01', n: 1, minutes: 500, accent: 3, materiel: ['balle', 4], tapis: 'non', autre: null })).toEqual({ jour: '2026-01-01', n: 1, minutes: 60, materiel: ['balle'] });
    expect(lireDuJour({ jour: '2026-01-01', n: 0, tapis: false })).toEqual({ jour: '2026-01-01', n: 0, tapis: false });
  });
  it('keeps what was really done', () => {
    const fait = (faits: number[]) => bilanDe({ seance, faits, debut: 0, jour: '2026-01-01' }, true);
    const b = fait([10, 5, 0.5]);
    expect(b.etapes.map((e) => [e.ex, e.fait])).toEqual([['e0', 1], ['e1', 0.25]]);
    // passed over on the way to a later one: kept, at 0
    expect(fait([10, 0, 30]).etapes.map((e) => e.fait)).toEqual([1, 0, 1]);
    // getting into place included, for the steps begun
    expect(b.duree).toBe(Math.round(15.5 + 15));
    expect(partFaite({ seance, faits: [10, 5] })).toBe(0.25);
  });
  it('a session is over with its last effort, before the closing bowl', () => {
    const { total } = friseDe(seance);
    const e = (t: number, faits: number[]) => ({ seance, t, faits });
    expect([estAuBout(e(total - 1, [])), estAuBout(e(total - CLOTURE - 1, []))]).toEqual([true, false]);
    // half of what there was to do: enough when it was gone through to the end, just enough otherwise
    expect([compteCommeFaite(e(total - 1, [10, 10])), compteCommeFaite(e(30, [10, 10])), compteCommeFaite(e(30, [10, 20]))]).toEqual([true, false, true]);
  });
  it('counts the month, the day, the exercises known', () => {
    const h = [faite('2026-01-01'), faite('2026-02-01'), faite('2026-02-10', { compte: false }), faite('2026-02-11')];
    expect(feuilles(h, '2026-02-11')).toBe(2);
    expect(faiteLe(h, '2026-02-10')).toBe(false);
    expect(faiteLe(h, '2026-02-11')).toBe(true);
    expect(dejaFait(h).get('planche')).toBe(4);
  });
});

it('writes numbers as they are read', () => {
  expect([secondes(7), secondes(65)]).toEqual(['7', '1:05']);
  expect([dureeDe(45), dureeDe(60), dureeDe(65)]).toEqual(['45 s', '1 min', '1 min 05']);
  expect([minutesDe(20), minutesDe(601)]).toEqual(['1 min', '10 min']);
  expect([heuresDe(600), heuresDe(3900)]).toEqual(['10 min', '1 h 05']);
});
