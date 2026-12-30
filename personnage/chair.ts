// The body takes up room: an arm that would go through a thigh, the hips or the chest goes round them.
// Pure functions of the pose, like the solver: the same moment always gives the same body.
import { add, clamp, dot, len, mad, mix, mul, perp, qinv, rot, smooth, sub, unit, type V3 } from './maths';
import { affleurer, doigts } from './peau';
import type { Canal, Cote, Membres, PoseN } from './pose';
import { auDessus, type Etat, Etat as Nouveau, MOU, NOMS, prise, replier, resoudre } from './solveur';

const ix = (n: string) => NOMS.indexOf(n);
/** A round piece of the body, from one point to another, thicker at one end. */
export interface Volume { nom: string; a: V3; b: V3; ra: number; rb: number; cote?: Cote }
interface Modele { nom: string; de: number; vers: number; da: V3; db: V3; ra: number; rb: number; cote?: Cote }
const piece = (nom: string, de: string, vers: string, ra: number, rb: number, cote?: Cote, da: V3 = [0, 0, 0], db: V3 = [0, 0, 0]): Modele => ({ nom, de: ix(de), vers: ix(vers), da, db, ra, rb, cote });
const deux = (f: (s: string, c: Cote) => Modele[]) => [...f('.L', 'G'), ...f('.R', 'D')];
// thickness measured on the model, half-way along each piece (corps.test.ts); hands, feet and head are thinner here than their skin
const TRONC = [
  piece('hips', 'upperleg01.L', 'upperleg01.R', 0.088, 0.088, undefined, [-0.02, 0.01, 0.005], [0.02, 0.01, 0.005]),
  piece('belly', 'spine04', 'spine02', 0.088, 0.085, undefined, [0.045, 0, 0.045], [0.02, 0, 0.04]), piece('belly', 'spine04', 'spine02', 0.088, 0.085, undefined, [-0.045, 0, 0.045], [-0.02, 0, 0.04]),
  piece('chest', 'spine02', 'spine01', 0.085, 0.085, undefined, [0.02, 0, 0.04], [0.04, 0, 0.035]), piece('chest', 'spine02', 'spine01', 0.085, 0.085, undefined, [-0.02, 0, 0.04], [-0.04, 0, 0.035]),
];
const JAMBES = deux((s, c) => [piece('thigh' + s, 'upperleg01' + s, 'lowerleg01' + s, 0.082, 0.054, c), piece('shin' + s, 'lowerleg01' + s, 'foot' + s, 0.054, 0.032, c), piece('foot' + s, 'foot' + s, 'toes' + s, 0.034, 0.022, c)]);
const BRAS = deux((s, c) => [piece('arm' + s, 'upperarm02' + s, 'lowerarm01' + s, 0.041, 0.035, c), piece('forearm' + s, 'lowerarm01' + s, 'wrist' + s, 0.034, 0.024, c), piece('hand' + s, 'wrist' + s, 'finger3-2' + s, 0.02, 0.014, c)]);
const TETE = [piece('head', 'head', 'head', 0.085, 0.085, undefined, [0, 0.05, 0.03], [0, 0.11, 0.0])];
const poserVolume = (E: Etat, m: Modele): Volume => ({ nom: m.nom, a: add(E.p[m.de], rot(E.q[m.de], m.da)), b: add(E.p[m.vers], rot(E.q[m.vers], m.db)), ra: m.ra, rb: m.rb, cote: m.cote });
/** Every piece of the body, for the checks. */
export const volumes = (E: Etat): Volume[] => [...TRONC, ...JAMBES, ...BRAS, ...TETE].map((m) => poserVolume(E, m));

/** The nearest points of two pieces: where on each (0..1), from `x` to `y`, and how deep they are in each other. */
export function rencontre(x: Volume, y: Volume): { s: number; t: number; d: V3; fond: number } {
  const u = sub(x.b, x.a), v = sub(y.b, y.a), w = sub(x.a, y.a), A = dot(u, u), B = dot(u, v), C = dot(v, v), D = dot(u, w), F = dot(v, w), den = A * C - B * B, cl = (k: number) => clamp(k, 0, 1);
  let s = den > 1e-9 ? cl((B * F - C * D) / den) : 0.5; const t = C > 1e-9 ? cl((B * s + F) / C) : 0; s = A > 1e-9 ? cl((B * t - D) / A) : 0;
  const d = sub(mad(y.a, v, t), mad(x.a, u, s));
  return { s, t, d, fond: mix(x.ra, x.rb, s) + mix(y.ra, y.rb, t) - len(d) };
}

const COUDES = ['.L', '.R'].flatMap((s) => [ix('lowerarm01' + s), ix('wrist' + s)]);
/** Skin that gives a little (m). */
const SOUPLE = 0.006;
/** How free a hand is to be pushed away: not at all when it is laid on something. */
function libre(m: Membres): number {
  const f = (k: string) => (k === 'ang' || /:(buste|tete)$/.test(k) ? 1 : 0), a = f(m.bras.m);
  return m.vers?.bras ? mix(a, f(m.vers.bras.m), m.vers.k) : a;
}
/** Same for both arms. On the way between two exercises (`route` from 0 to 1), a hand is free as soon as it has left the floor. */
const libres = (P: PoseN, E: Etat, route: number): number[] => (['G', 'D'] as Cote[]).map((c, n) => mix(libre(P[c]), smooth(0.05, 0.14, E.p[COUDES[2 * n + 1]][1]), route));
/** For each hand: 0 when it is laid on the floor, where it stays, 1 when it can move to rest on the skin. */
const enlair = (P: PoseN): number[] => (['G', 'D'] as Cote[]).map((c) => { const m = P[c], f = (b: Canal) => (b.m.endsWith(':sol') ? 1 - b.v[3] : 1), a = f(m.bras); return m.vers?.bras ? mix(a, f(m.vers.bras), m.vers.k) : a; });
/** How to leave a piece of the body from a point inside it. Not straight away from its middle: an arm that crosses a thigh would then
 *  change side all at once. It leaves along a line that starts near the inner side of the piece, so nearly always outwards. */
function sortir(x: V3, y: Volume, r: number, out: V3, biais: number): V3 | null {
  const u = sub(y.b, y.a), n = dot(u, u), s = n > 1e-9 ? clamp(dot(sub(x, y.a), u) / n, 0, 1) : 0, c = mad(y.a, u, s), R = mix(y.ra, y.rb, s) + r - SOUPLE;
  const d = sub(x, c), D = dot(d, d); if (D >= R * R) return null;
  const e = mad(d, out, biais * R), E = dot(e, e); if (E < 1e-10) return mul(out, (1 + biais) * R);
  // from c - biais R out, through x, to the surface: |d + k e| = R
  const b = dot(d, e); return mul(e, (-b + Math.sqrt(Math.max(0, b * b + E * (R * R - D)))) / E);
}
// where the arm is looked at: piece, how far along, thickness
const POINTS: [0 | 1 | 2, number, number][] = [[0, 0.45, 0.04], [0, 0.75, 0.037], [1, 0, 0.036], [1, 0.3, 0.033], [1, 0.6, 0.029], [1, 0.9, 0.025], [2, 0.4, 0.019], [2, 0.8, 0.016]];
/** How much of a weight there is in the left and in the right hand, 0 to 1. */
export type Charge = readonly [number, number];
export const VIDE: Charge = [0, 0];
/** A weight in the hand: its two ends on each side of the palm, and its thickness. */
const POIDS = [-0.08, 0.08], EPAIS = 0.032;
/** Moves the arms out of the legs and the trunk, with the weights they hold (`charge`). A hand that is laid somewhere stays there: only its elbow moves.
 *  `trou`: the arms that go through the hole between the legs; they leave a leg by the side they are on, not outwards.
 *  `tete`: how much of the head they go round, 0 to 1: not at all in an exercise, where a hand may hold it, all of it on the way to the next. */
export function contourner(E: Etat, f2: number[], trou: Cote[] = [], charge: Charge = VIDE, tete = 0): void {
  const corps = [...TRONC, ...JAMBES, ...(tete > 0 ? TETE.map((m) => ({ ...m, ra: m.ra * tete, rb: m.rb * tete })) : [])].map((m) => poserVolume(E, m)), haut = ix('spine01');
  for (const c of ['G', 'D'] as Cote[]) {
    const s = c === 'G' ? '.L' : '.R', r = ix('upperarm02' + s), j = ix('lowerarm01' + s), e = ix('wrist' + s), h = ix('finger3-2' + s), f = f2[c === 'G' ? 0 : 1];
    const dehors = (i: number) => rot(E.q[i], [c === 'G' ? 1 : -1, 0, 0]), bas = dehors(0), chest = dehors(haut);
    for (let pass = 0; pass < 8; pass++) {
      const a = E.p[r], hand = sub(E.p[h], E.p[e]); let coude = E.p[j], main = E.p[e], touche = false;
      for (const [i, t, ep] of POINTS) for (const y of corps) {
        const tronc = y.nom === 'chest' || y.nom === 'belly'; if (i === 0 && y.nom === 'chest') continue; // the arm starts there
        if (i === 2 && f < 0.001) continue;
        const x = i === 0 ? mad(a, sub(coude, a), t) : i === 1 ? mad(coude, sub(main, coude), t) : mad(main, hand, t), d = sortir(x, y, ep, tronc ? chest : bas, tronc || y.nom === 'hips' ? 0.5 : trou.includes(c) ? 0 : 0.85);
        if (!d) continue;
        touche = true;
        if (i === 0) coude = mad(coude, d, t / (t * t + 0.15));
        else if (i === 1) { const q = (1 - t) ** 2 + f * t * t + 0.05; coude = mad(coude, d, (1 - t) / q); main = mad(main, d, (f * t) / q); }
        else { main = mad(main, d, f); coude = mad(coude, d, f * 0.4); }
      }
      const q = f * charge[c === 'G' ? 0 : 1];
      if (q > 0.01) {
        const { p, axe } = prise(E, c), de = sub(p, E.p[e]);
        for (const k of POIDS) for (const y of corps) {
          const tronc = y.nom === 'chest' || y.nom === 'belly', d = sortir(add(main, mad(de, axe, k * q)), y, EPAIS * q, tronc ? chest : bas, tronc || y.nom === 'hips' ? 0.5 : 0.85);
          if (d) { touche = true; main = mad(main, d, q); coude = mad(coude, d, 0.4 * q); }
        }
      }
      if (!touche) break;
      const R = E.p[ix('upperarm01' + s)], p = perp(sub(coude, R), unit(sub(main, R)));
      if (!Number.isFinite(p[0])) break;
      replier(E, 'bras', c, main, p, f);
    }
  }
}

/** A pose of an exercise, as it is shown. */
export function tenir(P: PoseN, E: Etat = new Nouveau()): Etat {
  const f = enlair(P); resoudre(P, E); contourner(E, libres(P, E, 0)); affleurer(E, f); doigts(E, f); auDessus(E, MOU, 0);
  return E;
}
/** How far the elbow and the wrist of each arm are moved, seen from the hips: left elbow, left wrist, right elbow, right wrist (3 numbers each). */
export type Detour = number[];
export const DROIT: Detour = Array(12).fill(0);
/** Moves the arms as asked. */
function devier(E: Etat, d: Detour, f: number[]): void {
  (['G', 'D'] as Cote[]).forEach((c, n) => {
    const v = (i: number): V3 => rot(E.q[0], [d[i], d[i + 1], d[i + 2]]), dc = v(6 * n), dm = v(6 * n + 3); if (len(dc) + len(dm) < 1e-5) return;
    const R = E.p[ix('upperarm01' + (n ? '.R' : '.L'))], main = add(E.p[COUDES[2 * n + 1]], dm), p = perp(sub(add(E.p[COUDES[2 * n]], dc), R), unit(sub(main, R)));
    if (Number.isFinite(p[0])) replier(E, 'bras', c, main, p, f[n]);
  });
}
/** The leg that kneels all along the way, if there is one on this side: where its hip, its knee and its foot are, and where its knee should be. */
const agenouille = (P: PoseN, E: Etat) => ([['G', '.L'], ['D', '.R']] as [Cote, string][]).flatMap(([c, s]) => {
  const g = P[c].pli?.jambe.genou; return g ? [{ c, g, h: E.p[ix('upperleg01' + s)], k: E.p[ix('lowerleg01' + s)], f: E.p[ix('foot' + s)] }] : [];
});
/** A pose on the way, before anything is moved aside. A knee that is on the floor at both ends stays on it and goes straight to its new place:
 *  on both knees, the hips turn around them; the feet follow. */
function poser(P: PoseN, E: Etat, hausse = 0): void {
  resoudre(P, E, hausse);
  let L = agenouille(P, E); if (!L.length) return;
  const plat = (v: V3): V3 => [v[0], 0, v[2]], cuisse = len(sub(L[0].k, L[0].h)), tibia = len(sub(L[0].f, L[0].k)); let monte = 0;
  if (L.length > 1) for (const { g, h } of L) { const d = len(plat(sub(g, h))); monte += ((1 - smooth(0.9, 0.99, d / cuisse)) * (g[1] + Math.sqrt(Math.max(0, cuisse ** 2 - d * d)) - (h[1] - hausse))) / L.length; }
  if (Math.abs(monte) > 5e-4) { resoudre(P, E, hausse + monte); L = agenouille(P, E); }
  /** From `a`, over a length `l`, towards `b`, at the height of `b` when there is room for it. */
  const vers = (a: V3, b: V3, l: number): V3 => { const d = sub(b, a), p = plat(d), n = len(p), k = smooth(0.02, 0.12, n), y = clamp(d[1], -l, l), r = Math.sqrt(l * l - y * y); return add(a, mul(unit(add(mul(unit(d), 1 - k), mul([(p[0] / (n || 1)) * r, y, (p[2] / (n || 1)) * r], k / l))), l)); };
  for (const { c, g, h, f } of L) { const k = vers(h, g, cuisse), to = vers(k, f, tibia), u = unit(sub(to, h)), p = perp(sub(k, h), u); if (Number.isFinite(p[0])) replier(E, 'jambe', c, to, p, 0); }
}
/** What the arms need on top of `d` not to go through the body. */
export function detour(P: PoseN, d: Detour, route: number, E: Etat, trou: Cote[] = [], charge: Charge = VIDE): Detour {
  poser(P, E); const f = libres(P, E, route); devier(E, d, f);
  const avant = COUDES.map((i) => E.p[i]), q = qinv(E.q[0]); contourner(E, f, trou, charge, route); affleurer(E, enlair(P));
  return COUDES.flatMap((i, n) => rot(q, sub(E.p[i], avant[n])));
}

/** On the way between two exercises: how much higher the trunk is (`hausse`), how freely a leg may go round by the side (`large`, 0..1), how the arms go round the body. */
export interface Sol { hausse: number; large: number; bras: Detour }
/** A pose on the way between two exercises: nothing goes through the floor, and what stands on it stays there. */
export function resoudrePassage(P: PoseN, sol: Sol, E: Etat = new Nouveau()): Etat {
  poser(P, E, sol.hausse); devier(E, sol.bras, libres(P, E, sol.large)); doigts(E, enlair(P)); auDessus(E, MOU, sol.large);
  return E;
}
