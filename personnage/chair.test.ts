// The body is solid and heavy: nothing goes through it, nothing lifts it but what carries it.
// Every movement is read at 60 images per second, over the whole cycle, the return to its start included.
import { readFileSync } from 'node:fs';
import { beforeAll, expect, test } from 'vitest';
import { detour, DROIT, tenir } from './chair';
import { brasDedans, traverse } from './controle';
import { lireCorps } from './corps';
import { compiler, poseA, poseVivante } from './mouvement';
import { MOUVEMENTS } from './mouvements';
import { Etat, hauteurs, NOMS, resoudre } from './solveur';

const lire = (f: string) => readFileSync(new URL(f, import.meta.url));
beforeAll(() => { const b = lire('./corps.bin'); lireCorps(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer); });
type Fiche = { id: string; phases: { s: number }[] };
const DUREES = new Map(['exercices', 'en-attente'].flatMap((f) => JSON.parse(lire(`../exercices/donnees/${f}.json`).toString()) as Fiche[]).map((e) => [e.id, e.phases.map((p) => p.s)]));
const ix = (n: string) => NOMS.indexOf(n), IPS = 60, mm = (x: number) => Math.round(x * 1000);
const BRAS = ['wrist.L', 'wrist.R', 'lowerarm01.L', 'lowerarm01.R'].map(ix);
type Image = { quand: string; hanches: number; h: Record<string, number>; bras: number[][] };

/** The highest of `n` values, and where. */
const plus = (n: number, f: (i: number) => number) => { const r = { x: -Infinity, i: 0 }; for (let i = 0; i < n; i++) { const x = f(i); if (x > r.x) { r.x = x; r.i = i; } } return r; };
/** Hands that hold an arm: how deep they may press (m). For all the others, 45 mm: skin that touches skin. In the hips or the trunk, where a hand would be lost to sight, 20 mm. */
const PRESSE: Record<string, number> = { 'planche-epaules': 0.052, 'fil-aiguille': 0.05 };

for (const [n, m] of Object.entries(MOUVEMENTS)) test(`${n}: a solid body, carried by what touches the floor`, () => {
  const c = compiler(m, 'D'), s = DUREES.get(n) ?? [], E = new Etat(), images: Image[] = [];
  let pire = { fond: 0, ou: '', quand: '' }, brut = 0, perdue: string | undefined; const bruts: number[][][] = [];
  c.phases.forEach((f, i) => {
    const k = Math.max(4, Math.round((s[i] ?? 3) * IPS));
    for (let j = 0; j < k; j++) {
      const p = poseVivante(c, i, j / k), quand = `${f.id} ${(j / k).toFixed(2)}`;
      resoudre(p, E); bruts.push(BRAS.map((q) => [...E.p[q]]));
      tenir(p, E); images.push({ quand, hanches: E.p[0][1], h: hauteurs(E), bras: BRAS.map((q) => [...E.p[q]]) });
      if (j % 4 === 0) {
        const e = brasDedans(E); if (e.fond > pire.fond) pire = { ...e, quand };
        for (const [ou, v] of Object.entries(traverse(E, 0.02))) if (/^(hips|belly|chest)\|hand/.test(ou)) perdue ??= `${ou} ${mm(v)} mm at ${quand}`;
      }
    }
  });
  const L = images.length, a = (i: number) => images[(i + L) % L];
  expect(pire.fond, `${pire.ou} at ${pire.quand}, m`).toBeLessThan(PRESSE[n] ?? 0.045);
  expect(perdue, 'a hand is lost in the trunk').toBeUndefined();
  // an arm that goes round the body does it without a jump
  const secousse = (l: number[][][], i: number) => Math.max(...BRAS.map((_, q) => { const [x, y, z] = [l[(i - 1 + L) % L][q], l[i][q], l[(i + 1) % L][q]]; return Math.hypot(...x.map((v, w) => v - 2 * y[w] + z[w])); }));
  const suite = images.map((x) => x.bras); for (let i = 0; i < L; i++) brut = Math.max(brut, secousse(bruts, i));
  const pic = plus(L, (i) => secousse(suite, i)); expect(mm(pic.x), `jerk of an arm at ${a(pic.i).quand}, mm`).toBeLessThanOrEqual(mm(Math.max(brut, 0.0195)) + 3);
  if (m.enlAir) return;
  const vol = plus(L, (i) => Math.min(...Object.values(a(i).h))); expect(vol.x, `in the air at ${a(vol.i).quand}, m`).toBeLessThan(0.006);
  // all that carried the body, off the floor together 0.15 s later
  const porte = (i: number) => Object.keys(a(i).h).filter((p) => a(i).h[p] < 0.006);
  const leve = plus(L, (i) => { const l = porte(i); return l.length > 1 ? Math.min(...l.map((p) => a(i + 9).h[p] - a(i).h[p])) : 0; });
  expect(leve.x, `${porte(leve.i)} lifted at ${a(leve.i).quand}, m`).toBeLessThan(0.006);
  // the hips never change speed at once
  const coup = plus(L, (i) => Math.abs(a(i + 3).hanches - 2 * a(i).hanches + a(i - 3).hanches) * 400); expect(coup.x, `hips jolted at ${a(coup.i).quand}, m/s2`).toBeLessThan(7);
});

test('the hips are where each pose puts them', () => {
  const E = new Etat();
  for (const [n, m] of Object.entries(MOUVEMENTS)) for (const f of compiler(m, 'D').phases) for (const { p } of f.cles) {
    if (p.anc.m !== 'bassin' || p.anc.v[3]) continue;
    tenir(p, E); const y = (E.p[ix('upperleg01.L')][1] + E.p[ix('upperleg01.R')][1]) / 2;
    expect(Math.abs(y - p.anc.v[1]), `${n} ${f.id}: ${mm(y)} instead of ${mm(p.anc.v[1])} mm`).toBeLessThan(0.03);
  }
});

test('an arm goes round a thigh, and a hand laid on the floor stays there', () => {
  const E = new Etat(), F = new Etat(), base = { pel: 0, jambes: { lev: 88, genou: 90 } };
  const c = compiler({ position: 'debout', depart: { ...base, bras: { lev: 0, plan: 0, coude: 4 } }, phases: { bas: { ...base, bras: { lev: 0, plan: 0, coude: 4 } } } } as never, 'D'), p = poseA(c, 0, 1);
  resoudre(p, E); const avant = brasDedans(E).fond; tenir(p, F);
  expect(avant).toBeGreaterThan(0.04); expect(brasDedans(F).fond).toBeLessThan(0.02);
  expect(Math.max(...detour(p, DROIT, 0, E).map(Math.abs))).toBeGreaterThan(0.02);
});
