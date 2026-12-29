// Les choix de la personne, tous ensemble : routine, séance pour une fois, niveau, durée, accessoires, zones à ménager,
// fréquence des exercices, historique. Des propriétés vraies partout, plutôt que des cas choisis.
import { describe, expect, it } from 'vitest';
import { ACCENTS, CATEGORIES, EXERCICES, MATERIEL, NIVEAUX, ZONES, accentDe, ajuster, composer, programme, remplacer, themeDe, varier } from '../index';
import { ACCENTS as LIGNES, accentDe as ligneDe, estCardio, hasard, RECETTES, rythmeDe } from '../commun';
import { dureeTotale } from '../composer';
import type { Demande, Seance, SeanceFaite } from '../types';

const base: Demande = { jour: '2027-03-01', minutes: 15, materiel: [], exclus: [], favoris: [], historique: [] };
const plusTard = (jour: string, n: number) => new Date(Date.parse(jour) + n * 86_400_000).toISOString().slice(0, 10);
const faite = (s: Seance, jour: string, plus: Partial<SeanceFaite> = {}): SeanceFaite => ({
  id: `${s.id}-${jour}`, jour, debut: Date.parse(jour), duree: 900, compte: true, accent: s.accent, theme: s.theme, niveau: s.niveau,
  etapes: s.etapes.map((x) => ({ ex: x.ex, cote: x.cote, duree: x.duree, niveau: x.niveau, variante: x.variante, fait: 1 })), ...plus,
});
const AVEC = 'equilibre', SANS = 'equilibre-sans-cardio';
const cardio = (s: Seance) => s.etapes.filter((x) => estCardio(EXERCICES[x.ex]!));
const duree = (l: Seance['etapes']) => l.reduce((t, x) => t + x.duree, 0);

describe('les types de séance', () => {
  it('chacun est entier dans sa ligne : sa recette, son rythme, son thème ou un tour de thèmes', () => {
    const ids = LIGNES.map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const a of LIGNES) {
      expect(RECETTES[a.recette], a.id).toBeDefined();
      if (a.rythme) expect(RECETTES[rythmeDe(a)!.doux], a.id).toBeDefined();
      expect(!!a.theme, a.id).toBe(!rythmeDe(a)?.tour?.length);
      if (a.profil) expect(a.detail, a.id).toBeTruthy();
    }
  });

  it('les deux « Complet » ne diffèrent que par le cardio, et le premier est la routine par défaut', () => {
    const { id: _, nom: _n, detail: _d, cardio: avec, ...un } = ligneDe(AVEC);
    const { id: _i, nom: _o, detail: _e, cardio: sans, ...autre } = ligneDe(SANS);
    expect(un).toEqual(autre);
    expect([avec, sans]).toEqual([true, undefined]);
    expect(ACCENTS[0]).toMatchObject({ id: AVEC, profil: true });
  });

  it('le cardio n’est que là où le nom le dit', () => {
    for (const a of LIGNES) expect(!!a.cardio, a.nom).toBe(/cardio/i.test(a.nom) && !/sans cardio/i.test(a.nom));
  });

  it('un identifiant inconnu donne la routine par défaut', () => {
    for (const id of [undefined, '', 'x', 'constructor']) expect(accentDe(id).id).toBe(AVEC);
    for (const a of ACCENTS) expect(accentDe(a.id)).toBe(a);
    expect(composer({ ...base, accent: 'x' })).toEqual(composer(base));
  });

  it('« cardio » a un seul sens : la liste, la fiche et la séance disent pareil, et tous les sauts en sont', () => {
    const liste = CATEGORIES.find((c) => c.id === 'cardio')!.groupes.flatMap((g) => g.ex);
    for (const e of Object.values(EXERCICES)) {
      expect(e.famille === 'cardio', e.id).toBe(liste.includes(e.id));
      if (e.sollicite.includes('impact')) expect(liste, e.id).toContain(e.id);
    }
  });
});

/** Des semaines d'usage, avec des changements d'avis : types de séance, niveaux, durées, séances d'avant les thèmes et les niveaux. */
function passe(r: () => number, seances: number): SeanceFaite[] {
  const un = <T,>(l: readonly T[]) => l[Math.floor(r() * l.length)]!;
  const h: SeanceFaite[] = [];
  let n = -seances * 2;
  while (n < 0) {
    const jour = plusTard(base.jour, n);
    const s = composer({ ...base, jour, historique: h, accent: un(ACCENTS).id, niveau: un(NIVEAUX).id, minutes: un([5, 10, 15]) });
    const f = faite(s, jour, { ressenti: un([-1, 0, 1, undefined]), compte: r() > 0.1 });
    if (r() < 0.3) delete f.niveau;
    if (r() < 0.3) delete f.theme;
    if (r() < 0.1) f.accent = un(['energie', '', 'disparu']);
    for (const x of f.etapes) if (r() < 0.1) x.fait = un([0, 0.4]);
    if (r() < 0.1) f.etapes.push({ ex: 'exercice-retire', fait: 1, duree: 30 });
    h.push(f);
    n += un([0, 1, 1, 1, 2, 5]);
  }
  return h.filter((x) => x.jour < base.jour);
}
const melanger = <T,>(l: T[], r: () => number) => l.map((x) => [r(), x] as const).sort((a, b) => a[0] - b[0]).map(([, x]) => x);

describe('toutes les combinaisons de choix', () => {
  const r = hasard(7);
  const un = <T,>(l: readonly T[]) => l[Math.floor(r() * l.length)]!;
  const quelques = <T,>(l: readonly T[], p: number) => l.filter(() => r() < p);
  // Ceux qui peuvent venir ici, où il y a un tapis : les autres ont leurs essais (tapis.test.ts).
  const ids = Object.values(EXERCICES).filter((e) => !e.sansTapis).map((e) => e.id);
  const passes = [[], [], ...[1, 4, 12, 30].map((n) => passe(hasard(n), n))];
  const demandes: Demande[] = Array.from({ length: 260 }, (_, graine) => ({
    ...base, graine, historique: un(passes),
    accent: un([...ACCENTS.map((a) => a.id), AVEC, AVEC, SANS, SANS, 'energie', 'x']), routine: un([undefined, AVEC, SANS, 'muscle', 'souplesse']),
    niveau: un(NIVEAUX).id, minutes: un([5, 7, 10, 15, 15, 20, 30, 45]),
    materiel: quelques(MATERIEL.map((m) => m.id), 0.4), menager: r() < 0.4 ? quelques(ZONES.map((z) => z.id), 0.3) : [],
    exclus: r() < 0.3 ? quelques(ids, 0.25) : r() < 0.2 ? un(un(CATEGORIES).groupes).ex : [], favoris: r() < 0.3 ? quelques(ids, 0.2) : [],
  }));
  const dit = (d: Demande) => JSON.stringify({ ...d, historique: d.historique.length, exclus: d.exclus.length, favoris: d.favoris.length });
  const seances = demandes.map((d) => composer(d));

  it('ce qui est écarté l’est partout, la durée est tenue, et le programme annonce ce qui est composé', () => {
    demandes.forEach((d, i) => {
      const s = seances[i]!;
      for (const x of s.etapes) {
        const e = EXERCICES[x.ex]!;
        expect(d.exclus, dit(d)).not.toContain(x.ex);
        expect(e.sollicite.some((z) => d.menager!.includes(z)), `${dit(d)} ${x.ex}`).toBe(false);
        for (const m of [...e.materiel, ...(x.avec ?? [])]) expect(d.materiel, dit(d)).toContain(m);
      }
      expect(Math.abs(dureeTotale(s.etapes) - d.minutes * 60), dit(d)).toBeLessThanOrEqual(45);
      expect(s.niveau).toBe(d.niveau);
      expect(programme(d, 1)[0], dit(d)).toEqual({ jour: d.jour, theme: s.theme });
    });
  });

  it('sans cardio : aucun, ni à l’échauffement, ni en remplaçant, en durcissant ou en allongeant', () => {
    demandes.forEach((d, i) => {
      if (ligneDe(d.accent).cardio) return;
      const s = seances[i]!;
      const autres = [s, ajuster(s, d.minutes + 10, 0, d), ajuster(s, 6, 0, d), ...s.etapes.slice(0, 8).flatMap((_, k) => [remplacer(s, k, d), varier(s, k, 1, d), varier(s, k, -1, d)])];
      for (const x of autres) expect(cardio(x).map((e) => e.ex), dit(d)).toEqual([]);
      // L'échauffement réchauffe quand même, dès qu'un geste vif reste permis.
      const vifs = s.etapes.filter((x) => x.bloc === 'eveil' && EXERCICES[x.ex]!.effort >= 2);
      if (!d.exclus.length && !d.menager!.length && !['doux', 'souplesse', 'calme'].includes(s.recette!)) expect(vifs.length, dit(d)).toBeGreaterThan(0);
    });
  });

  it('avec cardio : à chaque séance, et à sa dose', () => {
    let vues = 0;
    demandes.forEach((d, i) => {
      if (ligneDe(d.accent).id !== AVEC) return;
      const s = seances[i]!;
      const permis = Object.values(EXERCICES).filter((e) => estCardio(e) && !d.exclus.includes(e.id) && !e.sollicite.some((z) => d.menager!.includes(z)));
      if (permis.length < 6) return;
      vues++;
      const part = duree(cardio(s)) / duree(s.etapes);
      expect(part, dit(d)).toBeGreaterThan(s.recette === 'doux' ? 0.015 : 0.05);
      expect(part, dit(d)).toBeLessThan(0.24);
      const auCorps = cardio(s).filter((x) => x.bloc === 'corps');
      if (s.recette === 'doux') expect(auCorps, dit(d)).toEqual([]);
      else if (d.minutes >= 10) expect(auCorps.some((x) => EXERCICES[x.ex]!.cardio! >= 2), dit(d)).toBe(true);
    });
    expect(vues).toBeGreaterThan(40);
  });

  it('remplacer un exercice garde la dose de cardio', () => {
    demandes.slice(0, 80).forEach((d, i) => {
      const s = seances[i]!;
      // La routine « Cardio » emploie parfois tous les gestes de cardio : il n'en reste alors aucun autre à proposer.
      if (d.exclus.length || d.menager!.length || s.recette === 'cardio') return;
      s.etapes.forEach((x, k) => {
        const n = remplacer(s, k, d);
        expect(cardio(n).filter((y) => y.bloc === x.bloc).length, `${dit(d)} ${x.ex}`).toBe(cardio(s).filter((y) => y.bloc === x.bloc).length);
      });
    });
  });

  it('écarter tout le cardio de la liste revient à demander « sans cardio »', () => {
    const tout = CATEGORIES.find((c) => c.id === 'cardio')!.groupes.flatMap((g) => g.ex);
    demandes.slice(0, 60).forEach((d) => {
      const e = { ...d, routine: undefined, exclus: [...d.exclus, ...tout] };
      expect(composer({ ...e, accent: AVEC }).etapes, dit(d)).toEqual(composer({ ...e, accent: SANS }).etapes);
    });
  });

  it('la même demande donne la même séance, dans n’importe quel ordre et même en double', () => {
    demandes.slice(0, 80).forEach((d, i) => {
      const autre = (l: string[]) => melanger([...l, ...l.slice(0, 3), 'inconnu'], r);
      const e = { ...d, materiel: autre(d.materiel), exclus: autre(d.exclus), favoris: autre(d.favoris), menager: autre(d.menager!) };
      expect(composer(e), dit(d)).toEqual(seances[i]);
      expect(remplacer(seances[i]!, 3, e), dit(d)).toEqual(remplacer(seances[i]!, 3, d));
    });
  });
});

describe('des états, jamais des transitions', () => {
  /** Une séance par jour, avec chaque jour les choix de ce jour-là. */
  const suivre = (jours: Partial<Demande>[]) => {
    const historique: SeanceFaite[] = [];
    const seances = jours.map((d, n) => {
      const jour = plusTard(base.jour, n);
      const s = composer({ ...base, ...d, jour, historique });
      historique.push(faite(s, jour));
      return s;
    });
    return { historique, seances };
  };

  it('passer d’un « Complet » à l’autre ne change ni les thèmes, ni les jours légers, ni le programme', () => {
    const themes = (accents: string[]) => suivre(accents.map((accent) => ({ accent }))).seances.map((s) => [s.theme, s.recette]);
    const jours = [...Array(16).keys()];
    const attendu = themes(jours.map(() => AVEC));
    expect(themes(jours.map(() => SANS))).toEqual(attendu);
    expect(themes(jours.map((n) => (n % 3 ? AVEC : SANS)))).toEqual(attendu);
    // Pour une fois aussi : le jour léger reste léger.
    const { historique } = suivre(jours.slice(0, 3).map(() => ({ accent: AVEC })));
    const d = { ...base, jour: plusTard(base.jour, 3), historique, routine: AVEC };
    expect([composer({ ...d, accent: AVEC }).recette, composer({ ...d, accent: SANS }).recette, composer({ ...d, accent: 'muscle' }).recette]).toEqual(['doux', 'doux', 'muscle']);
    expect(programme({ ...d, accent: SANS }, 10)).toEqual(programme({ ...d, accent: AVEC }, 10));
  });

  it('une séance demandée pour une fois ouvre le programme, puis la routine reprend', () => {
    for (const { id: accent } of ACCENTS) {
      const { historique } = suivre([{}, {}]);
      const d = { ...base, jour: plusTard(base.jour, 2), historique, accent, routine: AVEC };
      const prevu = programme(d, 6);
      const s = composer(d);
      expect(prevu[0]!.theme, accent).toBe(s.theme);
      const suite = programme({ ...d, jour: plusTard(base.jour, 3), accent: AVEC, historique: [...historique, faite(s, d.jour)] }, 5);
      expect(prevu.slice(1), accent).toEqual(suite);
    }
  });

  it('un niveau choisi puis repris, sans séance entre les deux, ne laisse aucune trace', () => {
    const { historique } = suivre([...Array(30)].map(() => ({ niveau: 1 })));
    const d = { ...base, jour: plusTard(base.jour, 30), historique, niveau: 1 };
    const avant = composer(d);
    composer({ ...d, niveau: -1 });
    expect(composer(d)).toEqual(avant);
    // Ce qui a été gagné reste : au même niveau, rien n'est recalé.
    const effort = (s: Seance) => s.etapes.reduce((t, x) => t + EXERCICES[x.ex]!.niveau * x.duree, 0) / duree(s.etapes);
    expect(effort(composer({ ...d, niveau: -1 }))).toBeLessThan(effort(avant));
  });

  it('les goûts et le thème du jour ne changent pas la dose de cardio', () => {
    const groupes = CATEGORIES.find((c) => c.id === 'cardio')!.groupes.flatMap((g) => g.ex);
    const part = (d: Partial<Demande>, jours = 20) => {
      const { seances } = suivre([...Array(jours)].map(() => d));
      return seances.filter((s) => s.recette !== 'doux').map((s) => duree(cardio(s)) / duree(s.etapes));
    };
    for (const { id: niveau } of NIVEAUX) for (const favoris of [[], groupes]) {
      const l = part({ niveau, favoris });
      expect(Math.min(...l), `${niveau}`).toBeGreaterThan(0.07);
      expect(Math.max(...l), `${niveau}`).toBeLessThan(0.19);
      const moyenne = l.reduce((a, b) => a + b, 0) / l.length;
      expect(moyenne, `${niveau}`).toBeGreaterThan(0.1);
      expect(moyenne, `${niveau}`).toBeLessThan(0.15);
    }
  });

  it('relit les séances d’avant, sans niveau ni thème, et les recettes d’avant', () => {
    const { historique, seances } = suivre([...Array(12)].map(() => ({})));
    const anciennes = historique.map(({ niveau: _, theme: _t, ...x }) => x as SeanceFaite);
    expect(anciennes.map((s) => themeDe(s) === 'mobilite')).toEqual(historique.map((s) => s.theme === 'mobilite'));
    const d = { ...base, jour: plusTard(base.jour, 12), historique: anciennes };
    expect(composer(d).etapes.length).toBeGreaterThan(8);
    const gardee = { ...seances[1]!, recette: 'fort' };
    expect(ajuster(gardee, 20, 0, d).etapes).toEqual(ajuster(seances[1]!, 20, 0, d).etapes);
  });
});
