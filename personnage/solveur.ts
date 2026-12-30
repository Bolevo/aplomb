// From a pose (a few numbers) to the 68 bones: spine by angles, limbs by angles or by the place of
// the hand and foot, and the floor always under what touches it. Pure function, no memory.
import S from './squelette.json';
import { type Q, Q1, RAD, type V3, add, clamp, cross, dot, len, lerp3, mad, mix, mul, perp, qaxis, qfromto, qinv, qmap, qmul, qtwist, rot, slerp, smooth, sub, unit } from './maths';
import type { Canal, Cote, Fin, Membres, Plan, Pli, PoseN } from './pose';

export const NOMS = S.noms, PARENT = S.parent, N = NOMS.length;
const REST = S.tete as V3[];
export { REST as REPOS };
const ix: Record<string, number> = {};
NOMS.forEach((n, i) => { ix[n] = i; });
const X: V3 = [1, 0, 0], Y: V3 = [0, 1, 0], Z: V3 = [0, 0, 1];
/** The body at rest faces +Z; a pose with every angle at 0 faces +X. */
const BASE = qaxis(Y, Math.PI / 2);
const ry = (d: number) => qaxis(Y, d * RAD), rz = (d: number) => qaxis(Z, d * RAD), rx = (d: number) => qaxis(X, d * RAD);

export interface Contacts { part: string; p: Float32Array; b: Uint8Array; w: Float32Array; /** which way is out */ n?: Float32Array }
let contacts: Contacts[] = [];
/** The sample of the skin used to find the floor (see corps.ts). */
export function poserContacts(c: Contacts[]) { contacts = c; }

/** For a limb along `w`: its bend at the start, and the angle to its bend at the end. */
function torsion(a: Plan, b: Plan, w: V3): [V3, number] {
  const x = rot(qfromto(a.u, w), a.p), y = rot(qfromto(b.u, w), b.p);
  return [x, Math.atan2(dot(cross(x, y), w), dot(x, y))];
}
/** From one bend to another; when they are nearly opposite, by the side the joint prefers (`vers`). */
export function plier(a: Plan, b: Plan, vers: V3): Pli {
  const w = unit(add(a.u, b.u)), [x, t] = torsion(a, b, w), mid = (s: number) => dot(rot(qaxis(w, s / 2), x), vers), o = t > 0 ? t - 2 * Math.PI : t + 2 * Math.PI;
  return { a, b, t: Math.abs(t) > 1.9 && mid(o) > mid(t) ? o : t };
}
export class Etat {
  q: Q[] = NOMS.map(() => Q1);
  p: V3[] = NOMS.map(() => [0, 0, 0]);
  /** How far each limb is from the place it was asked to reach (m). */
  manque: Record<string, number> = {};
  /** Line and bend of each limb, seen from the trunk. */
  plans: Record<string, Plan> = {};
}

// ---- what the body measures at rest
const mid = (a: string, b: string): V3 => mul(add(REST[ix[a]], REST[ix[b]]), 0.5);
const HIP = mid('upperleg01.L', 'upperleg01.R'), SHOULDER = mid('upperarm01.L', 'upperarm01.R');
const C = { G: 'L', D: 'R' } as const;
const limb = { G: measure('G'), D: measure('D') };
function measure(c: Cote) {
  const s = '.' + C[c], r = (n: string) => REST[ix[n + s]];
  const ua = sub(r('lowerarm01'), r('upperarm01')), la = sub(r('wrist'), r('lowerarm01'));
  const d = unit(sub(r('wrist'), r('upperarm01'))), an = unit(cross(perp(ua, d), d));
  const ul = sub(r('lowerleg01'), r('upperleg01')), ll = sub(r('foot'), r('lowerleg01'));
  const ln = unit(cross(Z, unit(sub(r('foot'), r('upperleg01')))));
  const f = unit(sub(r('finger3-1'), r('wrist')));
  const across = perp(unit(sub(r('finger2-1'), r('finger5-1'))), f);
  const palm = mul(cross(across, f), c === 'G' ? -1 : 1);
  // fingers at rest are spread: how much to turn each one to bring it next to the middle one
  const dir = (k: number) => perp(unit(sub(r(`finger${k}-3`), r(`finger${k}-1`))), palm);
  const mdl = dir(3), close = [0, 0, 1, 2, 3, 4, 5].map((k) => (k < 2 ? 0 : Math.atan2(dot(cross(dir(k), mdl), palm), dot(dir(k), mdl))));
  return { ua, la, an, a: len(ua), b: len(la), ul, ll, ln, u: len(ul), l: len(ll), f, across, palm, close };
}

/** A hand on its forearm (`q`, as in `Fin`), said the way the joints do it: turn of the forearm (0: the palm to the body), bend of the wrist
 *  towards the palm, then towards the thumb, in radians. What lies between two possible hands is then possible too: a straight way from one
 *  rotation to the other would go through a broken wrist. */
export function articuler(q: Q, c: Cote): V3 {
  const o = limb[c], l = unit(o.la), f = rot(q, o.f), p = rot(qfromto(f, l), rot(q, o.palm)), cote = mul(o.an, c === 'G' ? 1 : -1), pli = cross(o.an, l);
  const d = perp(f, l), a = Math.acos(clamp(dot(f, l), -1, 1)); // perp of a hand in line with the arm is any direction, times an angle of 0
  return [Math.atan2(dot(p, pli), dot(p, cote)), a * dot(d, p), a * dot(d, cross(l, p)) * (c === 'G' ? -1 : 1)];
}
/** The rotation of a hand from the angles of its joints: the reverse of `articuler`. */
export function main([tour, paume, pouce]: V3, c: Cote): Q {
  const o = limb[c], l = unit(o.la), p = add(mul(o.an, (c === 'G' ? 1 : -1) * Math.cos(tour)), mul(cross(o.an, l), Math.sin(tour))), a = Math.hypot(paume, pouce);
  const h = qmap(o.f, o.palm, l, p); if (a < 1e-6) return h;
  return qmul(qaxis(cross(l, unit(add(mul(p, paume), mul(cross(l, p), (c === 'G' ? -1 : 1) * pouce)))), a), h);
}
/** What a real arm does, in radians, as in `articuler`: beyond, it is a broken elbow or wrist. */
export const BRAS_REELS: [number, number][] = [[-1.48, 1.53], [-1.57, 1.3], [-0.61, 0.44]];
/** How far beyond its range a joint is, starting gently a little before. */
const dela = (x: number, [a, b]: [number, number]) => { const m = 0.12, f = (e: number) => (e <= -m ? 0 : e < m ? (e + m) ** 2 / (4 * m) : e); return f(x - b) - f(a - x); };
/** What a real ankle does, in degrees: from the foot raised to the foot pointed, and all it can turn or lean besides. */
export const CHEVILLE_REELLE = { pointe: [-46, 72], tord: 34 };
/** `x`, that slows down over the last 8 degrees before `max` and never goes beyond. */
const borne = (x: number, max: number) => (x <= max - 8 ? x : max - 8 * (1 - Math.tanh((x - max + 8) / 8)));
/** A foot on its shin (rotation of one seen from the other): how far it is pointed, and what turns it besides, in degrees and as a rotation. */
export function chevilleDe(q: Q): { pointe: number; tord: number; reste: Q } {
  const t = qtwist(q, [1, 0, 0]), reste = qmul(q, qinv(t));
  return { pointe: wrap180((2 * Math.atan2(t[0], t[3])) / RAD), tord: (2 * Math.acos(Math.min(1, Math.abs(reste[3])))) / RAD, reste };
}
const wrap180 = (x: number) => x - 360 * Math.round(x / 360);
/** The same foot, brought back to what an ankle can do. */
function ankle(q: Q): Q {
  const { pointe, tord, reste } = chevilleDe(q), [a, b] = CHEVILLE_REELLE.pointe, p = pointe > 0 ? borne(pointe, b) : -borne(-pointe, -a), t = borne(tord, CHEVILLE_REELLE.tord);
  return p === pointe && t === tord ? q : qmul(slerp(Q1, reste, tord ? t / tord : 1), qaxis([1, 0, 0], p * RAD));
}
const entreMains = (a: Q, b: Q, k: number, c: Cote) => main(lerp3(articuler(a, c), articuler(b, c), k), c);

/** What the arm and the ankle of a side are asked in a solved body, in degrees: turn of the forearm, bend of the wrist towards the palm and
 *  towards the thumb, foot pointed, and turned besides. */
export function articulations(E: Etat, c: Cote): { tour: number; paume: number; pouce: number; pointe: number; tord: number } {
  const q = (haut: string, bas: string) => qmul(qinv(E.q[ix[haut + '.' + C[c]]]), E.q[ix[bas + '.' + C[c]]]);
  const [tour, paume, pouce] = articuler(q('lowerarm01', 'wrist'), c).map((x) => x / RAD), { pointe, tord } = chevilleDe(q('lowerleg01', 'foot'));
  return { tour, paume, pouce, pointe, tord };
}

const SPINE: [string, number, number, number, number][] = [ // share of the flexion (all along the spine, or in the upper back), of the leaning, of the turn
  ['spine05', 0.12, 0, 0.12, 0.04], ['spine04', 0.34, 0, 0.36, 0.14], ['spine03', 0.6, 0.05, 0.62, 0.4], ['spine02', 0.85, 0.42, 0.86, 0.78], ['spine01', 1, 1, 1, 1],
];
const NECK: [string, number][] = [['neck01', 0.3], ['neck02', 0.55], ['neck03', 0.8], ['head', 1]];
const chaine = (c: Cote, leg: boolean) => NOMS.map((_, i) => i).filter((i) => NOMS[i].endsWith('.' + C[c]) && leg === /leg|foot|toes/.test(NOMS[i]));
const CHAINE = { bras: { G: chaine('G', false), D: chaine('D', false) }, jambe: { G: chaine('G', true), D: chaine('D', true) } };
const PART_BONES: Record<string, string> = { bassin: 'root', buste: 'spine01', tete: 'head', cuisse: 'upperleg02', tibia: 'lowerleg01', pied: 'foot', main: 'wrist' };

/** `hausse`: the trunk higher by so much, hands and feet where they are. */
export function resoudre(P: PoseN, E = new Etat(), hausse = 0): Etat {
  const { q: G, p: W } = E;
  const T = P.tronc, [cap, lacet, pel, roul, buste, incl, tour, tete, tincl, trot, haut] = T;
  const frame = ry(-cap);
  /** A point or direction of the frame of the pose. */
  const loc = (c: Cote | null, a: number, h: number, d: number): V3 => rot(frame, [a, h, c === 'G' ? -d : d]);
  const place = (i: number, q: Q) => { // puts the bone i, whose parent is placed, with the global rotation q
    const p = PARENT[i];
    G[i] = q;
    if (p >= 0) W[i] = add(W[p], rot(G[p], sub(REST[i], REST[p])));
  };
  const put = (n: string, q: Q) => place(ix[n], q);

  // ---- trunk, around the hips at the origin
  const pelvis = qmul(qmul(frame, ry(-lacet)), qmul(rz(-pel), ry(-roul)));
  const q0 = qmul(pelvis, BASE);
  G[0] = q0; W[0] = rot(q0, sub(REST[0], HIP));
  const rel = (flex: number, side: number, turn: number) => qmul(qmul(rz(-flex), rx(side)), ry(-turn));
  for (const [n, f, h, i, r] of SPINE) put(n, qmul(qmul(pelvis, rel((buste - pel) * mix(f, h, haut), incl * i, tour * r)), BASE));
  const chest = qmul(pelvis, rel(buste - pel, incl, tour));
  for (const [n, k] of NECK) put(n, qmul(qmul(chest, rel((tete - buste) * k, tincl * k, trot * k)), BASE));
  const chestB = G[ix.spine01];

  // ---- limbs
  /** Frame carried by a part of the body: origin and rotation of the body axes. */
  const part = (ref: string, c: Cote): { o: V3; at: (v: number[]) => V3 } => {
    const other = ref.endsWith('2'), name = other ? ref.slice(0, -1) : ref, side = other ? (c === 'G' ? 'D' : 'G') : c;
    const b = PART_BONES[name], i = ix[b + (/bassin|buste|tete/.test(name) ? '' : '.' + C[side])], sg = c === 'G' ? 1 : -1;
    return { o: W[i], at: (v) => rot(G[i], [sg * v[2], v[1], v[0]]) };
  };
  const target = (m: string, v: number[], c: Cote, dy: () => number): { t: V3; pole: V3 } => {
    const ref = m.slice(m.indexOf(':') + 1);
    if (ref === 'sol') return { t: loc(c, v[0], v[1] + (v[3] ? v[3] * dy() : 0), v[2]), pole: loc(c, v[4], v[5], v[6]) };
    const r = part(ref, c);
    return { t: add(r.o, r.at(v)), pole: r.at(v.slice(4)) };
  };
  /** Two-bone reach: direction of both bones and the normal of their plane. */
  const reach = (from: V3, to: V3, a: number, b: number, pole: V3, key: string) => {
    const d = sub(to, from), L0 = len(d), L = clamp(L0, Math.abs(a - b) * 1.02, (a + b) * 0.99995), u = mul(d, 1 / (L0 || 1)), p = perp(pole, u);
    const k = (a * a + L * L - b * b) / (2 * a * L), first = mad(mul(u, k), p, Math.sqrt(Math.max(0, 1 - k * k)));
    E.manque[key] = L0 - L;
    return { u: first, l: unit(sub(mul(u, L), mul(first, a))), n: unit(cross(p, u)) };
  };
  /** Same, from angles. `down`: rest direction of the limb; `bend`: where the second bone goes when it folds. */
  const angles = (v: number[], base: Q, c: Cote, bend: V3) => {
    const [e, plan, fold, turn] = v, s = c === 'G' ? -1 : 1, h: V3 = [Math.cos(plan * RAD), 0, s * Math.sin(plan * RAD)];
    const sw = qaxis(unit(cross([0, -1, 0], h)), e * RAD);
    let u = rot(sw, [0, -1, 0]), f = rot(sw, bend);
    f = rot(qaxis(u, s * turn * RAD), f);
    u = rot(base, u); f = rot(base, f);
    return { u, l: add(mul(u, Math.cos(fold * RAD)), mul(f, Math.sin(fold * RAD))), n: cross(u, f) };
  };

  /** Where the knee or elbow sticks out for a limb along `u`: turned with the limb from both ends, then mixed. Never flips. */
  const pli = (l: Pli, k: number, base: Q, u: V3): V3 => {
    const w = rot(qinv(base), u), [x, t] = torsion(l.a, l.b, w);
    return rot(base, rot(qaxis(w, (t + 2 * Math.PI * Math.round((l.t - t) / (2 * Math.PI))) * k), x));
  };
  const plan = (g: { u: V3; l: V3; n: V3 }, a: number, b: number, base: Q): Plan => {
    const u = unit(add(mul(g.u, a), mul(g.l, b))), i = qinv(base);
    return { u: rot(i, u), p: rot(i, unit(cross(u, g.n))) };
  };


  // legs
  const leg = (c: Cote, M: Membres, fin?: Fin) => {
    const o = limb[c], s = '.' + C[c], v = M.jambe.v;
    put('upperleg01' + s, q0);
    const root = W[ix['upperleg01' + s]];
    let g: { u: V3; l: V3; n: V3 }, foot: Q | null = null, toe: Q | null = null;
    if (M.pied.m === 'abs' && !(fin && M.vers!.pied)) {
      const [pitch, out, edge, tp] = M.pied.v, yaw = qmul(frame, ry(c === 'G' ? out : -out)), roll = rx(c === 'G' ? -edge : edge);
      foot = qmul(qmul(yaw, qmul(rz(-pitch), roll)), BASE); toe = qmul(qmul(yaw, qmul(rz(-tp), roll)), BASE);
    }
    if (fin) {
      const to = rot(pelvis, fin.d);
      g = reach(root, add(root, to), o.u, o.l, pli(M.pli!.jambe, M.pli!.k, pelvis, unit(to)), 'jambe' + c);
    } else if (M.jambe.m === 'ang') {
      g = angles(v, pelvis, c, [-1, 0, 0]); E.manque['jambe' + c] = 0;
    } else {
      const floor = () => (foot ? -lowest('pied' + c, ix['foot' + s], foot, toe!) : 0.07);
      for (let k = 0; ; k++) {
        const t = target(M.jambe.m, v, c, floor);
        if (M.jambe.m.startsWith('balle')) {
          const y = t.t[1];
          t.t = sub(t.t, rot(foot ?? q0, sub(REST[ix['toes' + s]], REST[ix['foot' + s]])));
          if (v[3]) t.t[1] = mix(t.t[1], y, v[3]); // on the floor, the height is already that of the ankle
        }
        g = reach(root, t.t, o.u, o.l, M.pli ? pli(M.pli.jambe, M.pli.k, pelvis, unit(sub(t.t, root))) : t.pole, 'jambe' + c);
        if (!foot || k === 3) break;
        // a foot laid as no ankle could hold it goes back to what is possible, and the leg follows
        const tibia = qmap(o.ll, o.ln, g.l, g.n), d: Q = qmul(qinv(tibia), foot), r = ankle(d); if (r === d) break;
        const orteils = qmul(qinv(foot), toe!); foot = qmul(tibia, r); toe = qmul(foot, orteils);
      }
    }
    E.plans['jambe' + c] = plan(g, o.u, o.l, pelvis);
    const thigh = qmap(o.ul, o.ln, g.u, g.n), soft = qmul(qfromto(unit(rot(q0, o.ul)), g.u), q0);
    put('upperleg01' + s, slerp(soft, thigh, 0.5)); put('upperleg02' + s, thigh); fesse(E, c);
    // the first segment is short and turns less: put the knee back where it should be
    const knee = mad(root, g.u, o.u), shin = qmap(o.ll, o.ln, g.l, g.n);
    G[ix['lowerleg01' + s]] = shin; W[ix['lowerleg01' + s]] = knee;
    if (!foot && fin) { foot = qmul(shin, fin.q); toe = qmul(foot, fin.r); }
    else if (!foot) {
      const [point, bend] = M.pied.v, ax = g.n;
      foot = qmul(qaxis(ax, point * RAD), shin); toe = qmul(qaxis(ax, -bend * RAD), foot);
    }
    const tw = qtwist(qmul(foot, qinv(shin)), g.l);
    put('lowerleg02' + s, qmul(slerp(Q1, tw, 0.5), shin)); put('foot' + s, foot);
    W[ix['foot' + s]] = mad(knee, g.l, o.l);
    put('toes' + s, toe!);
  };

  // arms
  /** The three bones of the shoulder, seen from the chest. */
  const epaule = (c: Cote) => ['clavicle', 'shoulder01', 'upperarm01'].map((n) => { const i = ix[n + '.' + C[c]], q = qinv(chestB); return { i, q: qmul(q, G[i]), p: rot(q, sub(W[i], W[ix.spine01])) }; });
  /** The hand is where it has to be, and as it has to be: when no real arm could hold it so, the elbow goes round the line from the shoulder to
   *  the hand, and a hand laid on the floor (`pose`) turns on its palm, until elbow and wrist are at ease. */
  const aise = (g: { u: V3; l: V3; n: V3 }, h: Q, axe: V3, c: Cote, pose: number): [{ u: V3; l: V3; n: V3 }, Q] => {
    const o = limb[c], tourner = (x: number) => { const q = qaxis(axe, x); return { u: rot(q, g.u), l: rot(q, g.l), n: rot(q, g.n) }; }, main = (y: number) => (y ? qmul(qaxis(Y, y), h) : h);
    const gene = (x: number, y: number) => { const b = tourner(x); return articuler(qmul(qinv(qmap(o.la, o.an, b.l, b.n)), main(y)), c).map((a, i) => dela(a, BRAS_REELS[i])); };
    let x = 0, y = 0, r = gene(0, 0); if (!r[0] && !r[1] && !r[2]) return [g, h];
    const e = 0.02, frein = 0.5, px = P[c].pli ? 0.3 : 0.03, py = pose > 0.01 ? 0.03 / pose : Infinity; // how gently it is looked for, and what a turn costs: an elbow or a hand too free to choose its side would jump, above all on the way
    for (let k = 0; k < 6; k++) {
      const rx = gene(x + e, y), ry = py < Infinity ? gene(x, y + e) : r, dx = rx.map((v, i) => (v - r[i]) / e) as V3, dy = ry.map((v, i) => (v - r[i]) / e) as V3, R = r as V3;
      const a = dot(dx, dx) + px + frein, b = dot(dx, dy), d = py < Infinity ? dot(dy, dy) + py + frein : 1, u = -dot(dx, R) - px * x, v = py < Infinity ? -dot(dy, R) - py * y : 0, D = a * d - b * b;
      x += clamp((u * d - v * b) / D, -0.5, 0.5); y += clamp((v * a - u * b) / D, -0.5, 0.5);
      r = gene(x, y);
    }
    return [tourner(x), main(y)];
  };
  const arm = (c: Cote, M: Membres, fin?: Fin, os?: ReturnType<typeof epaule>) => {
    const o = limb[c], s = '.' + C[c], v = M.bras.v, [curl, flat, up, fwd] = M.doigts, sg = c === 'G' ? 1 : -1;
    const hand = M.main;
    let hq: Q | null = null;
    if (hand.m !== 'rel' && !(fin && M.vers!.main)) {
      const ref = hand.m.slice(4), at = ref === 'sol' ? (w: number[]) => loc(c, w[0], w[1], w[2]) : part(ref, c).at;
      hq = qmap(o.f, o.palm, at(hand.v.slice(0, 3)), at(hand.v.slice(3)));
    }
    const fingers = (h: Q) => {
      const ax = mul(rot(h, o.across), c === 'G' ? -1 : 1), pn = rot(h, o.palm);
      for (let f = 1; f < 6; f++) for (let j = 1; j < 4; j++) {
        const i = ix[`finger${f}-${j}${s}`], th = f === 1;
        const bend = curl * (th ? [0.25, 0.5, 0.6] : [1.25, 1.55, 1.1])[j - 1] - (th ? 0 : flat * [0.05, 0.33, 0.17][j - 1]);
        let q = qmul(qaxis(ax, bend), G[PARENT[i]]);
        if (j === 1) q = qmul(qaxis(ax, bend), qmul(qaxis(pn, o.close[f] * (1 - 0.35 * flat)), h));
        if (th && j === 1 && flat) q = qmul(qaxis(rot(h, o.f), (c === 'G' ? -0.36 : 0.36) * flat), q); // the thumb lies flat too
        G[i] = q; W[i] = add(W[PARENT[i]], rot(G[PARENT[i]], sub(REST[i], REST[PARENT[i]])));
      }
    };
    const shoulder = (u: V3) => { // the shoulder blade takes its part of the raise
      const down = rot(chest, [0, -1, 0]), rise = Math.acos(clamp(dot(u, down), -1, 1)) / RAD, k = mix(0.1, 0.27, smooth(40, 165, rise));
      const full = qmul(qfromto(unit(rot(chestB, o.ua)), u), chestB);
      const extra = up || fwd ? qmul(qaxis(rot(chest, X), (c === 'G' ? up : -up) * RAD), qaxis(rot(chest, Y), (c === 'G' ? -fwd : fwd) * RAD)) : Q1;
      put('clavicle' + s, qmul(extra, slerp(chestB, full, k))); put('shoulder01' + s, qmul(extra, slerp(chestB, full, 2 * k)));
      put('upperarm01' + s, slerp(chestB, full, 2 * k));
      return W[ix['upperarm01' + s]];
    };
    let g: { u: V3; l: V3; n: V3 }, root: V3;
    if (fin) {
      const to = rot(chest, fin.d);
      for (const { i, q, p } of os!) { G[i] = qmul(chestB, q); W[i] = add(W[ix.spine01], rot(chestB, p)); }
      root = W[ix['upperarm01' + s]];
      g = reach(root, add(root, to), o.a, o.b, pli(M.pli!.bras, M.pli!.k, chest, unit(to)), 'bras' + c);
    } else if (M.bras.m === 'ang') {
      g = angles(v, v[4] ? qmul(chest, qaxis([1, 0, 0], ((c === 'G' ? 1 : -1) * v[4] * Math.PI) / 180)) : chest, c, [1, 0, 0]); E.manque['bras' + c] = 0;
      root = shoulder(g.u);
    } else {
      const t = target(M.bras.m, v, c, () => {
        if (!hq) return 0.035;
        const i = ix['wrist' + s], w = W[i]; G[i] = hq; W[i] = [0, 0, 0]; fingers(hq);
        const y = -lowestHand('main' + c, i, G, W); W[i] = w;
        return y;
      });
      put('clavicle' + s, chestB); put('shoulder01' + s, chestB); put('upperarm01' + s, chestB);
      root = W[ix['upperarm01' + s]];
      const pole = () => (M.pli ? pli(M.pli.bras, M.pli.k, chest, unit(sub(t.t, root))) : t.pole);
      for (let k = 0; k < 2; k++) root = shoulder(reach(root, t.t, o.a, o.b, pole(), 'bras' + c).u);
      // an arm that is a little short: the shoulder blade slides towards the hand, as when one pushes the floor away
      const far = sub(t.t, root), more = len(far) - (o.a + o.b) * 0.998;
      if (more > 0) {
        const d = mul(unit(far), Math.min(more, 0.045));
        for (const [n, k] of [['clavicle', 0.25], ['shoulder01', 0.7], ['upperarm01', 1]] as const) W[ix[n + s]] = add(W[ix[n + s]], mul(d, k));
        root = W[ix['upperarm01' + s]];
      }
      g = reach(root, t.t, o.a, o.b, pole(), 'bras' + c);
      if (hq) [g, hq] = aise(g, hq, unit(sub(t.t, root)), c, hand.m === 'abs:sol' ? flat : 0);
    }
    E.plans['bras' + c] = plan(g, o.a, o.b, chest);
    const lower = qmap(o.la, o.an, g.l, g.n), upper = qmap(o.ua, o.an, g.u, g.n), base = G[ix['shoulder01' + s]];
    const swung = qmul(qfromto(unit(rot(base, o.ua)), g.u), base);
    G[ix['upperarm01' + s]] = slerp(swung, upper, 0.45); put('upperarm02' + s, upper);
    G[ix['lowerarm01' + s]] = lower;
    const elbow = W[ix['lowerarm01' + s]] = mad(root, g.u, o.a);
    if (!hq && fin) hq = qmul(lower, fin.q);
    const libre = hq && !fin && M.pli?.bras.de && M.pli.bras.vers ? 1 - smooth(0.2, 0.9, flat) : 0; // on the way, a hand that is not laid on the floor turns with its joints
    if (libre) hq = slerp(hq!, qmul(lower, entreMains(M.pli!.bras.de!.q, M.pli!.bras.vers!.q, M.pli!.k, c)), libre);
    if (!hq) {
      const [turn, flex] = hand.v, medial = mul(g.n, sg), fold = cross(g.n, g.l);
      const pn = add(mul(medial, Math.cos(turn * RAD)), mul(fold, Math.sin(turn * RAD)));
      const f = add(mul(g.l, Math.cos(flex * RAD)), mul(pn, Math.sin(flex * RAD))), p2 = sub(mul(pn, Math.cos(flex * RAD)), mul(g.l, Math.sin(flex * RAD)));
      hq = qmap(o.f, o.palm, f, p2);
    }
    const tw = qtwist(qmul(hq, qinv(lower)), g.l);
    G[ix['lowerarm01' + s]] = qmul(slerp(Q1, tw, 0.25), lower);
    put('lowerarm02' + s, qmul(slerp(Q1, tw, 0.7), lower));
    G[ix['wrist' + s]] = hq; W[ix['wrist' + s]] = mad(elbow, g.l, o.b);
    fingers(hq);
  };

  /** A limb on its way between two descriptions: solve both, and turn every bone from one to the other. */
  const either = (what: 'bras' | 'jambe', c: Cote) => {
    const M = P[c], t = M.vers, go = what === 'bras' ? arm : leg, end = what === 'bras' ? 'main' : 'pied';
    const both = !!t && !!(t[what] || t[end]);
    go(c, both && M.pli ? { ...M, pli: { ...M.pli, k: t![what] ? 0 : M.pli.k } } : M);
    if (!both) return;
    if (M.pli) { // on the way: the hand or foot goes from one place to the other, the elbow or knee turns with it
      const a = bout(E, what, c), sa = E.manque[what + c] ?? 0, ea = what === 'bras' ? epaule(c) : undefined;
      go(c, { ...M, [what]: t[what] ?? M[what], [end]: t[end] ?? M[end], pli: { ...M.pli, k: t[what] ? 1 : M.pli.k } });
      const b = bout(E, what, c), sb = E.manque[what + c] ?? 0, { de = a, vers = b } = M.pli[what];
      // the road is the one between both ends of the way; what each description has moved since is added to it, so that it never takes the other way round
      const A = unit(de.d), B = unit(vers.d), turn = slerp(qfromto(A, unit(a.d)), qfromto(B, unit(b.d)), t.k);
      const road = (x: Q, y: Q, x0: Q, y0: Q, hand = false): Q => qmul(slerp(qmul(x, qinv(x0)), qmul(y, qinv(y0)), t.k), hand ? entreMains(x0, y0, t.k, c) : slerp(x0, y0, t.k));
      go(c, M, { d: mul(rot(turn, rot(slerp(Q1, qfromto(A, B), t.k), A)), mix(len(a.d), len(b.d), t.k)), q: road(a.q, b.q, de.q, vers.q, what === 'bras'), r: road(a.r, b.r, de.r, vers.r) }, ea && epaule(c).map((y, i) => ({ i: y.i, q: slerp(ea[i].q, y.q, t.k), p: lerp3(ea[i].p, y.p, t.k) })));
      E.manque[what + c] = Math.min(Math.abs(sa), Math.abs(sb));
      return;
    }
    const l = CHAINE[what][c], qa = l.map((i) => qmul(qinv(G[PARENT[i]]), G[i])), pa = l.map((i) => rot(qinv(G[PARENT[i]]), sub(W[i], W[PARENT[i]]))), short = E.manque[what + c] ?? 0;
    go(c, { ...M, [what]: t[what] ?? M[what], [end]: t[end] ?? M[end] });
    E.manque[what + c] = Math.min(Math.abs(short), Math.abs(E.manque[what + c] ?? 0));
    const qb = l.map((i) => qmul(qinv(G[PARENT[i]]), G[i])), pb = l.map((i) => rot(qinv(G[PARENT[i]]), sub(W[i], W[PARENT[i]])));
    l.forEach((i, n) => { G[i] = qmul(G[PARENT[i]], slerp(qa[n], qb[n], t.k)); W[i] = add(W[PARENT[i]], rot(G[PARENT[i]], lerp3(pa[n], pb[n], t.k))); });
  };

  // ---- place the body: the limbs given by angles move with it, the others are solved after
  const free = (m: Canal) => m.m === 'ang' || /:(bassin|buste|tete)$/.test(m.m);
  const moves = (c: Cote, w: 'bras' | 'jambe') => free(P[c][w]) && (!P[c].vers?.[w] || free(P[c].vers![w]!));
  const legs = (['G', 'D'] as Cote[]).filter((c) => moves(c, 'jambe')), arms = (['G', 'D'] as Cote[]).filter((c) => moves(c, 'bras'));
  for (const c of legs) either('jambe', c);
  for (const c of arms) either('bras', c);
  // the others, for now, follow the trunk: its skin is partly theirs, and the pose has no memory
  for (const c of ['G', 'D'] as Cote[]) {
    if (!legs.includes(c)) for (const i of CHAINE.jambe[c]) place(i, q0);
    if (!arms.includes(c)) for (const i of CHAINE.bras[c]) place(i, chestB);
  }
  const [, name, side] = /^([a-z]+)([GD]?)$/.exec(P.anc.m)!;
  const at = anchor(name, side as Cote | '', W, G);
  const [aa, ah, ad, floor] = P.anc.v, want = loc((side as Cote) || null, aa, ah, ad), move = sub(want, at);
  /** Lowest point of what carries the body: the knee or foot it is held by, or else the trunk and the thighs, or the legs when it stands on them.
   *  A limb that comes down beside what carries never lifts the whole body: it bends (see `auDessus`). */
  const limbs = /^(genou|cheville|balle)/.test(name), under = (thighs: boolean) => {
    let y = Infinity, l = Infinity;
    for (const k of contacts) {
      const c = k.part.slice(-1) as Cote, kind = /[GD]$/.test(k.part) ? k.part.slice(0, -1) : k.part;
      if (/cuisse|tibia|pied/.test(kind) && legs.includes(c) && (!limbs || !side || side === c)) l = Math.min(l, low(k, G, W));
      if (!limbs && (kind === 'tete' || kind === 'tronc' || (kind === 'cuisse' && (thighs || legs.includes(c))))) y = Math.min(y, low(k, G, W));
    }
    return limbs ? (l === Infinity ? at[1] : l) : l === Infinity ? y : mix(y, l, smooth(0.15, 0.3, y - l));
  };
  if (floor) move[1] = ah + floor * (at[1] - under(false)) - at[1];
  move[1] += hausse;
  const shift = (d: V3) => {
    for (let i = 0; i < N; i++) {
      const n = NOMS[i], c = n.endsWith('.L') ? 'G' : n.endsWith('.R') ? 'D' : null;
      if (!c || !/leg|foot|toes/.test(n) || legs.includes(c)) W[i] = add(W[i], d);
    }
  };
  shift(move);
  const after = (list: Cote[], m: (c: Cote) => string) => (['G', 'D'] as Cote[]).filter((c) => !list.includes(c)).sort((a, b) => +m(a).endsWith('2') - +m(b).endsWith('2'));
  const placed = after(legs, (k) => P[k].jambe.m), croise = placed.some((k) => P[k].vers?.jambe?.m.endsWith('2')); // each leg on the other, in turn
  for (let k = 0; ; k++) {
    for (const c of placed) either('jambe', c);
    if (croise) for (const c of placed) either('jambe', c);
    if (!floor || !placed.length || k === 3) break;
    // sitting or lying with the feet placed: the seat rests on the thighs too
    const y = under(true), d = -y * (y < 0 ? Math.min(1, floor * 4) : floor ** 8);
    if (Math.abs(d) < 0.001) break;
    shift([0, d, 0]);
  }
  for (const c of after(arms, (k) => (/main2$/.test(P[k].bras.m) ? '2' : ''))) either('bras', c);
  return E;
}

/** Where a limb of a solved body ends, seen from the trunk. */
export function bout(E: Etat, what: 'bras' | 'jambe', c: Cote): Fin {
  const { q: G, p: W } = E, j = (n: string) => ix[n + '.' + C[c]], arm = what === 'bras', o = limb[c];
  const [r, f, e, x] = arm ? [j('upperarm01'), j('lowerarm01'), j('wrist'), j('wrist')] : [j('upperleg01'), j('lowerleg01'), j('foot'), j('toes')], base = qmul(G[arm ? ix.spine01 : 0], qinv(BASE));
  const u = unit(sub(W[f], W[r])), l = unit(sub(W[e], W[f])), n = unit(Math.abs(dot(u, l)) > 0.9999 ? cross(rot(base, E.plans[what + c].p), l) : cross(u, l)); // same plane as in `reach`
  const low = arm ? qmap(o.la, o.an, l, n) : qmap(o.ll, o.ln, l, n);
  return { d: rot(qinv(base), sub(W[e], W[r])), q: qmul(qinv(low), G[e]), r: qmul(qinv(G[e]), G[x]) };
}

function anchor(name: string, c: Cote | '', W: V3[], G: Q[]): V3 {
  const j = (n: string): V3 => (c ? W[ix[n + '.' + C[c]]] : mul(add(W[ix[n + '.L']], W[ix[n + '.R']]), 0.5));
  switch (name) {
    case 'epaules': return add(W[ix.spine01], rot(G[ix.spine01], sub(SHOULDER, REST[ix.spine01])));
    case 'epaule': return j('upperarm01');
    case 'coude': return j('lowerarm01');
    case 'genoux': case 'genou': return j('lowerleg01');
    case 'chevilles': case 'cheville': return j('foot');
    case 'balles': case 'balle': return j('toes');
    default: return [0, 0, 0];
  }
}

/** How a hand holds: middle of the palm, axis of what it holds, direction of the fingers. */
export function prise(E: Etat, c: Cote): { p: V3; axe: V3; doigts: V3 } {
  const o = limb[c], i = ix['wrist.' + C[c]], q = E.q[i], f = rot(q, o.f);
  return { p: add(E.p[i], add(mul(f, 0.078), mul(rot(q, o.palm), 0.03))), axe: unit(rot(q, o.across)), doigts: f };
}

/** Height of the lowest contact point of a part, wherever its bones are. */
function low(k: Contacts, G: Q[], W: V3[]): number {
  let y = Infinity;
  for (let i = 0; i < k.p.length / 3; i++) {
    let h = 0;
    for (let j = i * 4; j < i * 4 + 4; j++) {
      const w = k.w[j]; if (!w) continue;
      const b = k.b[j], q = G[b], r = REST[b], x = k.p[i * 3] - r[0], u = k.p[i * 3 + 1] - r[1], z = k.p[i * 3 + 2] - r[2];
      // y of the rotated vector, plus the bone
      h += w * (W[b][1] + 2 * (q[0] * q[1] + q[3] * q[2]) * x + (1 - 2 * (q[0] * q[0] + q[2] * q[2])) * u + 2 * (q[1] * q[2] - q[3] * q[0]) * z);
    }
    if (h < y) y = h;
  }
  return y;
}
/** Same for a hand alone, whose wrist `i` is at the origin and whose fingers are placed. */
function lowestHand(part: string, i: number, G: Q[], W: V3[]): number {
  const k = contacts.find((c) => c.part === part); if (!k) return -0.035;
  let y = Infinity;
  for (let n = 0; n < k.p.length / 3; n++) {
    let h = 0, s = 0;
    for (let j = n * 4; j < n * 4 + 4; j++) if (k.w[j] && k.b[j] >= i && k.b[j] < i + 16) { const b = k.b[j]; s += k.w[j]; h += k.w[j] * (W[b][1] + rot(G[b], sub([k.p[n * 3], k.p[n * 3 + 1], k.p[n * 3 + 2]], REST[b]))[1]); }
    if (s > 0.7) y = Math.min(y, h / s);
  }
  return y;
}
/** Same for a foot alone, relative to its joint `i` turned by `q` (and the toes by `toe`). */
function lowest(part: string, i: number, q: Q, toe: Q): number {
  const k = contacts.find((c) => c.part === part);
  if (!k) return -0.07;
  const t = i + 1, o = rot(q, sub(REST[t], REST[i]));
  let y = Infinity;
  for (let n = 0; n < k.p.length / 3; n++) {
    const v: V3 = [k.p[n * 3], k.p[n * 3 + 1], k.p[n * 3 + 2]];
    let kt = 0, kf = 0;
    for (let j = n * 4; j < n * 4 + 4; j++) { if (k.b[j] === t) kt += k.w[j]; else if (k.b[j] === i) kf += k.w[j]; }
    if (kt + kf < 0.5) continue;
    let h = rot(q, sub(v, REST[i]))[1];
    if (kt) h = mix(h, o[1] + rot(toe, sub(v, REST[t]))[1], kt / (kt + kf));
    if (h < y) y = h;
  }
  return y;
}
/** Where the sample of the skin is, one point out of `step`: what the camera has to keep in view. */
export function peau(E: Etat, step = 1): number[] {
  const out: number[] = [];
  for (const k of contacts) for (let i = 0; i < k.p.length / 3; i += step) {
    let v: V3 = [0, 0, 0];
    for (let j = i * 4; j < i * 4 + 4; j++) if (k.w[j]) {
      const b = k.b[j], r = REST[b];
      v = mad(v, add(E.p[b], rot(E.q[b], [k.p[i * 3] - r[0], k.p[i * 3 + 1] - r[1], k.p[i * 3 + 2] - r[2]])), k.w[j]);
    }
    out.push(...v);
  }
  return out;
}
// the hair, from the joint of the head: left and right, top, back, front, below the ears
const CHEVEUX: V3[] = [[0.125, 0.085, -0.02], [-0.125, 0.085, -0.02], [0, 0.249, -0.02], [0.075, 0.19, -0.115], [-0.075, 0.19, -0.115], [0, 0.066, -0.178], [0, 0.16, 0.101], [0.092, -0.055, -0.076], [-0.092, -0.055, -0.076]];
/** What the camera keeps in view: the skin and the hair. */
export function silhouette(E: Etat): number[] {
  const out = peau(E, 3), i = NOMS.indexOf('head');
  for (const c of CHEVEUX) out.push(...add(E.p[i], rot(E.q[i], c)));
  return out;
}
/** How far the buttock comes out from under the thigh of a folded leg (m). */
const FESSE = 0.022;
/** The bone of the buttock: it turns half as much as the thigh, so that the skin behind the hip opens like a fan and stays round. */
function fesse({ q: G, p: W }: Etat, c: Cote): void {
  const s = '.' + C[c], i = ix['upperleg00' + s], o = unit(limb[c].ul), q = qmul(qinv(G[0]), G[ix['upperleg02' + s]]), u = rot(q, o), swing = qfromto(o, u);
  const demi = qmul(slerp(Q1, swing, 0.5), slerp(Q1, qmul(qinv(swing), q), 0.5)), sort = FESSE * smooth(0.5, 2.3, Math.acos(clamp(dot(o, u), -1, 1))) * smooth(0, 0.6, u[2] + Math.max(0, u[1]));
  G[i] = qmul(G[0], demi); W[i] = add(W[ix['upperleg01' + s]], rot(G[i], [0, -0.4 * sort, -0.92 * sort]));
}
/** What a soft hand or foot sinks into the mat (m). */
export const MOU = 0.006;
/** Bends a limb again so that it ends at `to`, its knee or elbow towards `p` (seen from the line of the limb). The hand or foot keeps its direction,
 *  or turns with the limb as `suit` goes from 0 to 1. */
export function replier(E: Etat, w: 'bras' | 'jambe', c: Cote, to: V3, p: V3, suit: number): void {
  const G = E.q, W = E.p, leg = w === 'jambe', s = '.' + C[c], o = limb[c], a = leg ? o.u : o.a, b = leg ? o.l : o.b;
  const r = ix[(leg ? 'upperleg01' : 'upperarm01') + s], j = ix[(leg ? 'lowerleg01' : 'lowerarm01') + s], e = ix[(leg ? 'foot' : 'wrist') + s], root = W[r];
  const u0 = unit(sub(W[j], root)), l0 = unit(sub(W[e], W[j])), ax = unit(sub(W[e], root)); let n0 = cross(mad(u0, ax, -dot(u0, ax)), ax);
  const d = sub(to, root), L = clamp(len(d), Math.abs(a - b) * 1.02, (a + b) * 0.99995), u = unit(d); if (len(n0) < 1e-4) n0 = cross(rot(qfromto(u, ax), p), ax); // a straight limb has no bend yet: the one it is given
  const k = (a * a + L * L - b * b) / (2 * a * L);
  const u1 = mad(mul(u, k), p, Math.sqrt(Math.max(0, 1 - k * k))), l1 = unit(sub(mul(u, L), mul(u1, a))), n1 = cross(p, u);
  // an arm that ends nearly straight has no side the elbow points to: it goes there without rolling, and the hand, which stays, does not twist it
  const plie = leg ? 1 : smooth(0.12, 0.6, Math.acos(clamp(dot(u1, l1), -1, 1))), tourne = (d0: V3, d1: V3) => { const n = perp(unit(n0), d0); return qmap(d0, n, d1, plie < 1 ? unit(lerp3(rot(qfromto(d0, d1), n), perp(n1, d1), plie)) : n1); };
  const upper = tourne(u0, u1), lower = tourne(l0, l1), bout = slerp(Q1, lower, suit), list = CHAINE[w][c];
  const local = list.map((i) => rot(qinv(G[PARENT[i]]), sub(W[i], W[PARENT[i]])));
  let pied = Q1;
  list.forEach((i, m) => {
    if (/upper(leg|arm)/.test(NOMS[i])) G[i] = qmul(upper, G[i]); else if (/lower/.test(NOMS[i])) G[i] = qmul(lower, G[i]);
    else if (leg) { // the foot stays as it is, as far as the ankle allows
      const d = qmul(bout, G[i]); if (i === e) { const r = qmul(qinv(G[j]), d); pied = qmul(qmul(G[j], ankle(r)), qinv(d)); }
      G[i] = qmul(pied, d);
    } else if (!/clavicle|shoulder/.test(NOMS[i])) G[i] = qmul(bout, G[i]);
    if (i !== r && !/clavicle|shoulder/.test(NOMS[i])) W[i] = add(W[PARENT[i]], rot(G[PARENT[i]], local[m]));
  });
  if (leg) fesse(E, c);
}
/** Height under which the middle of a knee, of an elbow is in the floor (one that lies on it is 15 mm higher: small things are left to the mat). */
const ARTICULATION = { jambe: 0.034, bras: 0.024 };
/** What would go through the floor by more than `marge` bends its limb: the hand or foot is brought back above it, the knee or elbow turns
 *  away around the line of the limb. On the way between two exercises (`passage`) the foot goes round by the side when it has no room under the hips. */
export function auDessus(E: Etat, marge = 0.001, passage = 1): void {
  const G = E.q, W = E.p;
  for (const c of ['G', 'D'] as Cote[]) for (const w of ['jambe', 'bras'] as const) for (let pass = 0, x = NaN; pass < 4; pass++) {
    const leg = w === 'jambe', s = '.' + C[c], o = limb[c], y = Math.min(...contacts.filter((k) => k.part === (leg ? 'tibia' : 'avantbras') + c || k.part === (leg ? 'pied' : 'main') + c).map((k) => low(k, G, W)));
    const r = ix[(leg ? 'upperleg01' : 'upperarm01') + s], j = ix[(leg ? 'lowerleg01' : 'lowerarm01') + s], e = ix[(leg ? 'foot' : 'wrist') + s], a = leg ? o.u : o.a, b = leg ? o.l : o.b;
    const joint = ARTICULATION[w], deep = Math.max(0, -y - (marge > 0.001 ? marge : 0)) * (leg && !pass ? 1 - smooth(0, 0.03, joint - W[j][1]) : 1); // the knee first: it often takes the shin with it
    if (y > -marge && W[j][1] > joint) continue;
    const root = W[r], u0 = unit(sub(W[j], root)), out = rot(G[leg ? 0 : ix.spine01], [c === 'G' ? 1 : -1, 0, 0]);
    const to: V3 = [W[e][0], W[e][1] + deep, W[e][2]], round = (passage * smooth(0.3, 0.8, Math.hypot(out[0], out[2])) * deep * deep) / (deep + 0.06); // lying on the side, the side is up: the foot just comes up
    to[0] += out[0] * round; to[2] += out[2] * round;
    const d = sub(to, root), L = clamp(len(d), Math.abs(a - b) * 1.02, (a + b) * 0.99995), u = unit(d), ax = unit(sub(W[e], root)), n0 = cross(mad(u0, ax, -dot(u0, ax)), ax);
    if (len(n0) < 1e-4) continue;
    let p = perp(rot(qfromto(ax, u), perp(u0, ax)), u);
    if (round) { // the knee leads the way: outwards, a little towards the head
      const head = rot(G[0], [0, 0.6, 0.4]), k = smooth(0.02, 0.2, round);
      p = perp(add(mul(p, 1 - k), mul([out[0] + head[0], 0.25, out[2] + head[2]], k)), u);
    }
    const k = (a * a + L * L - b * b) / (2 * a * L), rayon = a * Math.sqrt(Math.max(0, 1 - k * k)), flat = Math.sqrt(Math.max(0, 1 - u[1] * u[1]));
    if (rayon * flat > 0.004) { // the joint turns on a circle: how far from its lowest point it has to be
      const need = Math.acos(clamp((root[1] + u[1] * k * a - joint) / (rayon * flat), -1, 1)), up = perp(Y, u), beside = cross(u, up), side = dot(beside, out) < 0 ? mul(beside, -1) : beside;
      const at = Math.atan2(dot(p, side), -dot(p, up));
      if (Math.abs(at) < need) { // on the side where it already is, rather outwards; from one side to the other it passes quickly, without a jump
        if (Number.isNaN(x)) x = clamp((at + Math.min(0.4 * smooth(0, 0.35, need), need / 2)) / Math.min(0.25, need / 2), -1, 1);
        const lack = joint - (root[1] + u[1] * k * a - rayon * flat * Math.cos(at)), f = mix(at, need * x * (1.5 - 0.5 * x * x), smooth(0, 0.02, lack));
        p = unit(add(mul(up, -Math.cos(f)), mul(side, Math.sin(f))));
      }
    }
    replier(E, w, c, to, p, smooth(0.02, 0.1, deep));
  }
}
/** How deep the trunk and the legs go through the floor. */
export function dessous(E: Etat): number {
  let y = 0;
  for (const k of contacts) if (!/bras|main/.test(k.part)) y = Math.max(y, -low(k, E.q, E.p));
  return y;
}
/** Height of the lowest point of each part, for the checks. */
export const hauteurs = (E: Etat) => Object.fromEntries(contacts.map((k) => [k.part, low(k, E.q, E.p)]));
