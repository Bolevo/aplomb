// Some numbers measured on the models are written by hand elsewhere. When a model changes, this says which ones to look at again.
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { volumes } from './chair';
import { lireCorps } from './corps';
import { Etat, NOMS, REPOS } from './solveur';
import S from './squelette.json';

const lire = (f: string) => { const b = readFileSync(new URL(f, import.meta.url)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer; };
const c = lireCorps(lire('./corps.bin')), point = (i: number) => [0, 1, 2].map((j) => c.positions[i * 3 + j]), points = Array.from({ length: S.sommets }, (_, i) => point(i));
const mm = (x: number) => Math.round(x * 1000), autour = (l: number[], attendu: number[], marge: number) => l.every((x, i) => Math.abs(x - attendu[i]) <= marge);

test('the thickness of the body: chair.ts (what is solid) and ombres.ts (its shade)', () => {
  const E = new Etat(); REPOS.forEach((p, i) => { E.p[i] = [p[0], p[1], p[2]]; E.q[i] = [0, 0, 0, 1]; });
  // how far the skin is outside each piece, half-way along it (mm); hands, feet and head are thinner there on purpose
  const LOIN: Record<string, number> = { hips: -3, belly: 4, chest: 5, thigh: 7, shin: 3, foot: 11, arm: 0, forearm: 1, hand: 18, head: 11 }, faux: string[] = [];
  for (const v of volumes(E)) {
    const d = v.b.map((x, i) => x - v.a[i]), l2 = d.reduce((s, x) => s + x * x, 0), dehors: number[] = [];
    for (const p of points) {
      const r = p.map((x, j) => x - v.a[j]), t = r.reduce((s, x, j) => s + x * d[j], 0) / l2; if (t < 0.2 || t > 0.8) continue;
      const loin = Math.hypot(...r.map((x, j) => x - d[j] * t)); if (loin < 0.16) dehors.push(loin - v.ra - (v.rb - v.ra) * t);
    }
    const milieu = mm(dehors.sort((x, y) => x - y)[dehors.length >> 1]), nom = v.nom.replace(/\..*/, '');
    if (Math.abs(milieu - LOIN[nom]) > 4) faux.push(`${v.nom}: skin ${milieu} mm outside, ${LOIN[nom]} when chair.ts was measured`);
  }
  expect(faux).toEqual([]);
});

test('the head: the painted face (matiere.ts) and the room the hair takes (solveur.ts, CHEVEUX)', () => {
  const tete = REPOS[NOMS.indexOf('head')], oeil = S.oeil.map((x, j) => tete[j] + (x - tete[j]) / S.echelle); // in the measures of the head, whatever its size next to the body
  expect(autour(oeil, [0.0409, 1.5386, 0.0951], 0.001), `the eye is at ${oeil}: brows, lids, cheeks and mouth are painted from there`).toBe(true);
  const nez = points.filter((p, i) => c.zones[i * 4] < 230 && Math.abs(p[0]) < 0.006 && p[1] > 1.47 && p[1] < 1.54).reduce((a, b) => (b[2] > a[2] ? b : a));
  expect(autour(nez.slice(1).map(mm), [1496, 159], 2), `the tip of the nose is at ${nez.map(mm)} mm`).toBe(true);
  const cheveux = points.filter((_, i) => c.zones[i * 4] >= 230).map((p) => p.map((x, j) => x - tete[j]));
  const bords = [0, 1, 2].flatMap((j) => [Math.min(...cheveux.map((p) => p[j])), Math.max(...cheveux.map((p) => p[j]))]).map(mm);
  expect(autour(bords, [-125, 125, -57, 249, -178, 101], 6), `the hair goes from the joint of the head to ${bords} mm`).toBe(true);
});

test('Choirzy: where his ears, tail and paws move from (choirzy.ts)', () => {
  const k = [...new Float32Array(lire('./choirzy.bin'), 8, 15)].map(mm);
  expect(k, 'box, neck, eye, cushion, in mm').toEqual([-269, 0, -269, 269, 366, 269, 100, 216, 109, 32, 91, 13, 13, 80, 250]);
});
