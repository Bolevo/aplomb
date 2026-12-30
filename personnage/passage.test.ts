import { readFileSync } from 'node:fs';
import { beforeAll, expect, test } from 'vitest';
import exercices from '../exercices/donnees/exercices.json';
import { lireCorps } from './corps';
import { compiler, poseA, type Position } from './mouvement';
import { MOUVEMENTS } from './mouvements';
import { chemin, RETOURNER, surChemin, VOIES } from './passage';
import { type Cote, normaliser } from './pose';
import { resoudrePassage, tenir } from './chair';
import { brasDedans, traverse } from './controle';
import { articulations, Etat, hauteurs, NOMS, resoudre } from './solveur';

beforeAll(() => {
  const b = readFileSync(new URL('./corps.bin', import.meta.url));
  lireCorps(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer);
});
const parPosition = new Map<Position, string[]>();
for (const [n, m] of Object.entries(MOUVEMENTS)) parPosition.set(m.position, [...(parPosition.get(m.position) ?? []), n]);
const JOINTS = ['root', 'head', 'wrist.L', 'wrist.R', 'foot.L', 'foot.R', 'lowerleg01.L', 'lowerleg01.R', 'lowerarm01.L', 'lowerarm01.R'].map((n) => NOMS.indexOf(n));
const bout = (n: string, cote: Cote, fin: boolean) => {
  const m = MOUVEMENTS[n], c = compiler(m, cote);
  return { p: fin ? poseA(c, c.phases.length - 1, 1) : poseA(c, 0, 0), tour: c.tour, oeil: c.oeil, position: m.position };
};

let i = 0;
for (const [a, l] of parPosition) test(`from « ${a} » to every position: nothing jumps, nothing goes through the floor`, () => {
  const E = new Etat();
  for (const [, z] of parPosition) {
    const from = l[(i * 7) % l.length], to = z[(i * 5 + 1) % z.length], c = chemin(bout(from, i % 2 ? 'G' : 'D', true), bout(to, i % 3 ? 'D' : 'G', false)), n = Math.ceil(c.s * 30);
    i++;
    let last: number[][] = [], fast = 0, deep = 0;
    for (let k = 0; k <= n; k++) {
      const q = surChemin(c, k / n); resoudrePassage(q.p, q.sol, E);
      const now = JOINTS.map((j) => [...E.p[j]]);
      if (k) now.forEach((p, j) => { fast = Math.max(fast, Math.hypot(...p.map((x, q) => x - last[j][q])) * 30); });
      for (const [part, y] of Object.entries(hauteurs(E))) if (!/bras|main/.test(part)) deep = Math.max(deep, -y);
      last = now;
    }
    expect(fast, `${from} > ${to}: fastest joint, m/s`).toBeLessThan(4.5);
    expect(deep, `${from} > ${to}: through the floor, m`).toBeLessThan(0.022);
  }
});

const noms = Object.keys(MOUVEMENTS);
const mm = (x: number) => Math.round(x * 1000), FIXES = ['root', 'head', 'wrist.L', 'wrist.R', 'lowerarm01.L', 'lowerarm01.R', 'foot.L', 'foot.R'].map((n) => NOMS.indexOf(n));
test('a hand that turns over rolls, it does not flip in one image', () => {
  const ch = chemin(bout('fil-aiguille', 'G', true), bout('chat-vache', 'D', false)), N = Math.round(ch.s * 30), E = new Etat(); let avant: number[] | null = null;
  for (let k = 0; k <= N; k++) {
    const q = surChemin(ch, k / N); resoudrePassage(q.p, q.sol, E); const main = [...E.q[NOMS.indexOf('wrist.L')]];
    if (avant) expect(2 * Math.acos(Math.min(1, Math.abs(main.reduce((r, x, i) => r + x * avant![i], 0)))) * 180 / Math.PI, `at ${(k / 30).toFixed(2)} s, degrees in one image`).toBeLessThan(15);
    avant = main;
  }
});
/** Those that follow one another: with a mat, half of them, in six lots; without one, each of those that only come then. */
const debout = new Set(exercices.filter((e) => e.position === 'debout').map((e) => e.id)), sansTapis = new Set(exercices.filter((e) => 'sansTapis' in e && e.sansTapis).map((e) => e.id));
const suivant = (l: string[], i: number): [string, string | null] => [l[i], i % 3 ? l[(i * 37 + 11) % l.length] : null];
const avec = noms.filter((n) => !sansTapis.has(n)), sans = noms.filter((n) => debout.has(n));
const PAIRES = [...Array.from({ length: 6 }, (_, lot) => avec.flatMap((_, i) => (i % 12 === lot ? [suivant(avec, i)] : []))), sans.flatMap((n, i) => (sansTapis.has(n) ? [suivant(sans, i)] : []))];
/** The way a body goes, between two exercises. */
test.each(PAIRES.map((l, i) => [i, l] as const))('between two exercises, the body stays whole and on the floor (%i)', (_, l) => {
  const E = new Etat(), F = new Etat();
  for (const [de, vers] of l) {
    const a = bout(de, 'D', true), b = vers ? bout(vers, 'D', false) : bout(de, 'G', false), titre = `${de} > ${vers ?? 'other side'}`;
    const ch = chemin(a, b), N = Math.round(ch.s * 30); let sous = 0, leve: Record<string, number> | null = null, y0 = 0;
    for (let k = 0; k <= N; k++) {
      const q = surChemin(ch, k / N); resoudrePassage(q.p, q.sol, E); const h = hauteurs(E), quand = `${titre} at ${(k / 30).toFixed(2)} / ${ch.s.toFixed(1)} s`;
      if (k === 0 || k === N) { tenir((k ? b : a).p, F); for (const j of FIXES) expect(Math.abs(E.p[j][1] - F.p[j][1]), `${quand}: ${NOMS[j]} not where the exercise has it, m`).toBeLessThan(0.012); }
      for (const c of ['G', 'D'] as Cote[]) { const { tour, paume, tord } = articulations(E, c); if (Math.abs(tour) > 100 || paume < -106 || paume > 90 || tord > 42) expect.fail(`${quand}: broken joint, forearm turned by ${tour.toFixed(0)}, wrist bent by ${paume.toFixed(0)}, ankle twisted by ${tord.toFixed(0)} degrees`); }
      const e = brasDedans(E); if (e.fond > 0.055) sous += 1 / 30;
      const vol = Math.min(...Object.values(h));
      if (sous >= 0.45 || vol >= 0.05) expect.fail(`${quand}: ${vol >= 0.05 ? `in the air, ${mm(vol)} mm` : `${e.ou} for too long`}`);
      if (k % 5 === 0) { const l = leve, up = l ? Object.keys(l).filter((p) => l[p] < 0.006) : []; if (l && up.length) expect(Math.min(E.p[0][1] - y0, ...up.map((p) => h[p] - l[p])), `${quand}: lifted at once, m`).toBeLessThan(0.03); leve = h; y0 = E.p[0][1]; }
    }
  }
});

test('on the way, a free arm goes round the head and not through the face', () => {
  const E = new Etat();
  for (const [a, z] of [['figure-quatre', 'demi-lune'], ['demi-lune', 'jambe-cote']]) {
    const c = chemin(bout(a, 'D', true), bout(z, 'D', false));
    // (at both ends, the arm is where the exercise has it: under the head, or beside it)
    for (let t = 0.4; t < c.s - 1.1; t += 1 / 20) {
      const { p, sol } = surChemin(c, t / c.s);
      for (const [ou, fond] of Object.entries(traverse(resoudrePassage(p, sol, E), 0))) if (/arm/.test(ou) && /head/.test(ou)) expect(fond, `${a} > ${z} at ${t.toFixed(2)} s: ${ou}`).toBeLessThan(0.06);
    }
  }
});

// what is written in the floor is brought back above it, wherever that is: an elbow 14 cm down sent the hand up through the face
test('no pose met on the way is written with a limb in the floor', () => {
  for (const [nom, cles] of [...VOIES.map(([a, b, , l]) => [`${a} > ${b}`, l] as const), ['side to side', RETOURNER] as const])
    for (const [u, p] of cles) for (const [part, y] of Object.entries(hauteurs(resoudre(normaliser(p))))) expect(-y, `${nom} at ${u}: ${part}, m`).toBeLessThan(0.04);
});
test.each([...parPosition.get('cote')!])('%s: lying down on the side and getting up, no arm goes through the head', (n) => {
  const E = new Etat(), tete = () => Math.max(0, ...Object.entries(traverse(E, 0)).filter(([ou]) => /arm|hand/.test(ou) && /head/.test(ou)).map(([, fond]) => fond));
  for (const [a, z] of [[n, 'chat-vache'], ['chat-vache', n], [n, 'pont'], ['pont', n]]) for (const cote of ['G', 'D'] as Cote[]) {
    const c = chemin(bout(a, cote, true), bout(z, cote, false)), N = Math.ceil(c.s * 15), l = Array.from({ length: N + 1 }, (_, k) => { const q = surChemin(c, k / N); resoudrePassage(q.p, q.sol, E); return tete(); });
    // at both ends, the arm is where the exercise has it: the head may lie on it
    expect(Math.max(...l) - Math.max(l[0], l[N]), `${a} > ${z}, ${cote}, m`).toBeLessThan(0.03);
  }
});

test('figure-quatre: the arm leaves by the hole between the legs, and the legs uncross before they cross the other way', () => {
  for (const [a, b, cote] of [['figure-quatre', 'figure-quatre', 'G'], ['pont', 'figure-quatre', 'D'], ['figure-quatre', 'chat-vache', 'D']] as [string, string, Cote][]) {
    const c = chemin(bout(a, 'D', true), bout(b, cote, false)), E = new Etat(), n = Math.round(c.s * 30);
    for (let k = 0; k <= n; k++) {
      const q = surChemin(c, k / n), quand = `${a} > ${b} at ${(k / 30).toFixed(2)} s`; resoudrePassage(q.p, q.sol, E);
      expect(brasDedans(E).fond, quand).toBeLessThan(0.055);
      for (const [ou, v] of Object.entries(traverse(E, 0.045))) if (/^(thigh|shin|foot)\.\w\|(thigh|shin|foot)/.test(ou)) expect(v, `${ou}, ${quand}`).toBeLessThan(0.062);
    }
  }
});

test.each(exercices.filter((e) => e.bilateral).map((e) => e.id))('%s, from one side to the other: she stays on the floor and her arms outside her body', (id) => {
  const c = chemin(bout(id, 'D', true), bout(id, 'G', false)), E = new Etat(), n = Math.round(c.s * 15);
  for (let k = 0; k <= n; k++) {
    const q = surChemin(c, k / n), quand = `at ${(k / 15).toFixed(2)} s`; resoudrePassage(q.p, q.sol, E);
    const h = hauteurs(E), bras = brasDedans(E);
    expect(Math.min(...Object.values(h)), `in the air ${quand}, m`).toBeLessThan(0.025);
    for (const [part, y] of Object.entries(h)) if (!/bras|main/.test(part)) expect(-y, `${part} through the floor ${quand}, m`).toBeLessThan(0.022);
    expect(bras.fond, `${bras.ou} ${quand}, m`).toBeLessThan(0.06);
  }
});
