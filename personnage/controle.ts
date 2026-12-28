// Checks a movement with numbers, along its whole cycle: floor, reach, joints, continuity.
import { add, cross, dot, len, mul, qinv, rot, sub, unit, type V3 } from './maths';
import { compiler, type Mouvement, poseVivante } from './mouvement';
import type { Cote } from './pose';
import { rencontre, tenir, volumes } from './chair';
import { Etat, hauteurs, NOMS, peau, REPOS } from './solveur';

const ix = (n: string) => NOMS.indexOf(n);
/** Remarks on a movement; empty when all is well. Lengths in millimetres, speed (`vite`) in metres per second; `s`: how long each phase lasts. */
export function controler(m: Mouvement, cote: Cote = 'D', s: number[] = [], o = { enfonce: 14, flotte: 6, manque: 14, vite: 1.5 }): string[] {
  const c = compiler(m, cote), E = new Etat(), out: string[] = [], worst = new Map<string, { v: number; at: string }>();
  const note = (k: string, v: number, at: string) => { const w = worst.get(k); if (!w || Math.abs(v) > Math.abs(w.v)) worst.set(k, { v, at }); };
  const PAS = 16;
  let last: number[][] | null = null;
  c.phases.forEach((f, i) => {
    for (let k = 0; k <= PAS; k++) {
      const at = `${f.id} ${(k / PAS).toFixed(2)}`;
      tenir(poseVivante(c, i, k / PAS), E);
      const h = hauteurs(E);
      for (const [part, y] of Object.entries(h)) if (y * 1000 < -o.enfonce) note(`${part} sinks`, y * 1000, at);
      const low = Math.min(...Object.values(h)) * 1000;
      if (low > o.flotte && !m.enlAir) note('body floats', low, at);
      for (const [l, d] of Object.entries(E.manque)) if (Math.abs(d) * 1000 > o.manque) note(`${l} short of its target`, d * 1000, at);
      for (const s of ['L', 'R']) { // joints
        const a = E.p[ix('upperarm01.' + s)], e = E.p[ix('lowerarm01.' + s)], w = E.p[ix('wrist.' + s)], hip = E.p[ix('upperleg01.' + s)], kn = E.p[ix('lowerleg01.' + s)], an = E.p[ix('foot.' + s)];
        const bend = (p: typeof a, q: typeof a, r: typeof a) => (Math.acos(Math.min(1, dot(unit(sub(q, p)), unit(sub(r, q))))) * 180) / Math.PI;
        if (bend(a, e, w) > 152) note(`elbow ${s} folded too far (deg)`, bend(a, e, w), at);
        if (bend(hip, kn, an) > 158) note(`knee ${s} folded too far (deg)`, bend(hip, kn, an), at);
      }
      if (last) for (const n of ['head', 'wrist.L', 'wrist.R', 'foot.L', 'foot.R', 'lowerleg01.L', 'lowerleg01.R', 'lowerarm01.L', 'lowerarm01.R', 'root']) {
        const d = len(sub(E.p[ix(n)], last[ix(n)] as [number, number, number])) * 1000;
        const v = (d * PAS) / 1000 / (s[i] ?? 3);
        if (k === 0 && d > 4) note(`${n} jumps`, d, at);
        if (k && v > o.vite * (m.enlAir || f.lie ? 3 : 1)) note(`${n} fast (cm/s)`, v * 100, at);
      }
      last = E.p.map((p) => [...p]);
    }
  });
  for (const [k, w] of worst) out.push(`${k}: ${w.v.toFixed(0)} (${w.at})`);
  return out;
}

// ---- could a person be there? weight, joints, limbs that cross
const MASSES: [string, string, number, number][] = [ // two joints, where between them, share of the weight
  ['head', 'head', 0, 0.08], ['spine01', 'spine03', 0.4, 0.25], ['root', 'spine03', 0.3, 0.24],
  ...['.L', '.R'].flatMap((s): [string, string, number, number][] => [['upperarm01' + s, 'lowerarm01' + s, 0.45, 0.028], ['lowerarm01' + s, 'wrist' + s, 0.6, 0.022], ['upperleg01' + s, 'lowerleg01' + s, 0.43, 0.1], ['lowerleg01' + s, 'foot' + s, 0.5, 0.061]]),
];
/** How far (m) the centre of the weight is outside what carries it: under zero, inside. */
export function desequilibre(E: Etat, haut = 0.03): number {
  let g: V3 = [0, 0, 0], sum = 0;
  for (const [a, b, k, m] of MASSES) { const A = E.p[ix(a)], B = E.p[ix(b)]; g = add(g, mul(add(mul(A, 1 - k), mul(B, k)), m)); sum += m; }
  g = mul(g, 1 / sum);
  const P: [number, number][] = [], l = peau(E);
  for (let i = 0; i < l.length; i += 3) if (l[i + 1] < haut) P.push([l[i] - g[0], l[i + 2] - g[2]]);
  if (!P.length) return 1;
  let worst = -Infinity; // the direction in which the support is the furthest behind
  for (let a = 0; a < 48; a++) { const c = Math.cos(a * Math.PI / 24), d = Math.sin(a * Math.PI / 24); worst = Math.max(worst, -Math.max(...P.map(([x, z]) => x * c + z * d))); }
  return worst;
}
const DEG = 180 / Math.PI;
/** Degrees beyond what the joints of a supple person allow, by joint; only those that are beyond. */
export function forces(E: Etat): Record<string, number> {
  const out: Record<string, number> = {}, over = (k: string, v: number, lo: number, hi: number) => { const d = Math.max(v - hi, lo - v); if (d > 0) out[k] = d; };
  const dir = (a: string, b: string) => unit(sub(E.p[ix(b)], E.p[ix(a)])), rest = (a: string, b: string) => unit(sub(REPOS[ix(b)], REPOS[ix(a)]));
  for (const s of ['.L', '.R']) {
    const o = s === '.L' ? 1 : -1, inv = qinv(E.q[0]), base = (v: V3) => rot(inv, v), n0 = s;
    // the rest pose looks along +z, its left is +x
    const u = base(dir('upperleg01' + s, 'lowerleg01' + s)), l = base(dir('lowerleg01' + s, 'foot' + s)), knee = Math.acos(Math.max(-1, Math.min(1, dot(u, l)))) * DEG;
    over('knee' + n0, knee, 0, 158);
    const flex = Math.atan2(u[2], -u[1]) * DEG, open = Math.asin(Math.max(-1, Math.min(1, u[0] * o))) * DEG;
    over('hip flexion' + n0, flex < -120 ? flex + 360 : flex, -28, 142); over('hip opening' + n0, open, -35, 78);
    if (knee > 25) { // turn of the thigh, read on the shin
      const f = unit(sub([0, 0, -1], mul(u, -u[2]))), g = unit(sub([0, 1, 0], mul(u, u[1]))), k = Math.min(1, Math.max(0, flex / 90)), ref = unit(add(mul(f, 1 - k), mul(mul(g, -1), k)));
      const w = unit(sub(l, mul(u, dot(l, u)))), turn = Math.atan2(dot(cross(ref, w), u), dot(ref, w)) * DEG * o; // + : the foot goes inwards, the thigh turns out
      over('hip turn' + n0, turn, -52, 128);
    }
    const a = dir('upperarm01' + s, 'lowerarm01' + s), b = dir('lowerarm01' + s, 'wrist' + s);
    over('elbow' + n0, Math.acos(Math.max(-1, Math.min(1, dot(a, b)))) * DEG, 0, 152);
    const c = rot(qinv(E.q[ix('spine01')]), a); // the arm behind the back
    if (c[2] < -0.5) over('shoulder back' + n0, Math.asin(-c[2]) * DEG, 0, 68);
    const w = Math.acos(Math.max(-1, Math.min(1, dot(b, rot(E.q[ix('wrist' + s)], rest('wrist' + s, 'finger3-1' + s)))))) * DEG;
    over('wrist' + n0, w, 0, 95);
    const f = rot(E.q[ix('foot' + s)], rest('foot' + s, 'toes' + s)), sh = dir('lowerleg01' + s, 'foot' + s), an = Math.acos(Math.max(-1, Math.min(1, dot(f, sh)))) * DEG;
    over('ankle' + n0, an, 5, 112);
  }
  const h = rot(qinv(E.q[ix('spine01')]), rot(E.q[ix('head')], [0, 0, 1])), up = rot(qinv(E.q[ix('spine01')]), rot(E.q[ix('head')], [0, 1, 0]));
  over('neck turn', Math.abs(Math.atan2(h[0], h[2])) * DEG, 0, 85); over('neck bend', Math.acos(Math.min(1, up[1])) * DEG, 0, 75);
  return out;
}
/** Parts that touch by nature: next to each other, or flesh against flesh in a fold. */
const VOISINS = /^(thigh|shin)(\.[LR])\|(shin|foot)\2$|^(arm|forearm)(\.[LR])\|(forearm|hand)\5$|^(belly|chest)\|arm|^(hips|belly|chest)\|(hips|belly|chest|head|thigh)/;
/** How deep (m) two parts of the body go into each other, by pair; only beyond what flesh gives. */
export function traverse(E: Etat, chair = 0.03): Record<string, number> {
  const out: Record<string, number> = {}, V = volumes(E);
  V.forEach((x, i) => { for (const y of V.slice(i + 1)) { const k = `${x.nom}|${y.nom}`; if (VOISINS.test(k)) continue; const { fond } = rencontre(x, y); if (fond > chair) out[k] = Math.max(out[k] ?? 0, fond); } });
  return out;
}
/** The arms alone: how deep they are in the legs, the trunk or each other, and where. */
export function brasDedans(E: Etat): { fond: number; ou: string } {
  const r = { fond: 0, ou: '' };
  for (const [k, v] of Object.entries(traverse(E, 0))) if (/arm|hand/.test(k) && !/head/.test(k) && v > r.fond) { r.fond = v; r.ou = k; }
  return r;
}
