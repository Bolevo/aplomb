// Le programme automatique : des séances toujours complètes, un thème par jour, rien à régler.
import { describe, expect, it } from 'vitest';
import { ACCENTS, CATEGORIES, EXERCICES, NIVEAUX, THEMES, composer, programme, themeDe, themeDeExercice } from '../index';
import { PAR_THEME } from '../commun';
import { simuler } from '../outils/simuler';
import type { Demande, Seance, SeanceFaite } from '../types';

const base: Demande = { jour: '2027-03-01', minutes: 15, materiel: [], exclus: [], favoris: [], historique: [] };
const plusTard = (jour: string, n: number) => new Date(Date.parse(jour) + n * 86_400_000).toISOString().slice(0, 10);
const faite = (s: Seance, jour: string, plus: Partial<SeanceFaite> = {}): SeanceFaite => ({
  id: s.id, jour, debut: 0, duree: 900, compte: true, accent: s.accent, theme: s.theme, niveau: s.niveau,
  etapes: s.etapes.map((x) => ({ ex: x.ex, cote: x.cote, duree: x.duree, niveau: x.niveau, variante: x.variante, fait: 1 })), ...plus,
});
/** Suit la routine : une séance chaque jour de la liste. */
function suivre(jours: number[], d: Partial<Demande> = {}, depart: SeanceFaite[] = []) {
  const historique = [...depart];
  for (const n of jours) {
    const jour = plusTard(base.jour, n);
    historique.push(faite(composer({ ...base, ...d, jour, historique }), jour));
  }
  return historique;
}
const themes = (h: SeanceFaite[]) => h.map((s) => s.theme);
const TOUR = ['force', 'abdos', 'haut', 'jambes', 'pilates'];

describe('les grands thèmes', () => {
  it('chaque exercice en a un seul, le même partout', () => {
    const connus = THEMES.map((t) => t.id);
    for (const c of CATEGORIES) {
      expect(connus).toContain(c.id);
      expect(c.nom).toBe(THEMES.find((t) => t.id === c.id)!.nom);
      for (const ex of c.groupes.flatMap((g) => g.ex)) expect(themeDeExercice(ex), ex).toBe(c.id);
    }
    for (const ex of Object.keys(EXERCICES)) expect(connus, ex).toContain(themeDeExercice(ex));
    expect(themeDeExercice('inconnu')).toBe('');
  });

  it('tiennent dans une petite case, et chaque type de séance s’y rattache', () => {
    for (const t of THEMES) expect(t.court.length, t.id).toBeLessThanOrEqual(8);
    expect(new Set(THEMES.map((t) => t.court)).size).toBe(THEMES.length);
    for (const a of ACCENTS) if (a.theme) expect(THEMES.map((t) => t.id)).toContain(a.theme);
    // Seules les routines qui font alterner les thèmes n'en ont pas un à elles.
    expect(ACCENTS.filter((a) => !a.theme).map((a) => a.id)).toEqual(['equilibre', 'equilibre-sans-cardio', 'muscle']);
  });

  it('toute séance en porte un, et le titre le dit', () => {
    for (const { id: accent, theme } of ACCENTS) for (const routine of [accent, 'equilibre']) {
      const s = composer({ ...base, accent, routine });
      expect(s.titre).toBe(THEMES.find((t) => t.id === s.theme)!.nom);
      if (theme && s.recette !== 'doux') expect(s.theme).toBe(theme);
    }
  });
});

describe('le programme', () => {
  it('annonce exactement ce qui sera composé, à tout niveau et dans toute routine', () => {
    for (const accent of ACCENTS.filter((a) => a.profil).map((a) => a.id)) for (const { id: niveau } of NIVEAUX) {
      const d = { accent, niveau };
      const prevu = programme({ ...base, ...d }, 14);
      expect(prevu[0]!.jour).toBe(base.jour);
      const h = suivre([...Array(14).keys()], d);
      expect(prevu.map((x) => x.theme), `${accent} ${niveau}`).toEqual(themes(h));
      expect(prevu.map((x) => x.jour)).toEqual(h.map((s) => s.jour));
    }
  });

  it('fait le tour des thèmes, avec de la mobilité après quelques jours exigeants', () => {
    for (const { id: niveau } of NIVEAUX) {
      const l = programme({ ...base, niveau }, 28).map((x) => x.theme);
      for (const t of TOUR) expect(l.filter((x) => x === t).length, `${t} ${niveau}`).toBeGreaterThanOrEqual(3);
      expect(l.join(' ')).not.toMatch(/mobilite mobilite/);
      for (let i = 0; i + 5 <= l.length; i++) expect(l.slice(i, i + 5), `jour ${i}, niveau ${niveau}`).toContain('mobilite');
      const forts = l.filter((x) => x !== 'mobilite');
      for (let i = 0; i + 5 <= forts.length; i++) expect(new Set(forts.slice(i, i + 5)).size).toBe(5);
    }
  });

  it('commence demain quand la séance du jour est faite', () => {
    const h = suivre([0]);
    const l = programme({ ...base, historique: h }, 3);
    expect(l.map((x) => x.jour)).toEqual(['2027-03-02', '2027-03-03', '2027-03-04']);
    expect(l[0]!.theme).toBe('abdos');
    expect(programme({ ...base, historique: h }, 0)).toEqual([]);
  });

  it('un jour manqué ne fait rien perdre : son thème passe au jour suivant', () => {
    const h = suivre([0, 1]);
    const prevu = programme({ ...base, jour: '2027-03-03', historique: h }, 1)[0]!.theme;
    expect(programme({ ...base, jour: '2027-03-05', historique: h }, 1)[0]!.theme).toBe(prevu);
  });

  it('qui vient de temps en temps voit aussi tous les thèmes et de la mobilité', () => {
    const vus = themes(suivre([0, 3, 7, 9, 13, 16, 20, 22, 26, 29, 33, 35]));
    for (const t of [...TOUR, 'mobilite']) expect(vus, t).toContain(t);
  });

  it('une séance demandée pour une fois compte pour ce qu’elle travaille', () => {
    const h = suivre([0]);
    const abdos = composer({ ...base, jour: '2027-03-02', historique: h, accent: 'abdos', routine: 'equilibre' });
    const suite = programme({ ...base, jour: '2027-03-03', historique: [...h, faite(abdos, '2027-03-02')] }, 1);
    expect(suite[0]!.theme).toBe('haut');
  });

  it('une séance que la personne ne compte pas laisse le programme en place', () => {
    const h = suivre([0]);
    const s = composer({ ...base, jour: '2027-03-02', historique: h });
    expect(programme({ ...base, jour: '2027-03-03', historique: [...h, faite(s, '2027-03-02', { compte: false })] }, 1)[0]!.theme).toBe(s.theme);
  });

  it('lit aussi les séances d’avant les thèmes', () => {
    const sans = (s: SeanceFaite) => { const { theme: _, ...reste } = s; return reste as SeanceFaite; };
    const h = suivre([...Array(20).keys()]);
    // Un jour léger se reconnaît d'un jour exigeant. Les routines d'alors n'avaient pas de jour Pilates.
    for (const s of h.filter((x) => x.theme !== 'pilates')) expect(themeDe(sans(s)) === 'mobilite', `${s.jour} ${s.theme}`).toBe(s.theme === 'mobilite');
    for (const accent of ['haut-du-corps', 'abdos', 'jambes', 'haut', 'dos', 'cardio', 'pilates', 'souplesse', 'calme']) {
      const s = faite(composer({ ...base, accent, routine: 'equilibre' }), base.jour);
      expect(themeDe(sans(s)), accent).toBe(ACCENTS.find((a) => a.id === accent)!.theme);
    }
    expect(themeDe({ ...h[0]!, theme: 'inconnu', etapes: [] })).toBeUndefined();
    expect(() => programme({ ...base, jour: '2027-04-01', historique: h.map(sans) }, 14)).not.toThrow();
  });

  it('répond vite, même après un an de séances', () => {
    const h = suivre([...Array(12).keys()]);
    const an = Array.from({ length: 365 }, (_, i) => ({ ...h[i % 12]!, jour: plusTard('2026-03-01', i) }));
    programme({ ...base, historique: an }, 14);
    const debut = performance.now();
    for (let i = 0; i < 20; i++) programme({ ...base, historique: an }, 14);
    expect((performance.now() - debut) / 20).toBeLessThan(20);
  });
});

describe('chaque séance reste complète', () => {
  const ZONES = ['jambes', 'haut', 'abdos'];
  it.each(['equilibre', 'equilibre-sans-cardio', 'muscle'].flatMap((a) => NIVEAUX.map((n) => [a, n.id] as const)))('%s, niveau %i : tout le corps, et le thème se sent', (accent, niveau) => {
    // trois personnes : en dix semaines, un thème ne revient qu'une dizaine de fois, trop peu pour une moyenne
    const seances = [14, 15, 16].flatMap((minutes) => simuler({ accent, niveau, assiduite: 1, materiel: [], minutes, echec: 0.05 }, 70).seances);
    const fortes = seances.filter(({ s }) => s.recette !== 'doux');
    let completes = 0;
    const parts: Record<string, number[]> = {};
    for (const { s } of fortes) {
      const corps = s.etapes.filter((x) => x.bloc === 'corps');
      const temps = (l: typeof corps) => l.reduce((t, x) => t + x.duree, 0);
      if (ZONES.every((z) => corps.some((x) => themeDeExercice(x.ex) === z))) completes++;
      expect(corps.some((x) => themeDeExercice(x.ex) === 'cardio'), `${s.theme}`).toBe(accent === 'equilibre');
      const zone = PAR_THEME.get(s.theme!)!.zone;
      const au = corps.filter((x) => (zone ? themeDeExercice(x.ex) === s.theme : s.theme === 'pilates' ? EXERCICES[x.ex]!.style === 'pilates' : EXERCICES[x.ex]!.style === 'renfo'));
      (parts[s.theme!] ??= []).push(temps(au) / temps(corps));
      expect(s.etapes.some((x) => EXERCICES[x.ex]!.famille === 'souplesse')).toBe(true);
    }
    expect(completes / fortes.length).toBeGreaterThan(0.95);
    for (const [t, l] of Object.entries(parts)) expect(l.reduce((a, b) => a + b, 0) / l.length, t).toBeGreaterThan(0.42);
  });

  it('le thème garde les mêmes repères quelques semaines, puis en change', () => {
    const jours = suivre([...Array(60).keys()]).filter((s) => s.theme === 'jambes');
    const gestes = jours.map((s) => new Set(s.etapes.filter((x) => EXERCICES[x.ex]!.effort >= 3).map((x) => EXERCICES[x.ex]!.lignee)));
    const communs = (a: Set<string>, b: Set<string>) => [...a].filter((x) => b.has(x)).length;
    // Dans un cycle, deux séances de même thème se ressemblent plus qu'à deux cycles de distance.
    const proches: number[] = [], loin: number[] = [];
    gestes.forEach((a, i) => gestes.slice(i + 1).forEach((b, k) => (k === 0 ? proches : k >= 4 ? loin : []).push(communs(a, b))));
    const moyenne = (l: number[]) => l.reduce((t, x) => t + x, 0) / l.length;
    expect(moyenne(proches)).toBeGreaterThanOrEqual(2);
    expect(moyenne(proches)).toBeGreaterThan(moyenne(loin));
  });
});
