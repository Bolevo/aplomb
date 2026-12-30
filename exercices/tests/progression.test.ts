// Où en est chacun dans chaque lignée : une lecture de l'historique, avec les yeux du niveau choisi aujourd'hui.
import { describe, expect, it } from 'vitest';
import { ACCENTS, EXERCICES, NIVEAUX, composer, varier } from '../index';
import { hasard, LIGNEES, REGLAGES } from '../commun';
import { auDela, degreDe, degreDuJour, degreInitial, limite, lire, palierDe, plafond, rangDe } from '../progression';
import type { Demande, EtapeFaite, Seance, SeanceFaite } from '../types';

const base: Demande = { jour: '2027-03-01', minutes: 15, materiel: [], exclus: [], favoris: [], historique: [] };
const plusTard = (n: number) => new Date(Date.parse(base.jour) + n * 86_400_000).toISOString().slice(0, 10);
const faite = (s: Seance, jour: string, plus: Partial<SeanceFaite> = {}): SeanceFaite => ({
  id: `${s.id}-${jour}`, jour, debut: Date.parse(jour), duree: 900, compte: true, accent: s.accent, theme: s.theme, niveau: s.niveau,
  etapes: s.etapes.map((x) => ({ ex: x.ex, cote: x.cote, duree: x.duree, niveau: x.niveau, variante: x.variante, fait: 1 })), ...plus,
});
/** Une séance par jour ; `choix(n)` donne la demande du jour, `dit(n)` ce que la personne dit après. */
function vivre(jours: number, choix: (n: number) => Partial<Demande>, dit: (n: number) => Partial<SeanceFaite> = () => ({})) {
  const historique: SeanceFaite[] = [], seances: Seance[] = [];
  for (let n = 0; n < jours; n++) {
    const s = composer({ ...base, ...choix(n), jour: plusTard(n), historique });
    seances.push(s);
    historique.push(faite(s, plusTard(n), dit(n)));
  }
  return { historique, seances };
}
/** Un seul exercice, un jour sur deux, `n` fois. */
const seul = (ex: string, n: number, x: Partial<EtapeFaite> = {}, plus: Partial<SeanceFaite> = {}) => Array.from({ length: n }, (_, i): SeanceFaite => ({
  id: `${i}`, jour: plusTard(2 * i), debut: i, duree: 60, compte: true, accent: 'equilibre', niveau: 0, etapes: [{ ex, duree: 40, niveau: 1, fait: 1, ...x }], ...plus,
}));
const nom = (d: Demande, lignee: string) => { const g = degreDuJour(lire(d), lignee); return g && LIGNEES.get(lignee)![rangDe(g) - 1]!.id; };

describe('chaque niveau a sa plage', () => {
  it('le plafond d’un niveau dépasse son départ, et ne descend jamais d’un niveau au suivant', () => {
    for (const [lignee, exos] of LIGNEES) {
      exos.forEach((e, i) => expect(e.niveau, e.id).toBeGreaterThanOrEqual(exos[i - 1]?.niveau ?? 0));
      NIVEAUX.forEach(({ id }, i) => {
        const haut = plafond(lignee, id);
        if (haut) expect(haut, `${lignee} ${id}`).toBeGreaterThanOrEqual(rangDe(degreInitial(lignee, id)));
        if (i) expect(haut).toBeGreaterThanOrEqual(plafond(lignee, NIVEAUX[i - 1]!.id));
        expect(plafond(lignee, id, 1000)).toBeGreaterThanOrEqual(haut);
      });
    }
  });

  it('sans un mot de la personne, aucun exercice ne dépasse le plafond de son niveau, quels que soient ses choix d’avant', () => {
    for (let g = 0; g < 6; g++) {
      const r = hasard(g);
      const un = <T,>(l: readonly T[]) => l[Math.floor(r() * l.length)]!;
      const { historique, seances } = vivre(45, () => ({ niveau: g < 4 ? NIVEAUX[g]!.id : un(NIVEAUX).id, accent: r() < 0.7 ? 'equilibre' : un(ACCENTS).id, minutes: un([10, 15, 25]), menager: r() < 0.2 ? ['poignets', 'genoux'] : [] }));
      seances.forEach((s, n) => s.etapes.forEach((x) => {
        const e = EXERCICES[x.ex]!;
        expect(e.rang, `${x.ex} au niveau ${s.niveau}, jour ${n}`).toBeLessThanOrEqual(plafond(e.lignee, s.niveau!, n));
      }));
      expect(historique.length).toBe(45);
    }
  });

  it('les gestes extrêmes attendent qu’on les demande, même après des centaines de séances', () => {
    for (const niveau of [-1, 0, 1]) for (const lignee of LIGNEES.keys()) {
      const rang = plafond(lignee, niveau, 1000);
      if (rang) expect(LIGNEES.get(lignee)![rang - 1]!.niveau).toBeLessThanOrEqual(REGLAGES.progression.ouverture.jusqua);
    }
  });

  it('une séance à un autre niveau, puis le retour : seul change ce que cette séance a fait pratiquer', () => {
    for (let g = 0; g < 12; g++) {
      const r = hasard(40 + g);
      const un = <T,>(l: readonly T[]) => l[Math.floor(r() * l.length)]!;
      const niveau = un(NIVEAUX).id, autre = un(NIVEAUX.filter((x) => x.id !== niveau)).id;
      const jours = 5 + Math.floor(r() * 40);
      const { historique } = vivre(jours, () => ({ niveau }), () => ({ ressenti: r() < 0.2 ? un([-1, 1] as const) : 0 }));
      const ici = { ...base, niveau, jour: plusTard(jours + 1), historique };
      const detour = composer({ ...ici, niveau: autre, jour: plusTard(jours) });
      const [avant, apres] = [lire(ici), lire({ ...ici, historique: [...historique, faite(detour, plusTard(jours))] })];
      expect([...apres.demandes]).toEqual([...avant.demandes]); // elle n'a rien demandé de plus
      const vus = new Set(detour.etapes.map((x) => EXERCICES[x.ex]!.lignee));
      for (const lignee of LIGNEES.keys()) {
        const [a, b] = [degreDuJour(avant, lignee), degreDuJour(apres, lignee)];
        if (!vus.has(lignee)) expect(b, `${lignee}, de ${niveau} à ${autre}`).toBe(a);
        // Menés au bout, ses exercices ne font rien perdre, et ne mènent pas plus haut que ce niveau.
        else if (a) expect([b >= a, rangDe(b) <= limite(apres, lignee)], `${lignee}, de ${niveau} à ${autre} : ${a} puis ${b}`).toEqual([true, true]);
      }
    }
  });

  it('changer de niveau donne aussitôt ce qui lui convient, et ce qui était gagné revient avec l’ancien', () => {
    const { historique } = vivre(60, () => ({ niveau: 1 }));
    const d = { ...base, jour: plusTard(60), historique, niveau: 1 };
    const somme = (niveau: number) => { const b = lire({ ...d, niveau }); return [...b.lignees.keys()].reduce((t, l) => { const g = degreDuJour(b, l); return t + (g ? LIGNEES.get(l)![rangDe(g) - 1]!.niveau : 0); }, 0); };
    expect(somme(-1)).toBeLessThan(somme(0));
    expect(somme(0)).toBeLessThan(somme(1));
    expect(somme(1)).toBeLessThan(somme(2));
  });
});

describe('la personne a le dernier mot', () => {
  const d = (historique: SeanceFaite[], plus: Partial<Demande> = {}): Demande => ({ ...base, jour: plusTard(2 * historique.length), historique, ...plus });
  const auPlafond = seul('pompe', 50, { niveau: 3 }); // avant que la pratique n'ouvre la suite

  it('« Plus dur » fait passer le plafond, et la suite s’ouvre jusque-là', () => {
    expect(nom(d(auPlafond), 'pompe')).toBe('pompe');
    const s = composer({ ...d(auPlafond), accent: 'haut' });
    const i = s.etapes.findIndex((x) => x.ex === 'pompe');
    const plus = i < 0 ? 'pompe-serree' : varier(s, i, 1, d(auPlafond)).etapes[i]!.ex;
    expect(plus).toBe('pompe-serree');
    const demande = [...auPlafond.slice(0, -1), ...seul(plus, 1, { variante: 'choisi' }, { jour: auPlafond.at(-1)!.jour })];
    expect(nom(d(demande), 'pompe')).toBe('pompe-serree');
    // Puis « Plus facile » : la dernière parole compte.
    const retour = [...demande, ...seul('pompe', 1, { variante: 'choisi', niveau: 2 }, { jour: plusTard(121) })];
    expect(nom({ ...d(retour), jour: plusTard(123) }, 'pompe')).toBe('pompe');
  });

  it('« Trop facile », au plafond, ouvre la variante suivante, une seule', () => {
    const facile = (n: number) => auPlafond.map((s, i) => (i >= auPlafond.length - n ? { ...s, ressenti: -1 as const } : s));
    expect(nom(d(facile(1)), 'pompe')).toBe('pompe-serree');
    expect(nom(d(facile(3)), 'pompe')).toBe('pompe-serree'); // les suivantes disaient encore quelque chose de la pompe, pas de celle-ci
  });

  it('« Trop dur » fait redescendre d’un cran, pour de bon', () => {
    const avant = degreDuJour(lire(d(seul('pompe', 5, { niveau: 2 }))), 'pompe');
    const dur = seul('pompe', 5, { niveau: 2 }).map((s, i) => (i === 4 ? { ...s, ressenti: 1 as const } : s));
    expect(degreDuJour(lire(d(dur)), 'pompe')).toBeLessThan(avant);
    expect(degreDuJour(lire(d([...dur, ...seul('pompe', 1, { niveau: 1 }, { jour: plusTard(9) })])), 'pompe')).toBeLessThan(avant);
  });

  it('un favori vient, même au-dessus du plafond, quand ce qui le précède est acquis', () => {
    expect(nom(d(auPlafond, { favoris: ['pompe-archer'] }), 'pompe')).toBe('pompe-serree');
    expect(nom(d(seul('pompe-genoux', 1)), 'une-jambe')).toBe(0);
    expect(nom(d(seul('pompe-genoux', 1), { favoris: ['squat-patineur'] }), 'une-jambe')).toBe('squat-patineur');
  });
});

describe('au plafond et après une pause', () => {
  const lignee = 'grimpeur';
  const degre = (n: number, attente = 1, variante?: 'choisi') => degreDuJour(lire({
    ...base, niveau: 2, jour: plusTard(2 * (n - 1) + attente), historique: seul('grimpeur-rapide', n, { niveau: 3 }).map((s, i) => ({ ...s, niveau: 2, etapes: s.etapes.map((x) => ({ ...x, ...(variante && i === n - 1 ? { variante } : {}) })) })),
  }), lignee);
  const bout = degreDe(2, 3);

  it('la série s’allonge peu à peu, et retombe après un long arrêt', () => {
    expect(degre(1)).toBe(bout);
    const suite = [5, 10, 15, 20, 40, 80].map((n) => degre(n));
    expect(suite.every((x, i) => x > bout && (i === 0 || x >= suite[i - 1]!))).toBe(true);
    expect(auDela(suite.at(-1)!)).toBe(REGLAGES.progression.auDela.pas);
    expect(degre(5, 1, 'choisi')).toBeGreaterThan(degre(5)); // « plus dur » au bout de la lignée est retenu
    expect([rangDe(degre(80, 60)), palierDe(degre(80, 60))]).toEqual([1, 3]);
  });

  it('après une pause on redescend, puis une réussite par cran suffit pour remonter', () => {
    const h = seul('pompe', 8, { niveau: 1 }).map((s, i) => ({ ...s, etapes: s.etapes.map((x) => ({ ...x, niveau: i < 4 ? 1 : 2 })) }));
    const avant = degreDuJour(lire({ ...base, historique: h, jour: plusTard(16) }), 'pompe');
    const pause = degreDuJour(lire({ ...base, historique: h, jour: plusTard(45) }), 'pompe');
    expect(pause).toBeLessThan(avant);
    const reprise = [...h, ...seul('pompe-descente', 3, { niveau: 3 }).map((s, i) => ({ ...s, jour: plusTard(45 + i) }))];
    expect(degreDuJour(lire({ ...base, historique: reprise, jour: plusTard(48) }), 'pompe')).toBeGreaterThanOrEqual(avant);
  });

  it('biceps progresse en au-delà avec des poids seuls, et biceps-elastique est indépendant', () => {
    const avecPoids: Demande = { ...base, jour: plusTard(50), historique: seul('biceps', 25, { niveau: 3 }), materiel: ['poids'], niveau: 0 };
    expect(auDela(degreDuJour(lire(avecPoids), 'biceps'))).toBeGreaterThan(0);
    expect(rangDe(degreDuJour(lire({ ...base, materiel: ['poids'], niveau: 0 }), 'biceps'))).toBe(1);
    expect(rangDe(degreDuJour(lire({ ...base, materiel: ['elastique'], niveau: 0 }), 'biceps-elastique'))).toBe(1);
  });

  it('un exercice sauté n’entre pas dans les lignées pratiquées, et l’ordre de l’historique ne change rien', () => {
    const saute: SeanceFaite[] = [{ id: 's', jour: plusTard(0), debut: 0, duree: 60, compte: true, accent: 'equilibre', niveau: 0, etapes: [{ ex: 'pompe', duree: 40, niveau: 1, fait: 0 }, { ex: 'squat', duree: 40, niveau: 1, fait: 1 }] }];
    const b = lire({ ...base, jour: plusTard(1), historique: saute });
    expect(b.lignees.has('pompe')).toBe(false);
    expect(b.sauts.get('pompe')).toBe(1);
    const triees = [...seul('pompe', 6, { niveau: 2 }), ...seul('squat', 3, { niveau: 2 }, { jour: plusTard(20) })];
    const desordre = [...triees].reverse();
    expect(lire({ ...base, jour: plusTard(25), historique: desordre }).lignees).toEqual(lire({ ...base, jour: plusTard(25), historique: triees }).lignees);
  });

  it('pointes-pieds et squat-sumo franchissent le palier 3 vers la variante suivante', () => {
    const { historique } = vivre(120, () => ({ niveau: 0, accent: 'equilibre', minutes: 15 }));
    const b = lire({ ...base, jour: plusTard(121), historique, niveau: 0 });
    expect(rangDe(degreDuJour(b, 'mollets'))).toBeGreaterThanOrEqual(2);
    expect(rangDe(degreDuJour(b, 'squat-large'))).toBeGreaterThanOrEqual(2);
  });
});
