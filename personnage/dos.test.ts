import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { lireCorps } from './corps';
import { add, rot, sub, type V3 } from './maths';
import { compiler, poseVivante } from './mouvement';
import { MOUVEMENTS } from './mouvements';
import { Etat, REPOS, resoudre } from './solveur';

const b = readFileSync(new URL('./corps.bin', import.meta.url)), C = lireCorps(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer);
/** The skin along the spine, by the height it has when she stands (m). */
const ZONES = { sacrum: [0.86, 0.92], lombaires: [0.98, 1.02], milieu: [1.09, 1.13], omoplates: [1.15, 1.19], haut: [1.25, 1.29] } as const;
type Zone = keyof typeof ZONES;
const point = (i: number): V3 => [C.positions[3 * i], C.positions[3 * i + 1], C.positions[3 * i + 2]];
const PEAU = Object.entries(ZONES).map(([z, [bas, haut]]) => [z, Array.from({ length: C.positions.length / 3 }, (_, i) => i).filter((i) => { const [x, y, p] = point(i); return Math.abs(x) < 0.06 && p < 0 && y >= bas && y < haut; })] as const);
const E = new Etat();
/** How high each part of the back is above the floor (mm), `k` of the way through a phase. */
function dos(id: string, phase: string, k: number): Record<Zone, number> {
  const c = compiler(MOUVEMENTS[id], 'D'); resoudre(poseVivante(c, c.phases.findIndex((f) => f.id === phase), k), E);
  return Object.fromEntries(PEAU.map(([z, l]) => [z, Math.round(1000 * Math.min(...l.map((i) => {
    let y = 0, w = 0;
    for (let j = 0; j < 4; j++) { const p = C.poids[4 * i + j], o = C.os[4 * i + j]; if (p) { y += p * add(rot(E.q[o], sub(point(i), REPOS[o])), E.p[o])[1]; w += p; } }
    return y / w;
  })))])) as Record<Zone, number>;
}
const PAS = Array.from({ length: 21 }, (_, i) => i / 20), phases = (id: string) => Object.keys(MOUVEMENTS[id].phases);
const partout = (id: string) => phases(id).flatMap((f) => PAS.map((k) => ({ ou: `${f} ${k}`, d: dos(id, f, k) })));

describe('on the back', () => {
  // « tête et épaules décollées » : the upper back curls, the rest of the back stays on the mat
  for (const id of ['cent', 'cent-genoux', 'jambe-simple', 'double-jambe', 'ciseaux', 'criss-cross', 'bateau-creux'])
    it(`${id}: shoulders off the floor, loins down`, () => {
      for (const { ou, d } of partout(id)) { expect(d.lombaires, `loins, ${ou}`).toBeLessThan(20); expect(d.milieu, `middle of the back, ${ou}`).toBeLessThan(45); expect(d.haut, `upper back, ${ou}`).toBeGreaterThan(30); }
    });
  it('demi-enroulement: the shoulders rise, the loins stay down', () => {
    for (const { ou, d } of partout('demi-enroulement')) { expect(d.lombaires, ou).toBeLessThan(25); expect(d.milieu, ou).toBeLessThan(45); }
    expect(dos('demi-enroulement', 'tenir', 0.5).haut).toBeGreaterThan(60);
  });
  for (const id of ['insecte', 'insecte-talons', 'insecte-double', 'abaisse-jambes', 'ischios-dos', 'figure-quatre', 'genoux-poitrine', 'respiration-allongee'])
    it(`${id}: the back lies on the mat`, () => { for (const { ou, d } of partout(id)) { expect(d.lombaires, ou).toBeLessThan(25); expect(d.milieu, ou).toBeLessThan(45); expect(d.haut, ou).toBeLessThan(20); } });
  it('bascule-bassin: the loins go down to the mat, the pelvis stays there', () => {
    const creux = dos('bascule-bassin', 'relacher', 1), plaque = dos('bascule-bassin', 'basculer', 1);
    expect(creux.lombaires - plaque.lombaires).toBeGreaterThan(10); expect(plaque.lombaires).toBeLessThan(20); expect(Math.max(creux.sacrum, plaque.sacrum)).toBeLessThan(10);
  });
  // one vertebra after the other, both ways
  const ORDRE: Zone[] = ['haut', 'omoplates', 'milieu', 'lombaires'];
  it('enroulement-complet: the back leaves the mat from the top, and comes back from the loins', () => {
    const quand = (f: string, z: Zone, test: (y: number) => boolean) => Array.from({ length: 101 }, (_, i) => i / 100).find((k) => test(dos('enroulement-complet', f, k)[z]))!;
    const monte = ORDRE.map((z) => quand('enrouler', z, (y) => y > 55)), descend = ORDRE.map((z) => quand('derouler', z, (y) => y < 55));
    for (let i = 1; i < ORDRE.length; i++) { expect(monte[i], `${ORDRE[i]} up`).toBeGreaterThan(monte[i - 1]); expect(descend[i], `${ORDRE[i]} down`).toBeLessThan(descend[i - 1]); }
  });
  it('dos-coussin: the upper back stays on the cushion', () => {
    const a = MOUVEMENTS['dos-coussin'].accessoires![0]; if (a.quoi !== 'coussin') throw new Error('no cushion');
    for (const { ou, d } of partout('dos-coussin')) { const h = Math.min(d.milieu, d.omoplates) - 2000 * a.rayon; expect(h, ou).toBeLessThan(15); expect(h, ou).toBeGreaterThan(-25); expect(d.sacrum, ou).toBeLessThan(10); }
  });
});
