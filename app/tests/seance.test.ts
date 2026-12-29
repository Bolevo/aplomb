import { describe, expect, it } from 'vitest';
import type { Bloc, Etape, Seance } from '../src/contrat';
import { CONNU, estAccessoire, estDecompte, evenementsDe, laisserParler, SU, type OptionsEvenements } from '../src/seance/evenements';
import { ajouterFaits } from '../src/seance/faits';
import { sortesDe } from '../src/seance/musique';
import { ELAN, evenementsElan, repriseA } from '../src/seance/reprise';
import { CLOTURE, friseDe, instantA, lignesDe, OUVERTURE, passageVers, posesA, type Frise } from '../src/seance/frise';
import { exercices } from '../src/modules';
import { EXERCICES as E } from './exemples';

const chat = (duree = 32, prep = 10): Etape => ({ ex: 'chat-vache', prep, duree, phases: E['chat-vache'].phases, bloc: 'eveil' });
const fente = (cote: 'G' | 'D', duree = 30): Etape => ({ ex: 'fente', cote, prep: cote === 'G' ? 10 : 6, duree, phases: E.fente.phases, bloc: 'corps' });
const seance = (...etapes: Etape[]): Seance => ({ id: 's', titre: 'Essai', accent: 'equilibre', minutes: 5, etapes });
const S = seance(chat(), fente('G'), fente('D'));

describe('the session in time', () => {
  const f = friseDe(S);
  it('puts the steps end to end', () => {
    expect(f.segments.map((s) => [s.t0, s.te, s.t1])).toEqual([
      [0, 10 + OUVERTURE, 42 + OUVERTURE],
      [42 + OUVERTURE, 52 + OUVERTURE, 82 + OUVERTURE],
      [82 + OUVERTURE, 88 + OUVERTURE, 118 + OUVERTURE],
    ]);
    expect(f.total).toBe(118 + OUVERTURE + CLOTURE);
  });
  it('follows the phases of a movement', () => {
    const te = f.segments[0].te;
    expect(instantA(f, te + 1)).toMatchObject({ partie: 'effort', phase: 0, avance: 0.25, rep: 0, reps: 4 });
    expect(instantA(f, te + 14)).toMatchObject({ phase: 1, avance: 0.5, rep: 1 });
  });
  it('breathes with the movement: full after breathing in, empty after breathing out', () => {
    const te = f.segments[0].te;
    expect(instantA(f, te + 3.99).souffle).toBeCloseTo(1, 1);
    expect(instantA(f, te + 7.99).souffle).toBeCloseTo(0, 1);
  });
  it('never jumps: the breath and the position go on from one image to the next', () => {
    for (let t = 0; t < f.total; t += 0.05) {
      const a = instantA(f, t);
      const b = instantA(f, t + 0.05);
      expect(Math.abs(a.souffle - b.souffle), `t=${t}`).toBeLessThan(a.partie === b.partie && a.i === b.i ? 0.12 : 1.01);
      expect(b.avance).toBeGreaterThanOrEqual(0);
      expect(b.avance).toBeLessThanOrEqual(1);
    }
  });
  it('has the character in place before the effort, whatever the time asked for', () => {
    for (const s of f.segments) for (const d of [1, 4, 60]) expect(posesA(f, s.te - 0.5, d).depuis).toBeUndefined();
    expect(posesA(f, f.segments[1].t0 + 1).depuis).toMatchObject({ ex: 'chat-vache', phase: 1 });
    expect(posesA(f, 0).depuis?.ex).toBe('accueil');
  });
  it('knows what the character goes through between two steps, equipment included', () => {
    const g = friseDe(seance({ ...chat(), avec: ['coussin'] }, fente('G')));
    expect(passageVers(g, 0)).toMatchObject([{ ex: 'accueil' }, { ex: 'chat-vache', phase: 0, avance: 0, avec: ['coussin'] }]);
    expect(passageVers(g, 1)).toMatchObject([{ ex: 'chat-vache', phase: 1, avance: 1, avec: ['coussin'] }, { ex: 'fente', cote: 'G', phase: 0 }]);
    expect(passageVers(g, 2)).toMatchObject([{ ex: 'fente', cote: 'G' }, { ex: 'accueil' }]);
    expect(posesA(g, g.segments[1].t0 + 1).depuis).toMatchObject({ ex: 'chat-vache', avec: ['coussin'] });
  });
  it('goes straight to an exercise tried on its own, and ends with it', () => {
    const g = friseDe({ ...seance(fente('G'), fente('D')), seule: true });
    expect(g.segments.map((s) => [s.t0, s.te, s.t1])).toEqual([
      [0, 10, 40],
      [40, 46, 76],
    ]);
    expect(g.total).toBeLessThan(76 + CLOTURE);
    expect(posesA(g, 0.1)).toMatchObject({ pose: { ex: 'fente', cote: 'G' } }); // the character is there already
    expect(posesA(g, 0.1).depuis).toBeUndefined();
    expect(posesA(g, 41).depuis).toMatchObject({ cote: 'G' });
  });
  it('shows the two sides of an exercise as one line', () => {
    expect(lignesDe(S)).toEqual([
      { ex: 'chat-vache', debut: 0, n: 1, duree: 32 },
      { ex: 'fente', debut: 1, n: 2, duree: 60 },
    ]);
  });
  it('counts only the effort really done', () => {
    let faits: number[] = [];
    const ici = f.segments[0].te + 10;
    faits = ajouterFaits(f, faits, 0, ici);
    expect(faits).toEqual([10, 0, 0]);
    faits = ajouterFaits(f, faits, ici, ici);
    faits = ajouterFaits(f, faits, ici - 4, 120); // gone back: never more than the step holds
    expect(faits[0]).toBe(32);
    expect(faits[1]).toBe(30);
    expect(faits[2]).toBe(120 - f.segments[2].te);
  });
});

describe('what is heard', () => {
  const o = (deja = 0, s = 2): OptionsEvenements => ({ exercice: (id) => E[id], duree: () => s, dejaFait: () => deja });
  const f = friseDe(S);
  it('never says two things at once', () => {
    for (const deja of [0, CONNU, SU])
      for (const s of [1, 2.5, 5]) {
        const v = evenementsDe(f, o(deja, s)).filter((e) => e.type === 'voix');
        for (let i = 1; i < v.length; i++) expect(v[i].t, `${v[i - 1].cle} / ${v[i].cle}`).toBeGreaterThanOrEqual(v[i - 1].t + v[i - 1].s);
      }
  });
  it('names every exercise, and says how to do it the first times only', () => {
    const cles = (deja: number) => evenementsDe(f, o(deja)).map((e) => e.cle);
    expect(cles(0)).toEqual(expect.arrayContaining(['chat-vache.nom', 'chat-vache.position', 'chat-vache.action', 'fente.nom', 'app.cote', 'fin']));
    expect(cles(CONNU)).toContain('fente.nom');
    expect(cles(CONNU)).not.toContain('fente.action');
    expect(cles(CONNU)).toContain('chat-vache.position');
    expect(cles(SU)).toContain('chat-vache.nom');
    expect(cles(SU)).not.toContain('chat-vache.position');
    expect(cles(CONNU).length).toBeLessThan(cles(0).length);
  });
  it('reminds less and less of what is known, halfway through in the end, and of everything in turn', () => {
    const tenir = (cote?: 'G' | 'D'): Etape => ({ ex: 'planche', prep: 8, duree: 60, phases: [{ id: 'tenir', s: 60, tenue: true }], bloc: 'corps', cote });
    const n = 3, trois = { ...E.fente, paroles: { ...E.fente.paroles, conseils: Array(n).fill('') } };
    const conseils = (deja: number, ...etapes: Etape[]) => {
      const g = friseDe(seance(...etapes));
      const v = evenementsDe(g, { ...o(deja), exercice: () => trois });
      return g.segments.map((s) => v.filter((e) => e.cle.includes('.conseil.') && e.t >= s.te && e.t < s.t1).map((e) => [Number(e.cle.at(-1)), e.t - s.te]));
    };
    const combien = (deja: number, ...etapes: Etape[]) => conseils(deja, ...etapes).map((l) => l.length);
    expect([0, CONNU - 1, CONNU, SU - 1, SU, 100].map((d) => combien(d, tenir())[0])).toEqual([3, 3, 2, 2, 1, 1]);
    expect(combien(CONNU, tenir('G'), tenir('D'))).toEqual([2, 1]);
    expect(combien(SU, tenir('G'), tenir('D'))).toEqual([1, 1]);
    expect(conseils(CONNU, tenir())[0].map(([, t]) => t)).toEqual([20, 40]);
    expect(conseils(SU, tenir())[0].map(([, t]) => t)).toEqual([30]);
    expect(new Set(Array.from({ length: n }, (_, k) => conseils(SU + k, tenir())[0][0][0])).size).toBe(n);
    const [[gauche], [droite]] = conseils(SU, tenir('G'), tenir('D'));
    expect(gauche[0]).not.toBe(droite[0]);
  });
  it('says what is put down before the name, what is taken or kept just after it, however well it is known', () => {
    const avec = (ex: string, e: Etape): Etape => ({ ...e, ex, avec: ['poids'] });
    const g = friseDe(seance(avec('biceps', chat()), avec('squat-pause', chat()), avec('fente-arriere', fente('G')), avec('fente-arriere', fente('D')), chat()));
    const v = evenementsDe(g, { ...o(SU), accessoires: exercices.accessoiresDe }).filter((e) => e.type === 'voix');
    const cles = v.map((e) => e.cle).filter((c) => estAccessoire(c) || c.endsWith('.nom'));
    expect(cles).toEqual(['biceps.nom', 'biceps.avec.poids', 'squat-pause.nom', 'app.garder.poids', 'fente-arriere.nom', 'app.garder.poids', 'app.poser.poids', 'chat-vache.nom']);
  });
  it('says that a weight changes hands with the side, and leaves the time for it', () => {
    const l = (cote: 'G' | 'D', prep: number): Etape => ({ ...fente(cote), ex: 'lateral-rotation', prep, avec: ['poids'] });
    const pour = { ...o(SU), accessoires: exercices.accessoiresDe };
    const s = laisserParler(seance(l('G', 20), l('D', 4)), pour);
    expect(s.etapes[1].prep).toBeGreaterThan(7);
    const g = friseDe(s).segments[1];
    const v = evenementsDe(friseDe(s), pour).filter((e) => e.type === 'voix' && e.t >= g.t0 && e.t < g.te);
    expect(v.map((e) => e.cle)).toEqual(['app.cote', 'lateral-rotation.avec.poids']);
    expect(v[1].t + v[1].s).toBeLessThanOrEqual(g.te - 3);
  });
  it('marks each phase of the movement on time', () => {
    const te = f.segments[0].te;
    const m = evenementsDe(f, o()).filter((e) => e.type === 'son' && e.cle.startsWith('phase') && e.t < f.segments[0].t1);
    expect(m.map((e) => [e.t - te, e.cle])).toEqual([0, 1, 2, 3].flatMap((r) => [[r * 8, 'phase-a'], [r * 8 + 4, 'phase-b']]));
  });
  it('counts down to the effort and to its end, held or repeated, and says nothing over the end', () => {
    for (const deja of [0, CONNU, SU]) {
      const e = evenementsDe(f, o(deja, 1.5));
      for (const s of f.segments) {
        const notes = (de: number, a: number) => e.filter((x) => estDecompte(x.cle) && x.t >= de && x.t < a).map((x) => [x.cle, x.t]);
        expect(notes(s.t0, s.te)).toEqual([3, 2, 1].map((k) => [`depart-${k}`, s.te - k]));
        expect(notes(s.te, s.t1)).toEqual([5, 4, 3, 2, 1].map((k) => [`compte-${k}`, s.t1 - k]));
        expect(e.filter((x) => x.type === 'voix' && x.t < s.t1 && x.t + x.s > s.t1 - 5)).toEqual([]);
      }
    }
  });
  it('breathes with the movement and in the holds, never under a sentence or the countdown', () => {
    const avec = (deja: number) => evenementsDe(f, { ...o(deja), souffle: (sens, s, n) => ({ cle: `${sens}-${s}-${n}`, s }) });
    for (const deja of [0, CONNU, SU]) {
      const e = avec(deja);
      const b = e.filter((x) => x.type === 'souffle');
      expect(b.length).toBeGreaterThan(deja ? 8 : 3);
      expect(new Set(b.map((x) => x.cle)).size).toBe(b.length); // another one each time
      for (const x of b) {
        const s = f.segments.find((g) => x.t >= g.te && x.t < g.t1)!;
        expect(instantA(f, x.t + 0.01).souffle, `t=${x.t}`).toBeCloseTo(x.cle.startsWith('inspire') ? 0 : 1, 1); // as the halo does
        expect(x.t + x.s).toBeLessThanOrEqual(s.t1 - 5);
        expect(e.some((v) => v.type === 'voix' && v.t < x.t + x.s && v.t + v.s > x.t)).toBe(false);
      }
    }
    expect(avec(SU).filter((x) => x.type !== 'souffle')).toEqual(evenementsDe(f, o(SU)));
  });
  it('has a breath one can follow when the movement is faster, and takes phases in a row as one', () => {
    const de = (...phases: ['inspire' | 'expire', number][]) =>
      friseDe({ ...f.seance, etapes: [{ ex: 'x', prep: 6, duree: 24, bloc: 'corps', phases: phases.map(([souffle, s], k) => ({ id: `p${k}`, s, souffle })) }] });
    const souffles = (g: Frise) => evenementsDe(g, { ...o(SU), souffle: (sens, s) => ({ cle: `${sens} ${s}`, s }) }).filter((e) => e.type === 'souffle').map((e) => [e.cle, e.t - g.segments[0].te]);
    const course = de(['expire', 0.5], ['inspire', 0.5]);
    expect(souffles(course).slice(0, 4)).toEqual([['inspire 1', 0], ['expire 1', 1], ['inspire 1', 2], ['expire 1', 3]]);
    expect(instantA(course, course.segments[0].te + 2.99).souffle).toBeCloseTo(1, 1);
    const burpee = de(['expire', 1], ['inspire', 1], ['inspire', 1], ['expire', 1]);
    expect(souffles(burpee).slice(0, 4)).toEqual([['expire 1', 0], ['inspire 2', 1], ['expire 1', 3], ['inspire 2', 5]]);
  });
  it('says a sentence with another recording each time, and leaves room for the longest', () => {
    const duree = (_: string, n?: number) => (n == null ? 3 : 1 + (n % 3));
    const v = evenementsDe(f, { ...o(), duree }).filter((e) => e.type === 'voix');
    const phases = v.filter((e) => e.cle.includes('.phase.creuser'));
    expect(phases.map((e) => [e.n, e.s])).toEqual(phases.map((_, i) => [i, 1 + (i % 3)]));
    expect(phases.length).toBeGreaterThan(1);
  });
  it('leaves a word every two minutes in a long moment, halfway through, as a breath out begins', () => {
    const calme = (duree: number) => friseDe({ ...f.seance, etapes: [{ ex: 'chat-vache', prep: 6, duree, bloc: 'retour', phases: [{ id: 'a', s: 4, souffle: 'inspire' }, { id: 'b', s: 6, souffle: 'expire' }] }] });
    const mots = (duree: number) => {
      const g = calme(duree);
      return evenementsDe(g, o(SU)).filter((e) => e.type === 'voix' && e.t > g.segments[0].te + 60).map((e) => [e.cle, e.t - g.segments[0].te]);
    };
    expect(mots(150)).toEqual([['chat-vache.conseil.0', 75], ['app.derniere', 140], ['app.fin', expect.any(Number)]]);
    expect(mots(600)).toEqual([
      ['chat-vache.conseil.1', 64.4],
      ['chat-vache.conseil.0', 184.4],
      ['app.moitie', 304.4],
      ['chat-vache.conseil.1', 424.4],
      ['chat-vache.conseil.0', 544.4],
      ['app.derniere', 590],
      ['app.fin', expect.any(Number)],
    ]);
  });
  it('goes on without a recording', () => {
    const v = evenementsDe(f, { ...o(), duree: () => null });
    expect(v.every((e) => e.type === 'son')).toBe(true);
  });
});

describe('the sessions of exercices/', async () => {
  const { dureeVoix, texteDe } = await import('../src/modules');
  const demande = { jour: '2026-12-28', materiel: [], exclus: [], favoris: [], historique: [], graine: 3 };
  it.each([5, 15, 30, 40])('fit the timeline (%i min)', (minutes) => {
    for (const { id } of exercices.ACCENTS) for (const materiel of [[], exercices.MATERIEL.map((m) => m.id)]) for (const tapis of [true, false]) {
      const pour = { accessoires: exercices.accessoiresDe, duree: dureeVoix, dejaFait: () => 0 };
      const s = laisserParler(exercices.composer({ ...demande, materiel, tapis, minutes, accent: id }), pour);
      expect(laisserParler(s, pour)).toBe(s); // nothing more to add
      const f = friseDe(s);
      // the notes of the start are heard alone
      const e = evenementsDe(f, { ...pour, exercice: (x) => exercices.EXERCICES[x] });
      const departs = e.filter((x) => x.cle.startsWith('depart')).map((x) => x.t);
      for (const v of e.filter((x) => x.type === 'voix')) expect(departs.filter((t) => t > v.t && t < v.t + v.s - 0.01), v.cle).toEqual([]);
      const dits = e.filter((x) => x.type === 'voix').map((x) => texteDe(x.cle)!);
      expect(dits[0]).toBe(texteDe(tapis ? 'app.debut' : 'app.debut.debout'));
      expect(dits.at(-1)).toBe(texteDe(tapis ? 'app.fin' : 'app.fin.debout'));
      if (!tapis) expect(dits.filter((x) => /tapis|relever|allongez-vous/i.test(x))).toEqual([]);
      expect(f.segments.length).toBeGreaterThan(1);
      expect(Math.abs(f.total / 60 - minutes)).toBeLessThan(1.5);
      for (const g of f.segments) {
        expect(exercices.EXERCICES[g.etape.ex]).toBeDefined();
        if (!g.tenue) expect(((g.t1 - g.te) / g.cycle) % 1).toBeCloseTo(0, 3);
      }
    }
  });
});

describe('an exercise on its own', async () => {
  const { dureeVoix } = await import('../src/modules');
  const pour = { accessoires: exercices.accessoiresDe, duree: dureeVoix, dejaFait: () => 0 };
  it.each(Object.values(exercices.EXERCICES).map((e) => [e.id, e] as const))('is explained in full, and nothing more is said: %s', (id, e) => {
    for (const avec of [[], ...e.option.map((m) => [m])]) {
      const s = laisserParler({ ...exercices.seul(id, avec), seule: true }, pour);
      const f = friseDe(s);
      const l = evenementsDe(f, { ...pour, exercice: (x) => exercices.EXERCICES[x] });
      const v = l.filter((x) => x.type === 'voix');
      expect(v.map((x) => x.cle)).toEqual(expect.arrayContaining([`${id}.nom`, `${id}.position`, `${id}.action`]));
      expect(v.map((x) => x.cle)).not.toContain('app.debut');
      expect(v.map((x) => x.cle)).not.toContain('app.fin');
      v.forEach((x, i) => i && expect(x.t, x.cle).toBeGreaterThanOrEqual(v[i - 1].t + v[i - 1].s - 0.01));
      const depart = l.find((x) => x.cle.startsWith('depart'))!.t;
      for (const x of v.filter((x) => x.t < depart)) expect(x.t + x.s, x.cle).toBeLessThanOrEqual(depart + 0.01);
      expect(f.total).toBeLessThan(150);
    }
  });
});

describe('the music of each step', () => {
  const tour = (s: string): number => (s === 'retour' ? 160 : s === 'eveil' ? 128 : 192);
  const sortes = (l: [Bloc, number][], de = tour) => sortesDe(friseDe({ ...S, etapes: l.map(([bloc, duree]) => ({ ex: 'x', prep: 10, duree: duree - 10, bloc, phases: [] })) }), (e) => e.bloc, de);
  const calme = (n: number, s = 60) => Array.from({ length: n }, (): [Bloc, number] => ['retour', s]);
  it('is the one of its part of the session', () => {
    expect(sortes([['eveil', 90], ['corps', 400], ['corps', 400], ...calme(4)])).toEqual(['eveil', 'corps', 'corps', ...Array(4).fill('retour')]);
  });
  it('changes for a while in a long calm, which ends as it began', () => {
    expect(sortes([['corps', 300], ...calme(12)])).toEqual(['corps', ...Array(5).fill('retour'), ...Array(3).fill('eveil'), ...Array(4).fill('retour')]);
    expect(sortes(calme(9))).toEqual(Array(9).fill('retour')); // too little left to come back
    expect(sortes(calme(12), (s) => (s === 'eveil' ? 0 : 160))).toEqual(Array(12).fill('retour'));
  });
});

describe('starting again after a pause', () => {
  const planche: Etape = { ex: 'planche', prep: 8, duree: 30, phases: [{ id: 'tenir', s: 30, tenue: true }], bloc: 'corps' };
  const f = friseDe(seance(chat(), planche));
  const [a, b] = f.segments;
  const phrase = { t: b.t0 + 1, type: 'voix' as const, cle: 'planche.position', s: 3 };
  it('takes a repetition from its beginning, after a run-up', () => {
    expect(repriseA(f, [], a.te + 11)).toEqual({ t: a.te + 8, elan: ELAN });
    expect(repriseA(f, [], a.te + 8)).toEqual({ t: a.te + 8, elan: ELAN });
  });
  it('goes on with what was left of a hold', () => {
    expect(repriseA(f, [], b.te + 12.3)).toEqual({ t: b.te + 12.3, elan: ELAN });
  });
  it('leaves time to get into place, and says the cut sentence again', () => {
    expect(repriseA(f, [phrase], b.te - 1)).toEqual({ t: phrase.t - 0.2, elan: 0 }); // te - ELAN falls inside the sentence
    expect(repriseA(f, [], b.te - 1)).toEqual({ t: b.te - ELAN, elan: 0 });
    expect(repriseA(f, [], b.t0 + 0.5)).toEqual({ t: b.t0 + 0.5, elan: 0 });
  });
  it('counts down the run-up', () => {
    const l = evenementsElan(100, ELAN, () => 1.1);
    expect(l.map((e) => [e.cle, +(e.t - 100).toFixed(1)])).toEqual([['app.reprise', -4.6], ['depart-3', -3], ['depart-2', -2], ['depart-1', -1]]);
  });
});
