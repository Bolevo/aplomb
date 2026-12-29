// A movement: the poses reached at the end of each phase, and how the body goes from one to the next.
import { type V3, add, clamp, cross, dot, mul, perp, Q1, qaxis, qfromto, qmap, rot, slerp, smooth, unit } from './maths';
import { type Canal, type Cote, type Membres, type PoseDef, type PoseN, miroir, normaliser, varier } from './pose';
import { type Etat, resoudre } from './solveur';
import S from './squelette.json';

export type Position = 'debout' | 'quatre-pattes' | 'ventre' | 'cote' | 'dos' | 'assis' | 'tailleur';
/** A pose on the way: when (0..1 in the phase) and which. The last one is reached at the end. */
export type Cle = [number, PoseDef];
export interface PhaseDef {
  cles: Cle[];
  /** The movement does not stop at the end of the phase, it flows into the next one. */
  lie?: boolean;
}
export interface Mouvement {
  position: Position;
  /** How far the mat is turned: 0 in profile, + brings what is in front of the body towards the viewer. */
  tour: number;
  /** Height of the eye above the floor, in degrees. */
  oeil?: number;
  depart: PoseDef;
  phases: Record<string, PoseDef | Cle[] | PhaseDef>;
  accessoires?: Accessoire[];
  /** `assis`, but stretched out at full length like a plank. */
  longue?: true;
  /** The feet leave the floor (jump). */
  enlAir?: boolean;
  /** An exercise that is all about breathing: the chest moves more. */
  souffle?: 'ample';
  /** Eyes closed while it lasts. */
  yeux?: 'clos';
}
export type Accessoire =
  | { quoi: 'poids'; mains: 'deux' | 'un' | Cote } // one in each hand, one between both, one alone
  | { quoi: 'elastique'; entre: string[] } // held or passed through these places
  | { quoi: 'elastique'; autour: 'genoux' | 'chevilles' }
  | { quoi: 'coussin'; en: [number, number, number]; sens: 'long' | 'travers'; long: number; rayon: number; plat?: number };

interface CleN { u: number; p: PoseN }
export interface Compile { phases: { id: string; cles: CleN[]; lie: boolean }[]; tour: number; oeil: number; objets: Accessoire[] }

/** Adds, after the phases « -d », their mirror « -g ». */
export function alterner(d: Record<string, PoseDef | Cle[] | PhaseDef>): Mouvement['phases'] {
  const out: Mouvement['phases'] = { ...d };
  for (const [k, x] of Object.entries(d)) {
    const cles = (l: Cle[]): Cle[] => l.map(([u, p]) => [u, miroir(p)]);
    out[k.replace(/-d$/, '-g')] = Array.isArray(x) ? cles(x) : 'cles' in x ? { ...x, cles: cles(x.cles) } : miroir(x);
  }
  return out;
}

const FIN = 0.95; // the pose is reached a little before the end: the body settles, then goes on

export const poseCote = (p: PoseDef, cote: Cote): PoseDef => {
  if (cote === 'D') return p;
  const m = miroir(p), cap = p.cap ?? 0;
  return { ...m, cap: Math.abs(cap) > 45 ? 180 - cap : -cap };
};

/** An accessory, left and right exchanged. */
function autreCote(a: Accessoire): Accessoire {
  const o = (s: string) => s.replace(/[GD]$/, (c) => (c === 'G' ? 'D' : 'G'));
  if (a.quoi === 'poids') return { ...a, mains: a.mains === 'G' ? 'D' : a.mains === 'D' ? 'G' : a.mains };
  if (a.quoi === 'coussin') return { ...a, en: [a.en[0], a.en[1], -a.en[2]] };
  return 'entre' in a ? { ...a, entre: a.entre.map(o) } : a;
}
/** A movement whose every pose is changed the same way (room for an accessory). */
export function adapter(m: Mouvement, d: PoseDef | ((p: PoseDef) => PoseDef)): Mouvement {
  const un = (p: PoseDef) => varier(p, typeof d === 'function' ? d(p) : d), cles = (l: Cle[]): Cle[] => l.map(([u, p]) => [u, un(p)]);
  return { ...m, depart: un(m.depart), phases: Object.fromEntries(Object.entries(m.phases).map(([k, x]) => [k, Array.isArray(x) ? cles(x) : 'cles' in x ? { ...x, cles: cles(x.cles) } : un(x)])) };
}

/** On an upright screen, a body lying in profile would be tiny: the mat turns towards the viewer and is seen from higher.
 *  `debout`: how upright the screen is, from 0 to 1. */
export function deBiais(m: Mouvement, c: { tour: number; oeil: number }, debout: number): { tour: number; oeil: number } {
  const k = m.longue || !['debout', 'tailleur', 'assis'].includes(m.position) ? debout : 0;
  const t = ((c.tour % 360) + 360) % 360, room = t <= 180 ? 90 - t : 0; // how far from facing the viewer
  return { tour: c.tour + room * 0.62 * k, oeil: c.oeil + 14 * k };
}

export function compiler(m: Mouvement, cote: Cote = 'D'): Compile {
  // cross-legged, the other side is done with the same leg in front: nobody uncrosses the legs for that
  const jambes = (x: PoseN, y: PoseN): PoseN => ({ ...x, G: { ...x.G, jambe: y.G.jambe, pied: y.G.pied }, D: { ...x.D, jambe: y.D.jambe, pied: y.D.pied } });
  const n = (p: PoseDef) => { const r = normaliser(poseCote(p, cote)); return m.position === 'tailleur' && cote === 'G' ? jambes(r, normaliser(p)) : r; };
  const across = Math.abs(m.depart.cap ?? 0) > 45;
  const phases = Object.entries(m.phases).map(([id, d]) => {
    const def: PhaseDef = Array.isArray(d) ? { cles: d } : 'cles' in d ? d : { cles: [[1, d]] };
    return { id, lie: !!def.lie, cles: def.cles.map(([u, p]) => ({ u: def.lie ? u : u * FIN, p: n(p) })) };
  });
  let last = n(m.depart);
  for (const f of phases) { f.cles.unshift({ u: 0, p: last }); last = f.cles[f.cles.length - 1].p; }
  // the end of the cycle is its beginning
  if (phases.length > 1 || phases[0].lie) phases[0].cles[0] = { u: 0, p: last };
  return { phases, tour: cote === 'D' ? m.tour : across ? -m.tour : 180 - m.tour, oeil: m.oeil ?? 9, objets: (m.accessoires ?? []).map((a) => (cote === 'D' ? a : autreCote(a))) };
}

/** The same place of the body, said by the hips: for two poses held by different points. */
const resolved = new WeakMap<PoseN, PoseN>();
function parBassin(p: PoseN): PoseN {
  let r = resolved.get(p);
  if (!r) {
    const E = resoudre(p), h = bassin(E), c = Math.cos(p.tronc[0] * Math.PI / 180), s = Math.sin(p.tronc[0] * Math.PI / 180);
    r = { ...p, anc: { m: 'bassin', v: [h[0] * c + h[2] * s, h[1], h[2] * c - h[0] * s, 0] } };
    resolved.set(p, r);
  }
  return r;
}
const HL = S.noms.indexOf('upperleg01.L'), HR = S.noms.indexOf('upperleg01.R');
export const bassin = (E: Etat): V3 => mul(add(E.p[HL], E.p[HR]), 0.5);

/** A foot or hand that stays in place between two poses described differently: say it by its place in both. */
function parPlace(a: PoseN, b: PoseN): [PoseN, PoseN] {
  let A = a, B = b;
  for (const c of ['G', 'D'] as Cote[]) for (const w of ['jambe', 'bras'] as const) {
    if (a[c][w].m === b[c][w].m || ![a, b].some((p) => /:sol$/.test(p[c][w].m))) continue;
    const ball = w === 'jambe' && [a, b].some((p) => p[c].jambe.m === 'balle:sol'); // on the toes: the ball stays, the ankle turns
    const pa = place(resoudre(a), a, c, w, ball), pb = place(resoudre(b), b, c, w, ball);
    if (Math.hypot(pa.v[0] - pb.v[0], pa.v[1] - pb.v[1], pa.v[2] - pb.v[2]) > 0.05) continue;
    A = { ...A, [c]: { ...A[c], [w]: pa } }; B = { ...B, [c]: { ...B[c], [w]: pb } };
  }
  return [A, B];
}
function place(E: Etat, p: PoseN, c: Cote, w: 'jambe' | 'bras', ball: boolean): Canal {
  const s = c === 'G' ? '.L' : '.R', i = (n: string) => S.noms.indexOf(n + s), r = p.tronc[0] * Math.PI / 180, co = Math.cos(r), si = Math.sin(r);
  const loc = (v: V3) => { const d = v[2] * co - v[0] * si; return [v[0] * co + v[2] * si, v[1], c === 'G' ? -d : d]; };
  // where the knee or the elbow points: the front of the thigh, the back of the arm
  const pole = w === 'jambe' ? rot(E.q[i('upperleg02')], [0, 0, 1]) : rot(E.q[i('upperarm02')], [0, 0, -1]);
  return { m: ball ? 'balle:sol' : 'cible:sol', v: [...loc(E.p[i(ball ? 'toes' : w === 'jambe' ? 'foot' : 'wrist')]), 0, ...loc(pole)] };
}

/** From one stop to the next as a person does it: the start is gathered, the arrival takes its time. */
export const aisance = (k: number) => { k += 0.045 * Math.sin(Math.PI * k); const k3 = k * k * k; return 0.45 * k * k * (3 - 2 * k) + 0.55 * k3 * (10 - 15 * k + 6 * k * k); };
/** A pose caught between two descriptions of a limb, said by where that limb is: it can then be left for any other. */
export function fixer(p: PoseN): PoseN {
  let r = p, E: Etat | null = null;
  for (const c of ['G', 'D'] as Cote[]) {
    const { vers, ...m } = p[c]; if (!vers) continue;
    const near = { ...m, ...(vers.k > 0.5 ? { main: vers.main ?? m.main, pied: vers.pied ?? m.pied } : {}) };
    E ??= resoudre(p);
    for (const w of ['jambe', 'bras'] as const) if (vers[w]) near[w] = place(E, p, c, w, false);
    r = { ...r, [c]: near };
  }
  return r;
}
/** Numbers between two keys, going through the neighbours without a stop when there are some. */
function numbers(a: number[], b: number[], za: number[] | undefined, zb: number[] | undefined, k: number, r0: number, r1: number): number[] {
  const e = za || zb ? 0 : aisance(k);
  const k2 = k * k, k3 = k2 * k, h0 = 2 * k3 - 3 * k2 + 1, h1 = 1 - h0, t0 = k3 - 2 * k2 + k, t1 = k3 - k2;
  return a.map((x, i) => {
    const y = b[i], d = y - x;
    if (!za && !zb) return x + d * e;
    // slope at a key: average of both sides, none where the value turns back
    const slope = (o: number, r: number) => (o * d <= 0 ? 0 : clamp((d + o * r) / 2, -3 * Math.min(Math.abs(d), Math.abs(o * r)), 3 * Math.min(Math.abs(d), Math.abs(o * r))));
    return x * h0 + y * h1 + (za ? slope(x - za[i], r0) * t0 : 0) + (zb ? slope(zb[i] - y, r1) * t1 : 0);
  });
}

/** A hand that turns over between two keys (fingers, palm) rolls around its fingers, the palm passing before the body: number by number, it would
 *  stay as it is and then flip in one image. Null when it turns less than a right angle or so. */
function rouler(a: number[], b: number[], k: number): number[] | null {
  const f = unit(a.slice(0, 3) as V3), g = unit(b.slice(0, 3) as V3), p = perp(a.slice(3) as V3, f), q = perp(b.slice(3) as V3, g);
  if (Math.abs(qmap(f, p, g, q)[3]) > Math.cos(50 * Math.PI / 180)) return null;
  const vire = qfromto(f, g), r = rot(vire, p); let tour = Math.atan2(dot(cross(r, q), g), dot(r, q));
  if (Math.abs(tour) > 2.4 && rot(qaxis(g, tour / 2), r)[2] > 0) tour -= 2 * Math.PI * Math.sign(tour); // + is away from the body
  const e = aisance(k), v = slerp(Q1, vire, e), h = rot(v, f);
  return [...h, ...rot(qaxis(h, tour * e), rot(v, p))];
}

const known = new WeakMap<PoseN, WeakMap<PoseN, [PoseN, PoseN]>>();
function pairs(a: PoseN, b: PoseN): [PoseN, PoseN] {
  let m = known.get(a); if (!m) known.set(a, (m = new WeakMap()));
  let r = m.get(b); if (!r) m.set(b, (r = parPlace(a, b)));
  return r;
}

export function entre(a: PoseN, b: PoseN, k: number, before?: PoseN, after?: PoseN, r0 = 1, r1 = 1): PoseN {
  if (a === b || k <= 0) return a;
  if (k >= 1) return b;
  if (a.anc.m !== b.anc.m) { a = parBassin(a); b = parBassin(b); before = after = undefined; }
  else { if (before && before.anc.m !== a.anc.m) before = undefined; if (after && after.anc.m !== a.anc.m) after = undefined; }
  const [A, B] = pairs(a, b);
  // a foot said by its place no longer carries the body: say how high the hips are
  if (A !== a || B !== b || (['G', 'D'] as Cote[]).some((c) => (a[c].jambe.m === 'ang') !== (b[c].jambe.m === 'ang'))) {
    a = { ...A, anc: parBassin(a).anc }; b = { ...B, anc: parBassin(b).anc };
    const same = (p?: PoseN) => (p && p.anc.m === 'bassin' && !p.anc.v[3] ? p : undefined);
    before = same(before); after = same(after);
  }
  const num = (f: (p: PoseN) => number[]) => numbers(f(a), f(b), before && f(before), after && f(after), k, r0, r1);
  const chan = (f: (p: PoseN) => Canal): Canal | null => {
    const x = f(a), y = f(b);
    if (x.m !== y.m) return null;
    const z0 = before && f(before), z1 = after && f(after);
    return { m: x.m, v: numbers(x.v, y.v, z0?.m === x.m ? z0.v : undefined, z1?.m === x.m ? z1.v : undefined, k, r0, r1) };
  };
  const side = (c: Cote): Membres => {
    const M: Membres = { doigts: num((p) => p[c].doigts) } as Membres;
    for (const w of ['bras', 'main', 'jambe', 'pied'] as const) {
      const r = chan((p) => p[c][w]), m = a[c][w];
      if (r && w === 'main' && m.m.startsWith('abs:')) r.v = rouler(m.v, b[c][w].v, k) ?? r.v;
      M[w] = r ?? a[c][w];
      if (!r) (M.vers ??= { k: aisance(k) })[w] = b[c][w];
    }
    return M;
  };
  return { tronc: num((p) => p.tronc), anc: chan((p) => p.anc)!, G: side('G'), D: side('D') };
}

/** The pose at a given moment of a phase. */
export function poseA(c: Compile, phase: number, avance: number): PoseN {
  const n = c.phases.length, i = ((Math.trunc(phase) % n) + n) % n, f = c.phases[i], K = f.cles, u = clamp(avance, 0, 1);
  if (K.length < 2 || u >= K[K.length - 1].u) return K[K.length - 1].p;
  let j = 0;
  while (j < K.length - 2 && u >= K[j + 1].u) j++;
  const a = K[j], b = K[j + 1], d = b.u - a.u;
  const prev = c.phases[(i + n - 1) % n], next = c.phases[(i + 1) % n];
  const z0 = j > 0 ? K[j - 1] : prev.lie ? { ...prev.cles[prev.cles.length - 2], u: prev.cles[prev.cles.length - 2].u - 1 } : undefined;
  const z1 = j < K.length - 2 ? K[j + 2] : f.lie ? { ...next.cles[1], u: next.cles[1].u + 1 } : undefined;
  return entre(a.p, b.p, (u - a.u) / d, z0?.p, z1?.p, z0 ? d / (a.u - z0.u) : 1, z1 ? d / (z1.u - b.u) : 1);
}

// ---- what makes a body alive: its parts do not leave and arrive together, and it is never quite still
const decale = (u: number, a: number) => clamp(u + a * 4 * u * (1 - u), 0, 1);
/** The pose at a given moment, the hips leading, the chest, the head and the free arms following. */
export function poseVivante(c: Compile, phase: number, avance: number): PoseN {
  const p = poseA(c, phase, avance), n = c.phases.length, f = c.phases[((Math.trunc(phase) % n) + n) % n];
  if (f.lie || f.cles.length < 2 || avance <= 0 || avance >= 1) return p;
  const s1 = poseA(c, phase, decale(avance, -0.035)), s2 = poseA(c, phase, decale(avance, -0.065)), a = poseA(c, phase, decale(avance, 0.03)), t = p.tronc;
  const bras = (d: Cote): Membres => {
    const m = p[d], x = s1[d], y = s2[d];
    if (m.vers || m.bras.m !== 'ang' || x.bras.m !== 'ang' || y.bras.m !== 'ang' || x.vers || y.vers) return m;
    return { ...m, bras: { m: 'ang', v: [x.bras.v[0], x.bras.v[1], y.bras.v[2], x.bras.v[3], x.bras.v[4]] }, main: m.main.m === y.main.m ? y.main : m.main, doigts: y.doigts };
  };
  return { ...p, tronc: [t[0], t[1], t[2], t[3], s1.tronc[4], s1.tronc[5], s1.tronc[6], s2.tronc[7], s2.tronc[8], a.tronc[9], t[10]], G: bras('G'), D: bras('D') };
}
/** Slow drift between -1 and 1, different for each `i`. */
const derive = (t: number, i: number) => { const f = 0.7 + 0.13 * ((i * 7) % 5), a = i * 2.4; return 0.6 * Math.sin(t * f + a) + 0.4 * Math.sin(t * f * 1.73 + a * 1.9); };
/** Balance, breath in the shoulders, a head that floats a little: at the time `t` (s), `souffle` 0..1. */
export function animer(p: PoseN, t: number, souffle: number): PoseN {
  const T = p.tronc, couche = clamp((Math.abs(T[2]) - 40) / 40, 0, 1), k = 1 - 0.75 * couche, d = (i: number) => derive(t, i), s = souffle - 0.4;
  const bras = (c: Cote): Membres => {
    const m = p[c], i = c === 'G' ? 11 : 17, free = m.bras.m === 'ang' && !m.vers;
    return { ...m, bras: free ? { m: 'ang', v: [m.bras.v[0] + 0.7 * d(i), m.bras.v[1] + 0.8 * d(i + 1), m.bras.v[2] + 0.9 * (1 + d(i + 2)), m.bras.v[3], m.bras.v[4]] } : m.bras, doigts: [m.doigts[0] + (m.doigts[0] < 0.5 && !m.doigts[1] ? 0.03 * d(i + 3) : 0), m.doigts[1], m.doigts[2] + 1.8 * s * k, m.doigts[3]] };
  };
  const planted = !p.anc.v[3] && [p.G, p.D].every((m) => m.jambe.m !== 'ang'), v = p.anc.v;
  return {
    tronc: [T[0], T[1], T[2] + 0.22 * d(1) * k, T[3], T[4] + (0.3 * d(2) - 0.9 * s) * k, T[5] + 0.25 * d(3) * k, T[6] + 0.3 * d(4) * k, T[7] + (0.7 * d(5) - 0.8 * s) * k, T[8] + 0.6 * d(6) * k, T[9] + 0.9 * d(7) * k, T[10]],
    anc: planted ? { m: p.anc.m, v: [v[0] + 0.0022 * d(8), v[1], v[2] + 0.003 * d(9), v[3]] } : p.anc, G: bras('G'), D: bras('D'),
  };
}
/** How closed the eyelids are when nothing asks for more: a blink now and then. */
export function clignement(t: number): number {
  const L = 3.9, i = Math.floor(t / L), h = Math.abs(Math.sin(i * 127.1 + 3.7) * 43758.5) % 1, x = (t - i * L - 0.4 - h * 2.6) / 0.24;
  return x <= 0 || x >= 1 ? 0 : x < 0.38 ? smooth(0, 0.38, x) : 1 - smooth(0.46, 1, x);
}
