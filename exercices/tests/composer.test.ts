import { describe, expect, it } from 'vitest';
import { ACCENTS, CATEGORIES, EXERCICES, NIVEAUX, ajuster, composer, remplacer, seul, varier } from '../index';
import { dureeCycle, enPlace, partDe } from '../commun';
import { dureeTotale } from '../composer';
import { simuler } from '../outils/simuler';
import type { Demande, Etape, Seance, SeanceFaite } from '../types';

const base: Demande = { jour: '2027-01-04', minutes: 15, materiel: [], exclus: [], favoris: [], historique: [] };
const TOUT = ['poids', 'elastique', 'coussin'];
const blocs = { eveil: 0, corps: 1, retour: 2 };

function verifier(s: Seance, d: Demande, tolerance = 30) {
  expect(Math.abs(dureeTotale(s.etapes) - s.minutes * 60)).toBeLessThanOrEqual(tolerance);
  let bloc = 0;
  s.etapes.forEach((x, i) => {
    const e = EXERCICES[x.ex]!;
    expect(blocs[x.bloc]).toBeGreaterThanOrEqual(bloc);
    bloc = blocs[x.bloc];
    // Le personnage a le temps de se mettre en place, à son allure.
    expect(x.prep, `${s.etapes[i - 1]?.ex} > ${x.ex}`).toBeGreaterThanOrEqual(enPlace(EXERCICES[s.etapes[i - 1]?.ex ?? ''] ?? null, e) + 1);
    expect(x.duree / dureeCycle(e)).toBeCloseTo(Math.round(x.duree / dureeCycle(e)), 6);
    if (e.mode === 'tenue') expect(x.phases[0]!.s).toBe(x.duree);
    expect(d.exclus).not.toContain(x.ex);
    for (const m of [...e.materiel, ...(x.avec ?? [])]) expect(d.materiel).toContain(m);
    if (e.bilateral && x.cote === 'D') expect(s.etapes[i + 1]).toMatchObject({ ex: x.ex, cote: 'G', duree: x.duree });
    if (!e.bilateral) expect(x.cote).toBeUndefined();
  });
  expect(s.etapes.at(-1)!.bloc).toBe('retour');
}

const faite = (s: Seance, jour: string, fait: (i: number) => number = () => 1, plus: Partial<SeanceFaite> = {}): SeanceFaite => ({
  id: s.id, jour, debut: 0, duree: dureeTotale(s.etapes), compte: true, accent: s.accent, theme: s.theme, niveau: s.niveau,
  etapes: s.etapes.map((x, i) => ({ ex: x.ex, cote: x.cote, duree: x.duree, niveau: x.niveau, variante: x.variante, fait: fait(i) })), ...plus,
});

describe('composer', () => {
  const accents = ACCENTS.map((a) => a.id);
  it.each(accents.flatMap((a) => [5, 10, 15, 20, 30, 45].map((m) => [a, m] as const)))('%s, %i minutes', (accent, minutes) => {
    [[], ['poids'], TOUT].forEach((materiel, i) => {
      for (const niveau of [-1, 0, 1, 2]) {
        const d = { ...base, accent, minutes, materiel, niveau, jour: `2027-01-1${i * 3 + niveau + 1}` };
        verifier(composer(d), d);
      }
    });
  });

  it('rend toujours la même séance pour la même demande', () => {
    expect(composer(base)).toEqual(composer(base));
    expect(composer({ ...base, jour: '2027-01-05' })).not.toEqual(composer(base));
  });

  it('respecte l’accent demandé', () => {
    const part = (accent: string, familles: string[]) => {
      const { seances } = simuler({ niveau: 0, assiduite: 1, materiel: TOUT, minutes: 15, accent, echec: 0 }, 30);
      let vise = 0, total = 0;
      for (const { s } of seances) for (const x of s.etapes) if (x.bloc === 'corps') {
        total += x.duree;
        if (familles.includes(EXERCICES[x.ex]!.famille)) vise += x.duree;
      }
      return vise / total;
    };
    expect(part('abdos', ['centre'])).toBeGreaterThan(0.6);
    expect(part('jambes', ['bas'])).toBeGreaterThan(0.6);
    expect(part('dos', ['dos', 'centre'])).toBeGreaterThan(0.6);
  });

  it('reste calme quand on demande du calme', () => {
    const { seances } = simuler({ niveau: 0, assiduite: 1, materiel: TOUT, minutes: 15, accent: 'calme', echec: 0 }, 60);
    for (const { s } of seances) for (const x of s.etapes) expect(EXERCICES[x.ex]!.effort).toBeLessThanOrEqual(2);
  });

  it('écarte les zones à ménager', () => {
    for (let j = 1; j < 28; j++) {
      const d = { ...base, jour: `2027-02-${String(j).padStart(2, '0')}`, menager: ['poignets', 'genoux'] };
      const s = composer(d);
      verifier(s, d);
      for (const x of s.etapes) expect(EXERCICES[x.ex]!.sollicite).not.toEqual(expect.arrayContaining(['poignets']));
    }
  });

  it('compose encore avec très peu d’exercices, et ne casse pas sans aucun', () => {
    const lot1 = Object.values(EXERCICES).filter((e) => e.lot === 1).map((e) => e.id);
    for (const garder of [66, 40, 25, 12]) {
      for (let k = 0; k < 6; k++) {
        const gardes = new Set(lot1.filter((_, i) => (i * 7 + k * 5) % 66 < garder));
        const d = { ...base, graine: k, exclus: Object.keys(EXERCICES).filter((id) => !gardes.has(id)) };
        const s = composer(d);
        expect(s.etapes.length).toBeGreaterThan(5);
        expect(s.etapes.every((x) => gardes.has(x.ex))).toBe(true);
        if (garder >= 25) verifier({ ...s, etapes: s.etapes }, d);
      }
    }
    expect(composer({ ...base, exclus: Object.keys(EXERCICES) }).etapes).toEqual([]);
  });

  it('survit à un historique abîmé ou à une horloge changée', () => {
    const historique: SeanceFaite[] = [
      { id: 'a', jour: 'n’importe quoi', debut: 0, duree: 0, compte: true, accent: 'x', etapes: [] },
      { id: 'b', jour: '2031-01-01', debut: 0, duree: 10, compte: true, accent: 'x', etapes: [{ ex: 'squat', fait: 1, duree: 40 }] },
      { id: 'c', jour: '2027-01-01', debut: 0, duree: 10, compte: true, accent: 'x', etapes: [{ ex: 'exercice-supprime', fait: 1, duree: 40, niveau: 9 }] },
    ];
    verifier(composer({ ...base, historique }), base);
  });

  it('tient la durée et l’équilibre sur six mois', () => {
    for (const assiduite of [0.35, 0.85]) {
      const { seances } = simuler({ niveau: 0, assiduite, materiel: TOUT, minutes: 15, echec: 0.05 }, 180);
      for (const { s } of seances) expect(Math.abs(dureeTotale(s.etapes) - 900)).toBeLessThanOrEqual(15);
      const changements = seances.map(({ s }) => {
        const lieux = s.etapes.map((x) => EXERCICES[x.ex]!.position);
        return lieux.filter((p, i) => p !== lieux[i - 1]).length;
      });
      expect(changements.reduce((a, b) => a + b, 0) / changements.length).toBeLessThan(7.5);
    }
  });
});

describe('niveaux', () => {
  const moyenne = (s: Seance, quoi: 'effort' | 'niveau') => {
    const corps = s.etapes.filter((x) => x.bloc === 'corps');
    return corps.reduce((t, x) => t + EXERCICES[x.ex]![quoi] * x.duree, 0) / corps.reduce((t, x) => t + x.duree, 0);
  };
  const sur = (d: Partial<Demande>, quoi: 'effort' | 'niveau') =>
    Array.from({ length: 40 }, (_, graine) => moyenne(composer({ ...base, graine, ...d }), quoi)).reduce((a, b) => a + b, 0) / 40;

  it('la toute première séance est nettement plus dure à chaque niveau', () => {
    // La difficulté des gestes surtout : au plus haut, l'effort moyen se rapproche, car on commence et on finit sans forcer.
    for (const [quoi, ecart] of [['effort', 0.1], ['niveau', 0.4]] as const) {
      const m = NIVEAUX.map(({ id }) => sur({ niveau: id }, quoi));
      for (let i = 1; i < m.length; i++) expect(m[i]! - m[i - 1]!, `${quoi} ${m.map((x) => x.toFixed(2))}`).toBeGreaterThan(ecart);
    }
  });

  it('changer de niveau agit dès la séance suivante, dans les deux sens', () => {
    // Sur plusieurs jours de suite, donc plusieurs thèmes : chacun a son répertoire, plus ou moins exigeant.
    const jours = [8, 9, 10, 11, 12].map((n) => {
      const { historique } = simuler({ niveau: 0, assiduite: 1, materiel: [], minutes: 15, echec: 0 }, n);
      return { jour: '2027-01-14', historique };
    });
    const sous = (d: Partial<Demande>) => jours.reduce((t, x) => t + sur({ ...x, ...d }, 'niveau'), 0) / jours.length;
    const avant = sous({ niveau: 0 });
    expect(sous({ niveau: 2 })).toBeGreaterThan(avant + 1);
    expect(sous({ niveau: -1 })).toBeLessThan(avant - 0.4);
  });

  it('« trop facile » deux fois de suite monte aussi les gestes jamais faits', () => {
    const h: SeanceFaite[] = [];
    for (const jour of ['2027-01-02', '2027-01-03']) h.push(faite(composer({ ...base, jour, historique: h }), jour));
    const facile = h.map((s) => ({ ...s, ressenti: -1 as const }));
    expect(sur({ historique: facile }, 'niveau')).toBeGreaterThan(sur({ historique: h }, 'niveau') + 0.3);
  });
});

describe('routine et séance particulière', () => {
  const troisJours = (accent: string) => {
    const h: SeanceFaite[] = [];
    for (const jour of ['2027-01-01', '2027-01-02', '2027-01-03']) h.push(faite(composer({ ...base, jour, accent, historique: h }), jour));
    return h;
  };

  it('une séance particulière est donnée pleinement, même quand la routine prévoit un jour doux', () => {
    const historique = troisJours('equilibre');
    expect(composer({ ...base, historique }).recette).toBe('doux');
    for (const accent of ['cardio', 'muscle', 'pilates']) expect(composer({ ...base, historique, accent, routine: 'equilibre' }).recette).toBe(accent);
    expect(composer({ ...base, historique, accent: 'equilibre', routine: 'muscle' }).recette).toBe('complet');
  });

  it('elle ne change pas la routine du lendemain', () => {
    const matin = composer(base);
    const h = [faite(matin, base.jour)];
    const soir = composer({ ...base, historique: h, accent: 'souplesse', routine: 'equilibre' });
    const demain = { ...base, jour: '2027-01-05' };
    const avec = composer({ ...demain, historique: [...h, faite(soir, base.jour)] });
    expect([avec.accent, avec.recette]).toEqual(['equilibre', 'complet']);
    expect(avec.etapes.filter((x) => x.bloc === 'corps').length).toBeGreaterThanOrEqual(10);
  });

  it('tient la durée avec une catégorie ou un groupe entier exclu', () => {
    const listes = CATEGORIES.flatMap((c) => [c.groupes.flatMap((g) => g.ex), ...c.groupes.map((g) => g.ex)]);
    for (const exclus of listes) for (const accent of ['equilibre', 'muscle', 'cardio', 'pilates', 'souplesse']) for (const niveau of [-1, 2]) {
      const d = { ...base, exclus, accent, niveau };
      const s = composer(d);
      expect(Math.abs(dureeTotale(s.etapes) - 900), `${exclus[0]}… ${accent} ${niveau}`).toBeLessThanOrEqual(45);
      expect(s.etapes.some((x) => exclus.includes(x.ex))).toBe(false);
    }
  });
});

describe('accessoires', () => {
  /** Part du temps de chaque partie du corps, sur beaucoup de séances. */
  const parts = (d: Partial<Demande>, fois = 24) => {
    const t: Record<string, number> = {};
    let total = 0, servi = 0;
    for (let graine = 0; graine < fois; graine++) {
      const { etapes } = composer({ ...base, routine: 'souplesse', graine, ...d });
      if (etapes.some((x) => x.avec?.some((m) => m !== 'coussin'))) servi++;
      for (const x of etapes) if (x.bloc === 'corps') {
        const p = partDe(EXERCICES[x.ex]!);
        t[p] = (t[p] ?? 0) + x.duree;
        total += x.duree;
      }
    }
    return { part: (p: string) => (t[p] ?? 0) / total, noms: Object.keys(t), servi: servi / fois };
  };

  // « Bras et épaules » mis à part : sans poids ni élastique, il n'y a pas assez d'exercices de bras pour 10 minutes.
  it.each(ACCENTS.map((a) => a.id).filter((a) => a !== 'haut'))('ils n’orientent pas la séance : %s', (accent) => {
    // Deux ou trois exercices seulement dans une séance calme : il en faut davantage pour une moyenne sûre.
    const fois = ['souplesse', 'calme'].includes(accent) ? 90 : 24;
    for (const niveau of [0, 1]) {
      const sans = parts({ accent, niveau }, fois);
      for (const materiel of [['poids'], ['elastique'], TOUT]) {
        const avec = parts({ accent, niveau, materiel }, fois);
        for (const p of new Set([...sans.noms, ...avec.noms])) {
          expect(Math.abs(avec.part(p) - sans.part(p)), `${accent} ${niveau} ${materiel} ${p}`).toBeLessThan(0.1);
        }
      }
    }
  });

  it('« Bras et épaules » s’en tient aux bras et aux épaules, avec ou sans poids', () => {
    for (const [materiel, mini] of [[[], 0.5], [['poids'], 0.65]] as const) for (const niveau of [0, 1]) {
      const { part } = parts({ accent: 'haut', niveau, materiel: [...materiel] });
      expect(part('bras') + part('epaules'), `${materiel} ${niveau}`).toBeGreaterThan(mini);
      expect(part('cuisses') + part('fessiers') + part('ventre')).toBe(0);
    }
  });

  it('jamais de musculation des bras dans une séance de souplesse, de jambes, d’abdos ou de dos ; un peu en Pilates', () => {
    for (const niveau of [-1, 0, 1, 2]) {
      for (const accent of ['souplesse', 'calme', 'jambes', 'abdos', 'dos']) {
        const { part } = parts({ accent, niveau, materiel: TOUT });
        expect([part('bras'), part('epaules')], accent).toEqual([0, 0]);
      }
      expect(parts({ accent: 'pilates', niveau, materiel: TOUT }).part('bras')).toBeLessThan(0.15);
    }
    for (const accent of ['souplesse', 'calme']) expect(parts({ accent, materiel: ['poids'] }).servi).toBe(0);
  });

  it('ils servent quand même, là où le thème s’y prête', () => {
    for (const accent of ['equilibre', 'muscle', 'haut', 'dos']) for (const materiel of [['poids'], ['elastique']]) {
      expect(parts({ accent, materiel }, 60).servi, `${accent} ${materiel}`).toBeGreaterThan(0.7);
    }
  });
});

describe('chaque thème va au bout de son idée', () => {
  const seances = (d: Partial<Demande>, fois = 20) => Array.from({ length: fois }, (_, graine) => composer({ ...base, routine: 'souplesse', graine, ...d }));
  const souffle = (s: Seance) => s.etapes.filter((x) => EXERCICES[x.ex]!.mouvement === 'respiration').reduce((t, x) => t + x.duree, 0);

  it('« Calme » finit par plusieurs minutes de souffle lent, quelle que soit sa durée', () => {
    for (const minutes of [10, 15, 25]) for (const s of seances({ accent: 'calme', minutes })) {
      expect(souffle(s), `${minutes}`).toBeGreaterThan(Math.min(0.25 * minutes * 60, 280));
      expect(souffle(s), `${minutes}`).toBeLessThan(400);
      expect(EXERCICES[s.etapes.at(-1)!.ex]!.mouvement).toBe('respiration');
    }
    const [s] = seances({ accent: 'calme' });
    expect(souffle(ajuster(s!, 8, 0, { ...base, accent: 'calme', routine: 'equilibre' }))).toBeLessThan(0.45 * 480);
  });

  it('« Dos » laisse de côté les enroulements et les rotations', () => {
    const gestes = seances({ accent: 'dos' }).flatMap((s) => s.etapes.filter((x) => x.bloc === 'corps').map((x) => EXERCICES[x.ex]!.mouvement));
    expect(gestes.filter((m) => ['flexion', 'rotation', 'adduction'].includes(m)).length / gestes.length).toBeLessThan(0.03);
  });

  describe('« Haut du corps » : tout ce qui est au-dessus de la taille, et rien d’autre', () => {
    const ZONES = { bras: ['bras', 'epaules'], dos: ['dos'], abdos: ['ventre', 'taille', 'gainage'] };
    const TIRER = (x: Etape) => EXERCICES[x.ex]!.mouvement === 'tirer' && partDe(EXERCICES[x.ex]!) === 'dos';
    const corps = (s: Seance) => s.etapes.filter((x) => x.bloc === 'corps');
    const part = (l: Etape[], ps: string[]) => l.filter((x) => ps.includes(partDe(EXERCICES[x.ex]!))).reduce((t, x) => t + x.duree, 0) / l.reduce((t, x) => t + x.duree, 0);
    /** Quelqu'un qui a l'habitude de « Complet », avec un tapis. */
    const historique = [6, 20].map((jours) => simuler({ niveau: 0, assiduite: 0.9, materiel: [], minutes: 15, echec: 0.03 }, jours).historique);
    const d = { accent: 'haut-du-corps', routine: 'equilibre', jour: '2027-02-10' };

    it('les bras, le dos et les abdos y sont chaque fois, même en cinq minutes', () => {
      for (const h of [[], ...historique]) for (const { id: niveau } of NIVEAUX) for (const minutes of [5, 15, 30]) for (const materiel of [[], TOUT]) for (const s of seances({ ...d, historique: h, niveau, minutes, materiel }, 5)) {
        const nom = `${niveau} ${minutes} ${materiel} : ${corps(s).map((x) => x.ex)}`;
        for (const ps of Object.values(ZONES)) expect(part(corps(s), ps), nom).toBeGreaterThan(0);
        expect(part(corps(s), Object.values(ZONES).flat()), nom).toBe(1);
      }
    });

    it('un équilibre entre les trois, dès la première fois sans tapis', () => {
      for (const tapis of [true, false]) for (const h of [[], ...historique]) for (const { id: niveau } of NIVEAUX) {
        const l = seances({ ...d, historique: h, niveau, ...(tapis ? {} : { tapis }) }).flatMap(corps);
        const nom = `tapis ${tapis}, ${h.length} séances, niveau ${niveau}`;
        // Debout, sans accessoire et sans pompe à sa portée, qui débute n'a que trois gestes de bras : les abdos complètent.
        const peu = !tapis && niveau < 0;
        for (const [z, min, max] of [['bras', peu ? 0.25 : 0.32, 0.5], ['dos', 0.12, 0.32], ['abdos', 0.28, peu ? 0.58 : 0.48]] as const) {
          expect(part(l, ZONES[z]), `${z}, ${nom}`).toBeGreaterThan(min);
          expect(part(l, ZONES[z]), `${z}, ${nom}`).toBeLessThan(max);
        }
      }
    });

    it('on y tire autant que le permet ce que l’on a, et on commence par les bras', () => {
      for (const materiel of [[], ['poids'], ['elastique']]) for (const h of historique) {
        const l = seances({ ...d, historique: h, materiel });
        expect(l.filter((s) => corps(s).some(TIRER)).length / l.length, `${materiel}`).toBeGreaterThan(0.75);
        const rang = (s: Seance, ps: string[]) => { const r = corps(s).flatMap((x, i) => (ps.includes(partDe(EXERCICES[x.ex]!)) ? [i] : [])); return r.reduce((a, b) => a + b, 0) / r.length; };
        expect(l.filter((s) => rang(s, ZONES.bras) < rang(s, ZONES.abdos)).length / l.length, `${materiel}`).toBeGreaterThan(0.6);
      }
    });

    it('elle finit par étirer la poitrine ou les côtés du dos', () => {
      for (const s of seances({ ...d, historique: historique[1]! })) {
        const etires = s.etapes.filter((x) => x.bloc === 'retour').flatMap((x) => EXERCICES[x.ex]!.etire);
        expect(etires.some((m) => ['pectoraux', 'dorsaux'].includes(m)), s.etapes.map((x) => x.ex).join(' ')).toBe(true);
      }
    });
  });

  it('« Jambes » étire les jambes', () => {
    for (const s of seances({ accent: 'jambes' })) {
      const etires = s.etapes.filter((x) => x.bloc === 'retour').flatMap((x) => EXERCICES[x.ex]!.etire);
      expect(etires.some((m) => ['ischios', 'quadriceps', 'psoas', 'fessiers', 'mollets', 'adducteurs'].includes(m))).toBe(true);
    }
  });
});

describe('ordre de la séance', () => {
  const { seances } = simuler({ niveau: 0, assiduite: 1, materiel: ['poids'], minutes: 15, echec: 0.05 }, 60);
  const fortes = seances.filter(({ s }) => s.recette === 'complet').map(({ s }) => s.etapes.filter((x) => x.cote !== 'G').map((x) => ({ ...x, e: EXERCICES[x.ex]! })));
  const part = (f: (s: (typeof fortes)[number]) => boolean) => fortes.filter(f).length / fortes.length;

  it('s’échauffe debout, du plus doux au plus vif', () => {
    for (const s of fortes) {
      const eveil = s.filter((x) => x.bloc === 'eveil').map((x) => x.e);
      expect(eveil.length).toBeGreaterThanOrEqual(2);
      expect(eveil[0]!.effort).toBeLessThanOrEqual(2);
      expect(eveil.every((e, i) => i === 0 || e.effort >= eveil[i - 1]!.effort)).toBe(true);
      if (s.find((x) => x.bloc === 'corps')!.e.position === 'debout') expect(eveil.every((e) => e.position === 'debout')).toBe(true);
    }
  });

  it('s’échauffe toujours, même en cinq minutes au plus haut niveau, et ne saute pas à froid', () => {
    for (const accent of ['equilibre', 'muscle', 'cardio', 'pilates', 'jambes']) for (const niveau of [-1, 0, 1, 2]) for (const minutes of [5, 15]) {
      const s = simuler({ accent, niveau, assiduite: 1, materiel: [], minutes, echec: 0.05 }, 30).seances;
      let froids = 0;
      for (const { s: { etapes } } of s) {
        const eveil = etapes.filter((x) => x.bloc === 'eveil');
        expect(eveil.reduce((t, x) => t + x.duree, 0), `${accent} ${niveau} ${minutes}`).toBeGreaterThanOrEqual(minutes === 5 ? 24 : 60);
        let t = 0;
        for (const x of etapes) {
          const e = EXERCICES[x.ex]!;
          if (t + x.prep < 180 && (e.effort >= 5 || e.sollicite.includes('impact'))) { froids++; break; }
          t += x.prep + x.duree;
        }
      }
      if (minutes === 15) expect(froids / s.length, `${accent} ${niveau}`).toBeLessThan(0.1);
    }
  });

  it('commence debout, n’attaque pas par le plus dur, et ne se relève presque jamais', () => {
    const corps = (s: (typeof fortes)[number]) => s.filter((x) => x.bloc === 'corps').map((x) => x.e);
    expect(part((s) => corps(s)[0]!.position === 'debout')).toBeGreaterThan(0.85);
    expect(part((s) => corps(s)[0]!.effort < Math.max(...corps(s).map((e) => e.effort)))).toBeGreaterThan(0.7);
    expect(part((s) => corps(s).every((e, i, l) => i === 0 || e.position !== 'debout' || l[i - 1]!.position === 'debout'))).toBeGreaterThan(0.9);
  });

  it('aucun geste n’est là tous les jours', () => {
    const fois: Record<string, number> = {};
    for (const s of fortes) for (const l of new Set(s.filter((x) => x.bloc === 'corps').map((x) => x.e.lignee))) fois[l] = (fois[l] ?? 0) + 1;
    for (const [l, n] of Object.entries(fois)) expect(n / fortes.length, l).toBeLessThan(0.75);
    // Le premier exercice change, lui aussi.
    const premiers = fortes.map((s) => s.find((x) => x.bloc === 'corps')!.ex);
    expect(new Set(premiers).size).toBeGreaterThanOrEqual(8);
  });

  it('un étirement au moins avant le souffle de la fin', () => {
    for (const s of fortes) expect(s.filter((x) => x.bloc === 'retour').length).toBeGreaterThanOrEqual(2);
  });

  it('après l’effort, à tout niveau, deux étirements courts plutôt qu’un long, sur ce qui a travaillé', () => {
    for (const accent of ['equilibre', 'muscle', 'cardio', 'pilates']) for (const niveau of [-1, 0, 2]) {
      const jours = simuler({ accent, niveau, assiduite: 1, materiel: [], minutes: 15, echec: 0.05 }, 30).seances.map(({ s }) => s).filter((s) => s.recette !== 'doux');
      let nombre = 0, utiles = 0;
      for (const s of jours) {
        const travailles = new Set(s.etapes.filter((x) => x.bloc === 'corps').flatMap((x) => EXERCICES[x.ex]!.muscles.principaux));
        for (const x of s.etapes) if (x.bloc === 'retour' && x.cote !== 'G' && EXERCICES[x.ex]!.famille === 'souplesse') {
          nombre++;
          expect(x.duree, x.ex).toBeLessThanOrEqual(60);
          if (EXERCICES[x.ex]!.etire.some((m) => travailles.has(m))) utiles++;
        }
      }
      expect(nombre / jours.length, `${accent} ${niveau}`).toBeGreaterThan(1.5);
      expect(utiles / nombre, `${accent} ${niveau}`).toBeGreaterThan(0.85);
    }
  });
});

describe('ce que l’on retient des coachs', () => {
  type Pas = Seance['etapes'][number] & { e: (typeof EXERCICES)[string] };
  const moyenne = (l: Pas[]) => l.reduce((t, x) => t + x.e!.effort, 0) / l.length;
  const simulees = new Map<string, { recette?: string; faits: string[]; corps: Pas[] }[]>();
  /** Soixante jours de suite, calculés une seule fois par routine et par niveau. */
  const suivre = (accent: string, niveau: number) => {
    const cle = `${accent} ${niveau}`;
    if (!simulees.has(cle)) {
      simulees.set(cle, simuler({ accent, niveau, assiduite: 1, materiel: [], minutes: 15, echec: 0.05 }, 60).seances.map(({ s }) => ({
        recette: s.recette, faits: s.etapes.map((x) => EXERCICES[x.ex]!.lignee), corps: s.etapes.filter((x) => x.bloc === 'corps' && x.cote !== 'G').map((x) => ({ ...x, e: EXERCICES[x.ex]! })) as Pas[],
      })));
    }
    return simulees.get(cle)!;
  };
  const cas = (['equilibre', 'equilibre-sans-cardio', 'muscle', 'cardio', 'pilates'] as const).flatMap((a) => [-1, 0, 1, 2].map((n) => [a, n] as const));

  it.each(cas)('un temps fort d’un seul tenant, puis la pente redescend : %s, niveau %i', (accent, niveau) => {
    const exigeantes = suivre(accent, niveau).filter((s) => s.recette !== 'doux');
    let avec = 0, monte = 0, finit = 0;
    for (const { corps } of exigeantes) {
      const bloc = corps.filter((x) => x.fort);
      if (corps.at(-1)!.e.effort < moyenne(corps)) finit++;
      if (!bloc.length) continue;
      avec++;
      expect(bloc.length).toBeGreaterThanOrEqual(2);
      expect(bloc.length).toBeLessThanOrEqual(niveau < 0 ? 2 : 3);
      // D'un seul tenant, sur place, jamais au tout début ni à la toute fin.
      const debut = corps.findIndex((x) => x.fort);
      expect(bloc.every((x, i) => corps[debut + i] === x)).toBe(true);
      expect(new Set(bloc.map((x) => x.e.position)).size).toBe(1);
      expect(corps.at(-1)!.fort).toBeUndefined();
      expect(bloc.every((x) => x.e.effort >= 3)).toBe(true);
      if (debut > 0) monte++;
      expect(moyenne(bloc)).toBeGreaterThanOrEqual(moyenne(corps) - 0.3);
    }
    // Au tout premier niveau, sans cardio, il y a peu d'efforts à enchaîner sur place.
    expect(avec / exigeantes.length).toBeGreaterThan(accent === 'pilates' || (niveau < 0 && accent !== 'cardio') ? 0.7 : 0.85);
    expect(monte / avec).toBeGreaterThan(0.9);
    expect(finit / exigeantes.length).toBeGreaterThan(0.75);
  });

  it('le temps fort ne contient que des gestes déjà pratiqués', () => {
    for (const accent of ['equilibre', 'cardio', 'pilates']) {
      const vus = new Set<string>();
      let forts = 0, neufs = 0;
      suivre(accent, 0).forEach(({ corps }, i) => {
        if (i >= 3) for (const x of corps) if (x.fort) (forts++, (neufs += vus.has(x.e.lignee) ? 0 : 1));
        for (const x of corps) vus.add(x.e.lignee);
      });
      expect(neufs / forts, accent).toBeLessThan(0.03);
    }
  });

  it('un répertoire stable : rarement plus de deux gestes nouveaux dans une séance', () => {
    for (const [accent, niveau] of cas) {
      const vus = new Set<string>();
      let trop = 0;
      const seances = suivre(accent, niveau);
      seances.forEach(({ corps, faits }, i) => {
        const neufs = new Set(corps.map((x) => x.e.lignee).filter((l) => !vus.has(l)));
        if (i >= 3 && neufs.size > 2) trop++;
        faits.forEach((l) => vus.add(l)); // un geste déjà fait à l'échauffement n'est plus nouveau
      });
      expect(trop, `${accent} ${niveau}`).toBeLessThanOrEqual(1);
    }
  });

  it('en Pilates, on finit par une extension du dos', () => {
    for (const niveau of [0, 1, 2]) {
      const seances = suivre('pilates', niveau).filter((s) => s.recette === 'pilates');
      expect(seances.filter(({ corps }) => partDe(corps.at(-1)!.e) === 'dos').length / seances.length).toBeGreaterThan(0.8);
    }
  });

  it('aucun temps fort les jours doux ni dans les séances calmes', () => {
    for (const accent of ['equilibre', 'souplesse']) for (const { recette, corps } of suivre(accent, 1)) {
      if (accent === 'souplesse' || recette === 'doux') expect(corps.some((x) => x.fort)).toBe(false);
    }
  });

  it('il s’enchaîne sans pause, puis on souffle', () => {
    const s = composer({ ...base, niveau: 1, accent: 'cardio', jour: '2027-01-04' });
    const i = s.etapes.findIndex((x) => x.fort);
    const n = s.etapes.filter((x) => x.fort).length;
    expect(i).toBeGreaterThan(0);
    expect(s.etapes[i + n]!.prep).toBeGreaterThanOrEqual(6);
  });

  it('raccourcir ou allonger ne laisse pas un temps fort d’un seul exercice', () => {
    for (let graine = 0; graine < 12; graine++) for (const minutes of [5, 8, 25]) {
      const d = { ...base, niveau: 1, graine };
      const bloc = ajuster(composer(d), minutes, 0, d).etapes.filter((x) => x.fort && x.cote !== 'G');
      expect(bloc.length, `${graine} ${minutes}`).not.toBe(1);
    }
  });
});

describe('progression', () => {
  const niveauMoyen = (h: SeanceFaite[], jour: string, niveau = 0) => {
    let t = 0, n = 0;
    for (let g = 0; g < 12; g++) for (const x of composer({ ...base, jour, historique: h, graine: g, niveau, accent: 'cardio' }).etapes) {
      if (x.bloc !== 'corps') continue;
      t += EXERCICES[x.ex]!.niveau + (x.niveau ?? 1) / 3;
      n++;
    }
    return t / n;
  };
  const { historique } = simuler({ niveau: 0, assiduite: 0.9, materiel: [], minutes: 15, echec: 0 }, 60);

  it('durcit avec la pratique, redescend après une longue pause', () => {
    const debut = niveauMoyen([], '2027-01-01');
    const apres = niveauMoyen(historique, '2027-03-03');
    const pause = niveauMoyen(historique, '2027-05-15');
    expect(apres).toBeGreaterThan(debut + 0.5);
    expect(pause).toBeLessThan(apres);
  });

  it('ne change rien après quelques jours manqués', () => {
    const h = historique.slice(0, 20);
    const jour = (n: number) => new Date(Date.parse(h.at(-1)!.jour) + n * 864e5).toISOString().slice(0, 10);
    expect(niveauMoyen(h, jour(6))).toBeCloseTo(niveauMoyen(h, jour(5)), 0);
  });

  it('continue quand il n’y a pas plus dur à proposer : les séries s’allongent au fil des mois', () => {
    // Les mêmes gestes, au même palier, durent plus longtemps au cinquième mois qu'au début. L'arithmétique : progression.test.ts.
    const { seances } = simuler({ niveau: 0, assiduite: 1, materiel: [], minutes: 15, echec: 0 }, 150);
    const series = (ex: string, de: number, a: number) => seances.slice(de, a).flatMap(({ s }) => s.etapes)
      .filter((x) => x.ex === ex && x.bloc === 'corps' && x.niveau === 3 && x.variante !== 'allege').map((x) => x.duree);
    const moyenne = (l: number[]) => l.reduce((t, x) => t + x, 0) / l.length;
    const suivis = Object.keys(EXERCICES).map((ex) => [series(ex, 0, 50), series(ex, 110, 150)] as const).filter(([x, y]) => x.length > 1 && y.length > 1);
    expect(suivis.length).toBeGreaterThan(8);
    expect(suivis.filter(([x, y]) => moyenne(y) > moyenne(x)).length / suivis.length).toBeGreaterThan(0.7);
  });

  it('une séance interrompue ne compte ni comme un échec ni comme un refus', () => {
    const s = composer(base);
    const coupee = faite(s, base.jour, (i) => (i < 6 ? 1 : 0));
    const d = { ...base, jour: '2027-01-05', historique: [coupee] };
    verifier(composer(d), d);
  });

  it('propose un jour doux après trois jours exigeants, et pas avant', () => {
    const h: SeanceFaite[] = [];
    const recettes = ['2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07'].map((jour) => {
      const s = composer({ ...base, jour, historique: h });
      h.push(faite(s, jour));
      return s.recette;
    });
    expect(recettes).toEqual(['complet', 'complet', 'complet', 'doux']);
    // Un jour sans séance a déjà reposé.
    expect(composer({ ...base, jour: '2027-01-08', historique: h.slice(0, 3) }).recette).toBe('complet');
  });
});

describe('un exercice seul', () => {
  const cas = Object.values(EXERCICES).flatMap((e) => [[], ...e.option.map((m) => [m])].map((avec) => ({ ex: e.id, avec })));
  it.each(cas)('$ex $avec', ({ ex, avec }) => {
    const e = EXERCICES[ex]!, s = seul(ex, avec);
    expect(s.etapes.map((x) => x.cote)).toEqual(e.bilateral ? ['D', 'G'] : [undefined]);
    for (const x of s.etapes) {
      expect(x.ex).toBe(ex);
      expect([...(x.avec ?? [])].sort()).toEqual([...new Set([...e.materiel, ...avec])].sort());
      expect(Number.isInteger(x.duree) && Number.isInteger(x.prep)).toBe(true);
      expect(x.duree).toBe(e.doses[0] * dureeCycle(e));
    }
    expect(s.etapes[0]!.prep).toBeGreaterThanOrEqual(enPlace(null, e));
  });
  it('un accessoire étranger à la fiche est ignoré', () => expect(seul('cobra', ['poids']).etapes[0]!.avec).toBeUndefined());
});

describe('modifier une séance', () => {
  const jours = Array.from({ length: 20 }, (_, i) => `2027-03-${String(i + 1).padStart(2, '0')}`);

  it('allonge et raccourcit sans toucher à ce qui est fait', () => {
    for (const jour of jours) {
      const d = { ...base, jour, materiel: TOUT };
      const s = composer(d);
      for (const depuis of [0, 5, 9]) for (const minutes of [10, 12, 20, 25]) {
        const faitAvant = dureeTotale(s.etapes.slice(0, depuis));
        const n = ajuster(s, minutes, depuis, d);
        expect(n.etapes.slice(0, depuis)).toEqual(s.etapes.slice(0, depuis));
        if (minutes * 60 > faitAvant + 150) verifier(n, d, 40);
      }
    }
  });

  it('remplace un exercice par un autre de même durée, le reste ne bouge pas', () => {
    for (const jour of jours) {
      const d = { ...base, jour };
      const s = composer(d);
      s.etapes.forEach((x, i) => {
        const n = remplacer(s, i, d);
        // Une première série déjà faite reste ; tout ce qui suit est remplacé.
        expect(n.etapes.slice(i - (x.cote === 'G' ? 1 : 0)).some((y) => y.ex === x.ex)).toBe(false);
        expect(Math.abs(dureeTotale(n.etapes) - dureeTotale(s.etapes))).toBeLessThanOrEqual(60);
        const autres = (z: Seance) => new Set(z.etapes.map((y) => y.ex));
        expect([...autres(s)].filter((id) => !autres(n).has(id) && id !== x.ex)).toEqual([]);
      });
    }
  });

  it('propose le même geste plus facile ou plus dur', () => {
    const d = { ...base, accent: 'abdos' };
    const s = composer(d);
    const i = s.etapes.findIndex((x) => EXERCICES[x.ex]!.lignee === 'planche' || EXERCICES[x.ex]!.rang > 1);
    const vise = EXERCICES[s.etapes[i]!.ex]!;
    const facile = EXERCICES[varier(s, i, -1, d).etapes[i]!.ex]!;
    expect(facile.lignee).toBe(vise.lignee);
    expect(facile.rang).toBeLessThan(vise.rang);
  });

  it('trouve toujours plus facile et plus dur : un autre geste, ou une autre dose dans le bon sens', () => {
    let sans = 0, n = 0;
    for (const jour of jours) for (const niveau of [-1, 0, 2]) {
      const d = { ...base, jour, niveau };
      const s = composer(d);
      s.etapes.forEach((x, i) => {
        if (x.cote === 'G') return;
        for (const sens of [-1, 1] as const) {
          n++;
          const v = varier(s, i, sens, d);
          if (v === s) { sans++; continue; }
          const y = v.etapes[i]!;
          if (y.ex === x.ex) expect(Math.sign(y.duree - x.duree), `${x.ex} ${sens}`).toBe(sens);
          else expect(Math.sign(EXERCICES[y.ex]!.rang - EXERCICES[x.ex]!.rang)).toBe(sens);
        }
      });
    }
    expect(sans / n).toBeLessThan(0.02);
  });

  it('ce qui remplace un effort du temps fort n’en est que s’il s’y enchaîne', () => {
    let n = 0;
    for (const jour of jours) for (const niveau of [0, 2]) {
      const d = { ...base, jour, niveau };
      const s = composer(d);
      s.etapes.forEach((x, i) => {
        if (!x.fort || x.cote === 'G') return;
        for (const v of [remplacer(s, i, d), varier(s, i, 1, d), varier(s, i, -1, d)]) {
          const e = EXERCICES[v.etapes[i]!.ex]!;
          if (v.etapes[i]!.fort) expect([e.position, e.effort >= 3], `${x.ex} puis ${e.id}`).toEqual([EXERCICES[x.ex]!.position, true]);
          else n++;
        }
      });
    }
    expect(n).toBeGreaterThan(0);
  });
});
