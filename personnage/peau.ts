// The hands on the skin. The pieces of chair.ts are round, and thinner than the body: they keep the arms out of it, not the hands on it.
// Here a hand is measured against the skin itself, as it is in this pose: it comes out until it rests on it, and its fingers open over what they meet.
import { clamp, cross, dot, len, mad, mul, perp, type Q, qaxis, qmul, rot, smooth, sub, unit, type V3 } from './maths';
import type { Cote } from './pose';
import { type Contacts, type Etat, NOMS, REPOS, replier } from './solveur';

const ix = (n: string) => NOMS.indexOf(n), COTES = ['G', 'D'] as Cote[], S = { G: '.L', D: '.R' };
/** What gives when a hand rests on it (m): the palm and what is under it. */
const SOUPLE = 0.004;
/** How far around a point the skin counts (m), and how near it has to be to count alone. */
const LOIN = 0.065, PRES = 0.007;
/** How deep a point can be and still know by which side it leaves (m). Nearer the middle, it is left to chair.ts: it would change side all at once. */
const EPAIS: Record<string, number> = { tronc: 0.06, tete: 0.06, cuisse: 0.058, tibia: 0.042, pied: 0.03, bras: 0.036 };
/** How far a finger opens beyond the palm, how far the thumb goes (radians). */
const OUVRE = 0.4, POUCE = 0.6;
/** How many points of a hand are looked at. */
const POINTS = 80;

/** The points that mostly follow one bone: a ball holds them all in any pose. */
interface Amas { os: number; bras: Cote | ''; epais: number; c: V3; r: number; k: Contacts; l: number[] }
let amas: Amas[] = [];
interface Main { k: Contacts; n: number; /** the finger of each point, 0 for the palm */ doigt: number[] }
let mains: Partial<Record<Cote, Main>> = {};
const principal = (k: Contacts, i: number) => { let b = i * 4; for (let j = b + 1; j < i * 4 + 4; j++) if (k.w[j] > k.w[b]) b = j; return k.b[b]; };
/** The sample of the skin, with its normals (see corps.ts). */
export function poserPeau(peau: Contacts[]): void {
  mains = {}; amas = [];
  for (const k of peau) {
    const [, quoi, c] = /^([a-z]+)([GD]?)$/.exec(k.part)! as unknown as [string, string, Cote | ''], n = k.p.length / 3;
    if (quoi === 'main') mains[c as Cote] = { k, n: Math.min(n, POINTS), doigt: Array.from({ length: n }, (_, i) => Number(/^finger(\d)/.exec(NOMS[principal(k, i)])?.[1] ?? 0)) };
    if (!EPAIS[quoi]) continue; // hands and forearms that hold each other are crossed on purpose: the pose says how
    const par = new Map<number, number[]>(); for (let i = 0; i < n; i++) { const o = principal(k, i); par.set(o, [...(par.get(o) ?? []), i]); }
    for (const [o, l] of par) {
      const pts = l.map((i): V3 => sub([k.p[i * 3], k.p[i * 3 + 1], k.p[i * 3 + 2]], REPOS[o])), m = mul(pts.reduce(add3), 1 / l.length);
      amas.push({ os: o, bras: quoi === 'bras' ? c : '', epais: EPAIS[quoi], c: m, r: Math.max(...pts.map((p) => len(sub(p, m)))) + 0.03, k, l });
    }
  }
}
function add3(a: V3, b: V3): V3 { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }

/** Each bone as nine numbers and its place: the points that follow it are then quick to find. */
const M = new Float64Array(NOMS.length * 12);
function tourne(E: Etat, i: number): void {
  const [x, y, z, w] = E.q[i], p = E.p[i], r = REPOS[i], o = i * 12;
  M[o] = 1 - 2 * (y * y + z * z); M[o + 1] = 2 * (x * y - z * w); M[o + 2] = 2 * (x * z + y * w); M[o + 3] = 2 * (x * y + z * w); M[o + 4] = 1 - 2 * (x * x + z * z); M[o + 5] = 2 * (y * z - x * w);
  M[o + 6] = 2 * (x * z - y * w); M[o + 7] = 2 * (y * z + x * w); M[o + 8] = 1 - 2 * (x * x + y * y);
  for (let j = 0; j < 3; j++) M[o + 9 + j] = p[j] - M[o + j * 3] * r[0] - M[o + j * 3 + 1] * r[1] - M[o + j * 3 + 2] * r[2];
}
/** Place and normal of a point of the skin. */
function peauDe(k: Contacts, i: number, o: Float64Array, at: number): void {
  const px = k.p[i * 3], py = k.p[i * 3 + 1], pz = k.p[i * 3 + 2], nx = k.n![i * 3], ny = k.n![i * 3 + 1], nz = k.n![i * 3 + 2];
  let x = 0, y = 0, z = 0, u = 0, v = 0, w = 0;
  for (let j = i * 4; j < i * 4 + 4; j++) {
    const f = k.w[j], m = k.b[j] * 12; if (!f) continue;
    x += f * (M[m] * px + M[m + 1] * py + M[m + 2] * pz + M[m + 9]); y += f * (M[m + 3] * px + M[m + 4] * py + M[m + 5] * pz + M[m + 10]); z += f * (M[m + 6] * px + M[m + 7] * py + M[m + 8] * pz + M[m + 11]);
    u += f * (M[m] * nx + M[m + 1] * ny + M[m + 2] * nz); v += f * (M[m + 3] * nx + M[m + 4] * ny + M[m + 5] * nz); w += f * (M[m + 6] * nx + M[m + 7] * ny + M[m + 8] * nz);
  }
  const l = Math.sqrt(u * u + v * v + w * w) || 1; o[at] = x; o[at + 1] = y; o[at + 2] = z; o[at + 3] = u / l; o[at + 4] = v / l; o[at + 5] = w / l;
}

/** One hand while it is brought out: the skin around it (place, normal, on the other arm or not, `EPAIS`), then its own points. */
interface Vue { c: Cote; m: Main; n: number; autour: Float64Array; pts: Point[]; pouce: number }
interface Point { i: number; doigt: number; p: V3; n: V3; /** how deep, as last read: negative outside */ fond: number; /** how much it counts, from where it was at first */ poids: number; autre: number }
const PLACE = { G: new Float64Array(1300 * 8), D: new Float64Array(1300 * 8) }, un = new Float64Array(6);
/** What is around a hand, or null when there is nothing. */
function regarder(E: Etat, c: Cote): Vue | null {
  const m = mains[c]; if (!m) return null;
  const w = ix('wrist' + S[c]), autour = PLACE[c], [x0, y0, z0] = add3(E.p[w], rot(E.q[w], mul(REPERE[c].f, 0.08))), R = 0.13 + LOIN; let n = 0;
  for (const a of amas) {
    if (a.bras === c) continue;
    const b = a.os * 12, d = E.p[a.os], x = d[0] + M[b] * a.c[0] + M[b + 1] * a.c[1] + M[b + 2] * a.c[2] - x0, y = d[1] + M[b + 3] * a.c[0] + M[b + 4] * a.c[1] + M[b + 5] * a.c[2] - y0, z = d[2] + M[b + 6] * a.c[0] + M[b + 7] * a.c[1] + M[b + 8] * a.c[2] - z0;
    if (x * x + y * y + z * z > (a.r + R) ** 2) continue;
    for (const i of a.l) {
      const o = n * 8; peauDe(a.k, i, autour, o);
      if ((autour[o] - x0) ** 2 + (autour[o + 1] - y0) ** 2 + (autour[o + 2] - z0) ** 2 < R * R) { autour[o + 6] = a.bras ? 1 : 0; autour[o + 7] = a.epais; n++; }
    }
  }
  return n ? { c, m, n, autour, pts: [], pouce: 0 } : null;
}
/** Where the points of the hand (or of its fingers only) are now, and how deep. The surface goes through the points of the skin, the nearer the more. */
function lire(E: Etat, v: Vue, paume = true): boolean {
  const { c, m, autour } = v, premier = !v.pts.length; let touche = false;
  for (const i of BRAS[c]) tourne(E, i);
  if (premier) for (let i = 0; i < m.n; i++) if (paume || m.doigt[i]) v.pts.push({ i, doigt: m.doigt[i], p: [0, 0, 0], n: [0, 0, 0], fond: 0, poids: 1, autre: 0 });
  for (const q of v.pts) {
    if (q.fond < -0.025) continue; // far outside: it does not come back
    peauDe(m.k, q.i, un, 0); const [x, y, z] = un; let s = 0, f = 0, u = 0, h = 0, w = 0, a = 0, e = 0;
    for (let i = 0; i < v.n * 8; i += 8) {
      const dx = x - autour[i], dy = y - autour[i + 1], dz = z - autour[i + 2], d = dx * dx + dy * dy + dz * dz; if (d > LOIN * LOIN) continue;
      const loin = 1 - d / (LOIN * LOIN), g = d + PRES * PRES, k = (loin * loin) / (g * g), nx = autour[i + 3], ny = autour[i + 4], nz = autour[i + 5];
      s += k; f += k * (dx * nx + dy * ny + dz * nz); u += k * nx; h += k * ny; w += k * nz; a += k * autour[i + 6]; e += k * autour[i + 7];
    }
    if (!s) { q.fond = premier ? -1 : 0; continue; }
    q.p = [x, y, z]; q.n = unit([u, h, w]); q.fond = -f / s - SOUPLE; q.autre = a / s; if (premier) q.poids = 1 - smooth(0.6, 1, (-f / e));
    if (q.fond > 0) touche = true;
  }
  return touche;
}

const REPERE = { G: repere('G'), D: repere('D') };
/** The hand at rest: towards the fingers, across them, out of the palm. */
function repere(c: Cote) {
  const r = (n: string) => REPOS[ix(n + S[c])], f = unit(sub(r('finger3-1'), r('wrist'))), travers = perp(unit(sub(r('finger2-1'), r('finger5-1'))), f);
  return { f, travers, paume: mul(cross(travers, f), c === 'G' ? -1 : 1) };
}
const doigt = (c: Cote) => [1, 2, 3, 4, 5].map((f) => [1, 2, 3].map((j) => ix(`finger${f}-${j}${S[c]}`))), DOIGTS = { G: doigt('G'), D: doigt('D') };
const bras = (c: Cote) => NOMS.flatMap((n, i) => (n.endsWith(S[c]) && !/leg|foot|toes/.test(n) ? [i] : [])), BRAS = { G: bras('G'), D: bras('D') };
/** Opens the fingers that are under the skin, each around its first joint. What it does not bring out is left to the hand. */
function ouvrir(E: Etat, v: Vue): void {
  const w = E.q[ix('wrist' + S[v.c])], r = REPERE[v.c], f0 = rot(w, r.f), dos = mul(rot(w, r.paume), -1), ouvre = unit(cross(f0, dos));
  for (let f = 1; f < 6; f++) {
    const pts = v.pts.filter((q) => q.doigt === f && q.fond > 0); if (!pts.length) continue;
    const l = DOIGTS[v.c][f - 1], J = E.p[l[0]]; let axe = ouvre, a = 0, s = 1e-3;
    if (f === 1) { // the thumb goes any way
      let t: V3 = [0, 0, 0]; for (const q of pts) { const k = sub(q.p, J); t = mad(t, cross(k, q.n), q.fond * q.poids); s += dot(k, k); }
      axe = unit(t); a = Math.min(len(t) / s, POUCE - v.pouce); v.pouce += a;
    } else { // the others only open: closing would pinch what is there
      for (const q of pts) { const k = dot(cross(axe, sub(q.p, J)), q.n); a += k * q.fond * q.poids; s += k * k; }
      const d = unit(sub(E.p[l[1]], J)); a = clamp(a / s, 0, Math.max(0, OUVRE - Math.atan2(dot(d, dos), dot(d, f0))));
    }
    if (a < 1e-4) continue;
    const t: Q = qaxis(axe, a); for (const q of pts) q.fond -= a * dot(cross(axe, sub(q.p, J)), q.n);
    for (const i of l) { E.p[i] = add3(J, rot(t, sub(E.p[i], J))); E.q[i] = qmul(t, E.q[i]); }
  }
}
/** Brings the hands out of the body: `force` says how free each one is, 0 when it is laid on the floor. The fingers are left as they were (see `doigts`). */
export function affleurer(E: Etat, force: number[]): void {
  for (let i = 0; i < NOMS.length; i++) tourne(E, i);
  const vues = COTES.map((c, n) => (force[n] > 0.001 ? regarder(E, c) : null)), avant = COTES.map((c) => DOIGTS[c].map((l) => l.map((i) => E.q[i])));
  vues.forEach((v, n) => {
    if (!v) return;
    const { c } = v, R = E.p[ix('upperarm01' + S[c])], j = ix('lowerarm01' + S[c]), e = ix('wrist' + S[c]);
    for (let pass = 0; pass < 5 && lire(E, v); pass++) {
      ouvrir(E, v);
      let d: V3 = [0, 0, 0], a = 0, b = 0, o = 0;
      for (const q of v.pts) if (q.fond > 0) { const k = q.fond * q.fond * q.poids; d = mad(d, q.n, k); a += k * q.fond * q.poids; b += k; o += k * q.autre; }
      const pousse = b && (a / b) * 1.2 * (1 - 0.5 * force[1 - n] * (o / b)) * force[n]; // the other arm does its half
      if (pousse < 3e-4) break;
      // an almost straight arm goes round the shoulder: a few mm shorter or longer, it would throw its elbow out or in all at once
      const a0 = unit(sub(E.p[e], R)), coude = sub(E.p[j], R), long = dot(unit(d), a0) * (1 - smooth(0.025, 0.06, len(mad(coude, a0, -dot(coude, a0)))));
      const main = mad(E.p[e], mad(unit(d), a0, -long), pousse), p = perp(coude, unit(sub(main, R)));
      if (Number.isFinite(p[0])) replier(E, 'bras', c, main, p, 0);
    }
    DOIGTS[c].forEach((l, f) => l.forEach((i, k) => { E.q[i] = avant[n][f][k]; if (k) E.p[i] = add3(E.p[l[k - 1]], rot(E.q[l[k - 1]], sub(REPOS[i], REPOS[l[k - 1]]))); }));
  });
}
/** Opens the fingers over what they meet. */
export function doigts(E: Etat, force: number[]): void {
  for (let i = 0; i < NOMS.length; i++) tourne(E, i);
  COTES.forEach((c, n) => { const v = force[n] > 0.001 ? regarder(E, c) : null; if (v) for (let pass = 0; pass < 2 && lire(E, v, false); pass++) { if (!pass && force[n] < 1) for (const q of v.pts) q.poids *= force[n]; ouvrir(E, v); } });
}
