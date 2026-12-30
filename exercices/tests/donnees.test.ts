import { describe, expect, it } from 'vitest';
import { CATEGORIES, EXERCICES, MATERIEL, ZONES } from '../index';
import { ACCESSOIRES } from '../commun';
import reglages from '../donnees/reglages.json';
import liste from '../donnees/exercices.json';
import attente from '../donnees/en-attente.json';
import type { Exercice } from '../types';

/** Les fiches publiées, et celles qui attendent leur animation : mêmes règles. */
const tous = [...Object.values(EXERCICES), ...(attente as unknown as Exercice[])];
const materiel = MATERIEL.map((m) => m.id);
/** Comment chaque accessoire se nomme. Avec des poids en main, « le poids sur la jambe avant » prêterait à confusion. */
const NOMME: Record<string, RegExp> = { poids: /\bpoids\b/i, elastique: /élastique/i, coussin: /coussin|rouleau/i };
/** `equilibre` dit qu'un exercice le fait travailler ; il ne se ménage pas. */
const zones = [...ZONES.map((z) => z.id), 'equilibre'];

describe('fiches', () => {
  it('ont des identifiants uniques et bien formés', () => {
    expect(new Set(tous.map((e) => e.id)).size).toBe(liste.length + attente.length);
    for (const e of tous) expect(e.id).toMatch(/^[a-z]+(-[a-z]+)*$/);
  });

  it.each(tous.map((e) => [e.id, e] as const))('%s respecte le contrat', (_, e) => {
    expect(e.nom.length).toBeLessThanOrEqual(24);
    for (const t of [e.paroles.position, e.paroles.action]) {
      expect(t.length).toBeLessThanOrEqual(110);
      expect(t).not.toMatch(/[()/;%°\d]/); // le texte est dit tel quel
    }
    // La voix s'adresse à tout le monde : pas de mot dont le masculin s'entend.
    for (const t of [e.paroles.position, e.paroles.action, ...e.paroles.conseils]) {
      expect(t).not.toMatch(/(^|[^\p{L}])(assis|accroupi|grand|couché|prêt)(?=$|[^\p{L}])/iu);
    }
    // Pas de répétition mot pour mot entre la consigne et les conseils.
    for (const c of e.paroles.conseils) expect(e.paroles.action.toLowerCase()).not.toContain(c.toLowerCase().replace('.', ''));
    expect(e.paroles.conseils.length).toBeGreaterThanOrEqual(2);
    expect(e.paroles.conseils.length).toBeLessThanOrEqual(4);
    for (const c of e.paroles.conseils) expect(c.length).toBeLessThanOrEqual(60);
    expect(Object.keys(reglages.positions)).toContain(e.position);
    // Une phrase par accessoire, et l'accessoire n'est nommé que là : la position vaut avec ou sans lui.
    expect(Object.keys(e.accessoires ?? {}).sort()).toEqual([...e.materiel, ...e.option].sort());
    for (const [m, t] of Object.entries(e.accessoires ?? {})) {
      expect(materiel).toContain(m);
      expect(t).toMatch(/^\p{Lu}[^()/;%°\d]{10,75}\.$/u);
      expect(t).toMatch(NOMME[m]!);
    }
    for (const t of [e.paroles.position, e.paroles.action]) for (const mot of Object.values(NOMME)) expect(t).not.toMatch(mot);
    for (const t of e.paroles.conseils) for (const m of e.option) expect(t).not.toMatch(NOMME[m]!);
    expect(new Set(e.phases.map((p) => p.id)).size).toBe(e.phases.length);
    for (const p of e.phases) expect(p.s).toBeGreaterThan(0);
    expect(e.bilateral).toBe(e.cotes === 'separes');
    if (e.mode === 'tenue') expect(e.phases).toHaveLength(1);
    if (e.cotes === 'alterne') {
      const d = e.phases.filter((p) => p.id.endsWith('-d'));
      const g = e.phases.filter((p) => p.id.endsWith('-g'));
      expect(d.length + g.length).toBe(e.phases.length);
      expect(d.map((p) => p.s)).toEqual(g.map((p) => p.s));
    }
    expect(Object.keys(e.detail)).toEqual(['but', 'eviter', 'plusFacile', 'plusDur']);
    for (const t of Object.values(e.detail)) expect(t).toMatch(/^\p{Ll}.*\.$/u); // l'app écrit une étiquette devant
    for (const z of e.sollicite) expect(zones).toContain(z);
    // Ces conseils valent pour tout le monde : ils ne supposent ni poids ni élastique, que la séance propose d'elle-même.
    if (!e.materiel.length) expect(`${e.detail.plusFacile} ${e.detail.plusDur}`).not.toMatch(/(un|deux|les) poids|élastique/);
    expect(e.doses[0]).toBeLessThanOrEqual(e.doses[1]);
    expect(e.doses[1]).toBeLessThanOrEqual(e.doses[2]);
  });

  it('sont chacune dans un seul groupe de la liste', () => {
    const ranges = CATEGORIES.flatMap((c) => c.groupes.flatMap((g) => g.ex));
    expect([...ranges].sort()).toEqual(Object.keys(EXERCICES).sort());
    const groupes = CATEGORIES.flatMap((c) => [c.id, ...c.groupes.map((g) => g.id)]);
    expect(new Set(groupes).size).toBe(groupes.length);
    for (const g of CATEGORIES.flatMap((c) => c.groupes)) expect(g.ex.length, g.id).toBeGreaterThan(0);
  });

  it('un saut est signalé, et un cycle dure un nombre entier de secondes', () => {
    for (const e of tous) {
      if (e.phases.some((p) => /^saut/.test(p.id))) expect(e.sollicite, e.id).toContain('impact');
      if (e.groupe === 'sauts') expect(e.sollicite, e.id).toContain('impact');
      if (e.groupe === 'sans-saut') expect(e.sollicite, e.id).not.toContain('impact');
      expect(e.phases.reduce((t, p) => t + p.s, 0) % 1, e.id).toBe(0);
    }
  });

  it('forment des lignées sans trou', () => {
    const l = new Map<string, number[]>();
    for (const e of tous) l.set(e.lignee, [...(l.get(e.lignee) ?? []), e.rang]);
    for (const [nom, rangs] of l) {
      expect(rangs.sort((a, b) => a - b), nom).toEqual(rangs.map((_, i) => i + 1));
    }
  });

  it('… que l’on parcourt avec un seul accessoire : qui n’a pas l’autre n’irait jamais au bout', () => {
    const l = new Map<string, Set<string>>();
    for (const e of tous) for (const m of e.materiel) if (ACCESSOIRES.includes(m)) l.set(e.lignee, (l.get(e.lignee) ?? new Set()).add(m));
    expect([...l].filter(([, m]) => m.size > 1).map(([nom]) => nom)).toEqual([]);
  });
});
