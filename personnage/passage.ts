// From one exercise to the next: how a person really gets up, lies down, sits or turns over.
// The seven positions are linked by a few known ways; the path is the shortest chain of them.
import { bassin, type Cle, entre, fixer, type Position } from './mouvement';
import { COTE, DOS, HANCHES, MAIN_PLATE, QUATRE_PATTES, DESSUS_DU_PIED, TAILLEUR, VENTRE, ASSIS, DEBOUT } from './mouvements/bases';
import { type Canal, type Cote, miroir, normaliser, type PoseDef, type PoseN, varier as v } from './pose';
import type { Bras, Fin, Jambe, Plan } from './pose';
import { bout, dessous, Etat, hauteurs, MOU, NOMS, plier, resoudre } from './solveur';
import { type Charge, type Detour, detour, DROIT, rencontre, resoudrePassage, type Sol, volumes } from './chair';
import { add, clamp, dot, lerp3, mix, mul, qinv, rot, smooth, sub, type V3 } from './maths';

const NOEUD: Record<Position, PoseDef> = { debout: DEBOUT, 'quatre-pattes': QUATRE_PATTES, ventre: VENTRE, cote: COTE, dos: DOS, assis: ASSIS, tailleur: TAILLEUR };

const sol = (a: number, d: number, versCoude: Bras['versCoude'] = [-1, 0.1, 0.6]): Bras => ({ main: [a, null, d], versCoude, ...MAIN_PLATE });
const pied = (a: number, d: number, pitch = 0): Jambe => ({ cheville: [a, null, d], pied: pitch, versGenou: [1, 0.3, 0.1] });

const TALONS: Jambe = { cheville: [-0.6, null, 0.09], ...DESSUS_DU_PIED, versGenou: [1, -1, 0] };
const SUR_CUISSE: Bras = { main: [0.07, -0.27, 0.0], sur: 'cuisse', versCoude: [-1, 0.2, 0.6], doigts: [0.35, -1, -0.2], versPaume: [-1, -0.2, 0], poing: 0.15 };
const MAINS_QP = sol(0.23, 0.16, [-1, 0, 0.7]);
const DEVANT: Bras = { lev: 78, plan: 8, coude: 14, paume: -30 };

// a step back, down on that knee, the other knee, then the hands
const poidsG: PoseDef = { en: [-0.02, 0.81, -0.055], pel: 5, buste: 6, tete: 12, bras: { lev: 12, plan: 40, coude: 16 }, jambeG: pied(0, 0.09), jambeD: { cheville: [-0.24, 0.14, 0.09], pied: 38, versGenou: [1, 0, 0] } };
const fenteHaute: PoseDef = { en: [-0.19, 0.67, -0.02], pel: 9, buste: 14, tete: 16, brasG: { lev: 26, plan: 10, coude: 30 }, brasD: { lev: 12, plan: 60, coude: 22 }, jambeG: pied(0, 0.09), jambeD: { balle: [-0.54, null, 0.09], pied: 52, solOrteils: 0, versGenou: [1, -0.3, 0] } };
const genouPose: PoseDef = { en: [-0.2, 0.425, 0.01], pel: 8, buste: 14, tete: 14, brasG: SUR_CUISSE, brasD: { lev: 14, plan: 40, coude: 22 }, jambeG: pied(0, 0.09), jambeD: { balle: [-0.55, null, 0.09], pied: 80, solOrteils: 0, versGenou: [1, -1, 0] } };
const passeGenou: PoseDef = { en: [-0.21, 0.425, 0.075], pel: 6, buste: 10, tete: 12, incl: 4, bras: { lev: 24, plan: 30, coude: 30 }, jambeG: { cheville: [-0.27, 0.15, 0.09], pied: 70, versGenou: [1, 0, 0.1] }, jambeD: TALONS };
const deuxGenoux: PoseDef = { en: [-0.23, 0.422, 0], pel: 16, buste: 20, tete: 20, bras: { lev: 38, plan: 12, coude: 26, paume: -10 }, jambes: TALONS };
const pencheGenoux: PoseDef = { en: [-0.34, 0.385, 0], pel: 60, buste: 62, tete: 54, bras: { lev: 88, plan: 6, coude: 14, paume: -40 }, jambes: TALONS };
const mainsPosees: PoseDef = { en: [-0.31, 0.4, 0], pel: 77, buste: 76, tete: 68, bras: sol(0.23, 0.16, [-1, 0, 0.7]), jambes: TALONS };

// down into a squat, a hand on the floor beside, the seat, then the feet move away
const ecartes = (a: number): Jambe => ({ ...pied(a, 0.115), ouv: 18, versGenou: [1, 0.4, 0.5] });
/** The knees stay between the arms. */
const serres: Jambe = { ...ecartes(0), versGenou: [1, 0.7, 0.2] };
const COTE_D = (x = -0.29): Bras => ({ main: [x, null, 0.35], versCoude: [-0.6, 0.1, 1], doigts: [0.55, 0, 1], versPaume: [0, -1, 0], plat: 1, poing: 0 });
/** The other arm, held out in front for balance: well above the floor, the trunk leaning by `buste`. */
const balance = (buste: number): Bras => ({ lev: 62 + buste, plan: 10, coude: 16, paume: 4 });
const demiSquat: PoseDef = { en: [-0.2, 0.58, 0], pel: 36, buste: 38, tete: 24, bras: DEVANT, jambes: ecartes(0) };
const accroupi: PoseDef = { en: [-0.23, 0.3, 0], pel: 46, buste: 50, tete: 34, rot: 6, brasG: balance(50), brasD: { lev: 56, plan: 60, coude: 10, paume: -60 }, jambes: ecartes(0) };
const mainCote: PoseDef = { en: [-0.26, 0.19, 0.03], pel: 34, buste: 40, tete: 26, rot: 20, incl: 17, brasG: balance(40), brasD: COTE_D(), jambes: serres };
const assisSerre: PoseDef = { en: [-0.31, null, 0], pel: 0, buste: 16, tete: 8, rot: 10, incl: 8, brasG: balance(16), brasD: COTE_D(), jambes: serres };
const piedsLoin: PoseDef = { en: [-0.25, null, 0], pel: -8, buste: 6, tete: 2, rot: 4, incl: 2, brasG: { lev: 48, plan: 14, coude: 30, paume: -20 }, brasD: COTE_D(), jambes: { ...pied(0.25, 0.1), versGenou: [0.5, 1, 0.15] } };

// from hands and knees: one foot, then the other, comes between the hands
const appuiQP: PoseDef = { en: [-0.2, 0.42, 0], pel: 84, buste: 81, tete: 80, bras: QUATRE_PATTES.bras, jambes: TALONS };
const passeG: PoseDef = { en: [-0.2, 0.42, 0.045], pel: 86, buste: 83, tete: 76, bras: sol(0.23, 0.16, [-1, 0, 0.7]), jambeD: TALONS, jambeG: { cheville: [-0.3, 0.16, 0.12], versGenou: [1, 0, 0.6], pied: 60, ouv: 5 } };
const pasG: PoseDef = { en: [-0.2, 0.425, 0.03], pel: 87, buste: 84, tete: 74, bras: sol(0.23, 0.16, [-1, 0, 0.7]), jambeD: { cheville: [-0.6, null, 0.09], ...DESSUS_DU_PIED, versGenou: [1, -1, 0] }, jambeG: { ...ecartes(-0.02), versGenou: [1, 0.3, 0.9] } };
const surPieds: PoseDef = { en: [-0.24, 0.42, 0], pel: 84, buste: 80, tete: 66, bras: sol(0.23, 0.16, [-1, 0, 0.7]), jambes: { ...ecartes(-0.02), versGenou: [1, 0.3, 0.9] } };
/** The right hand goes over the knee, not through it. */
const mainPasse: PoseDef = { en: [-0.24, 0.35, 0], pel: 70, buste: 70, tete: 56, rot: 8, incl: 4, brasG: sol(0.23, 0.16, [-1, 0, 0.7]), brasD: { lev: 74, plan: 78, coude: 14, paume: -60 }, jambeG: ecartes(-0.02), jambeD: { ...ecartes(-0.02), versGenou: [1, 0.4, 0.5] } };
const mainRecule: PoseDef = { en: [-0.26, 0.21, 0.03], pel: 46, buste: 50, tete: 38, rot: 20, incl: 14, brasG: sol(0.23, 0.16, [-1, 0, 0.7]), brasD: { ...COTE_D(), main: [-0.29, null, 0.38] }, jambeG: ecartes(-0.02), jambeD: { ...ecartes(-0.02), versGenou: [1, 0.7, 0.2] } };

// down on the belly
const allonge1 = v(QUATRE_PATTES, { en: [-0.36, null, 0], pel: 68, buste: 68, tete: 66, bras: sol(0.3, 0.2, [-0.9, 0.2, 0.6]), jambes: { lev: 12, genou: 42, pointe: 40 } });
const allonge2 = v(allonge1, { en: [-0.42, null, 0], pel: 84, buste: 82, tete: 78, jambes: { lev: 0, genou: 24, pointe: 45 } });

// down on the left hip, then on the side
const versHanche: PoseDef = { en: [-0.19, null, -0.09], pel: 82, roul: 20, buste: 74, tete: 66, brasG: sol(0.24, 0.2, [-1, 0, 0.7]), brasD: sol(0.23, 0.15, [-1, 0, 0.7]), jambes: { lev: 85, plan: 0, genou: 92, pointe: 60 } };
const hanche: PoseDef = { en: [-0.13, null, -0.19], pel: 80, roul: 50, rot: -16, buste: 65, tete: 58, brasG: sol(0.28, 0.28, [-0.8, 0, 0.8]), brasD: sol(0.27, 0.06, [-0.6, 0.3, 0.8]), jambes: { lev: 74, plan: 0, genou: 90, pointe: 40 } };
const glisse: PoseDef = { en: [-0.07, null, -0.14], pel: 82, roul: 64, rot: -8, buste: 66, tete: 62, brasG: { main: [0.52, null, 0.1], versCoude: [-0.5, -1, 0.1], doigts: [1, 0, -0.1], versPaume: [0, -1, 0], plat: 1, poing: 0 }, brasD: sol(0.3, 0.12, [-0.5, 0.5, 0.7]), jambes: { lev: 62, plan: 0, genou: 90, pointe: 30 } };
/** The arm that was under the head slides on the floor, long, to the front of the face. Nearer, its elbow would have no room but in the floor or in the head. */
const surCote: PoseDef = { en: [-0.03, null, -0.07], pel: 88, roul: 77, buste: 82, tete: 80, brasG: { main: [0.94, null, 0.2], versCoude: [-0.3, 0.2, 1], doigts: [1, 0, -0.2], versPaume: [0, -1, 0], plat: 1, poing: 0 }, brasD: sol(0.29, 0.22, [0.2, 1, 0.6]), jambes: { lev: 50, plan: 0, genou: 91, pointe: 20 } };

// rolling over
const bascule: PoseDef = { en: [-0.03, null, 0], pel: 90, roul: 42, buste: 88, tete: 84, brasG: { lev: 166, plan: 24, coude: 14, paume: 0, poing: 0.1 }, brasD: sol(0.3, 0.29, [0, 1, 0.6]), jambeG: { lev: 6, plan: 0, genou: 12, pointe: 30 }, jambeD: { lev: 26, plan: 10, genou: 52, pointe: 25 } };
const surFlanc: PoseDef = v(COTE, { en: [-0.02, null, 0], jambes: { lev: 44, plan: 0, genou: 84, pointe: 15 }, brasG: { lev: 104, plan: 2, coude: 18, paume: 0, poing: 0.1 }, brasD: { lev: 58, plan: 14, coude: 40, paume: 0, poing: 0.15 } });
const versDos: PoseDef = v(surFlanc, { en: [-0.06, null, 0], roul: 136, pel: 90, buste: 86, tete: 82, tincl: 0, jambes: { lev: 48, plan: 0, genou: 90, pointe: 10 }, brasG: { lev: 74, plan: 14, coude: 18, paume: 0 }, brasD: { lev: 42, plan: 30, coude: 40, paume: 0 } });

// sitting up, one vertebra at a time
const releve1 = v(DOS, { buste: -58, tete: -26, bras: { lev: 40, plan: 4, coude: 8, paume: 0, poing: 0.06 } });
const releve2 = v(DOS, { en: [0.0, null, 0], pel: -46, buste: 0, tete: 18, bras: { lev: 74, plan: 4, coude: 8, paume: 0, poing: 0.06 }, jambes: { cheville: [0.47, null, 0.1], versGenou: [0.3, 1, 0], pied: 0 } });

// crossing the legs, one after the other, leaning on a hand
const croise1: PoseDef = { en: [-0.22, null, 0], pel: -6, buste: 6, tete: 4, rot: 6, incl: 4, brasG: { lev: 44, plan: 40, coude: 30, paume: -30 }, brasD: COTE_D(), jambeD: { cheville: [0.12, 0.1, 0.0], versGenou: [0.55, 0.5, 1], pied: 12, ouv: -40, tranche: 40 }, jambeG: { cheville: [0.34, null, 0.12], versGenou: [0.4, 0.8, 0.6], pied: 0 } };

/** Half-way between two poses on one foot, the trunk bent: both feet down, half risen. */
const DEMI_PENCHE: PoseDef = { en: [-0.09, 0.79, 0], pel: 42, buste: 40, tete: 30, bras: { lev: 34, plan: 62, coude: 18, paume: 20 }, jambes: pied(0, 0.09) };
/** A known way: seconds, and the poses met on it (in the order of the name). */
export const VOIES: [Position, Position, number, Cle[]][] = [
  ['debout', 'quatre-pattes', 7, [[0.11, poidsG], [0.24, fenteHaute], [0.41, genouPose], [0.52, passeGenou], [0.64, deuxGenoux], [0.79, pencheGenoux], [0.89, mainsPosees]]],
  ['debout', 'assis', 6.5, [[0.19, demiSquat], [0.35, accroupi], [0.49, mainCote], [0.65, assisSerre], [0.83, piedsLoin]]],
  ['debout', 'tailleur', 7, [[0.18, demiSquat], [0.33, accroupi], [0.46, mainCote], [0.6, assisSerre], [0.81, croise1]]],
  ['quatre-pattes', 'assis', 6.5, [[0.05, appuiQP], [0.13, passeG], [0.22, pasG], [0.35, surPieds], [0.45, mainPasse], [0.55, mainRecule], [0.69, assisSerre], [0.84, piedsLoin]]], // before « ventre »: preferred when both are as long
  ['quatre-pattes', 'ventre', 4, [[0.36, allonge1], [0.68, allonge2]]],
  ['quatre-pattes', 'tailleur', 7, [[0.05, appuiQP], [0.12, passeG], [0.2, pasG], [0.32, surPieds], [0.41, mainPasse], [0.5, mainRecule], [0.63, assisSerre], [0.82, croise1]]],
  ['quatre-pattes', 'cote', 5.5, [[0.2, versHanche], [0.4, hanche], [0.6, glisse], [0.79, surCote]]],
  ['ventre', 'cote', 4, [[0.42, bascule], [0.76, surCote]]],
  ['ventre', 'dos', 6, [[0.26, bascule], [0.54, surFlanc], [0.78, versDos]]],
  ['cote', 'dos', 5, [[0.2, surCote], [0.42, surFlanc], [0.68, versDos]]],
  ['dos', 'assis', 4, [[0.34, releve1], [0.68, releve2]]],
  ['assis', 'tailleur', 3, [[0.5, croise1]]],
];

/** From one side to the other, over the back. */
export const RETOURNER: Cle[] = [[0.17, surCote], [0.3, surFlanc], [0.41, versDos], [0.5, v(DOS, { en: [0, null, 0], jambes: { lev: 62, plan: 0, genou: 96, pointe: 10 }, bras: { lev: 56, plan: 20, coude: 50, paume: 0, poing: 0.12 } })], [0.59, miroir(versDos)], [0.7, miroir(surFlanc)], [0.83, miroir(surCote)]];

interface Troncon { s: number; cles: Cle[]; vers: Position }
const LIENS = {} as Record<Position, Troncon[]>;
for (const [a, b, s, cles] of VOIES) {
  (LIENS[a] ??= []).push({ s, cles, vers: b });
  (LIENS[b] ??= []).push({ s, cles: cles.map(([u, p]): Cle => [1 - u, p]).reverse(), vers: a });
}
/** The shortest chain of ways between two positions. */
function chaine(a: Position, b: Position): Troncon[] {
  let best: Troncon[] = [], cost = Infinity;
  const go = (at: Position, done: Troncon[], s: number, seen: Position[]) => {
    if (s >= cost) return;
    if (at === b) { best = done; cost = s; return; }
    for (const t of LIENS[at]) if (!seen.includes(t.vers)) go(t.vers, [...done, t], s + t.s, [...seen, at]);
  };
  go(a, [], 0, []);
  return best;
}

// ---- the same pose, said otherwise
const wrap = (x: number) => x - 360 * Math.round(x / 360);
/** Turned round on the mat: seen from the other side, it is the same image. */
function demiTour(p: PoseN): PoseN { return { ...p, tronc: [p.tronc[0] + 180, ...p.tronc.slice(1)] }; }
/** On the back with the head on one side is face down with the head on that side, rolled by half a turn. */
function autrement(p: PoseN): PoseN {
  const t = p.tronc, opp = (c: Canal, i: number[]): Canal => (c.m.endsWith(':sol') || i.length === 2 ? { m: c.m, v: c.v.map((x, k) => (i.includes(k) ? -x : x)) } : c);
  const side = (c: Cote) => ({ ...p[c], jambe: opp(p[c].jambe, [0, 2, 4, 6]), bras: opp(p[c].bras, [0, 2, 4, 6]), main: opp(p[c].main, [0, 2, 3, 5]), pied: p[c].pied.m === 'abs' ? { m: 'abs', v: [p[c].pied.v[0], p[c].pied.v[1] + 180, p[c].pied.v[2], p[c].pied.v[3]] } : p[c].pied });
  return { tronc: [t[0] + 180, t[1], -t[2], t[3] + 180, t[4] - 2 * t[2], t[5], t[6], t[7] - 2 * t[2], t[8], t[9], t[10]], anc: opp(p.anc, [0, 2]), G: side('G'), D: side('D') };
}
/** `p` said so that every angle is as near as possible to those of `a`. */
function proche(a: PoseN, p: PoseN): { p: PoseN; d: number } {
  let best = { p, d: Infinity };
  for (const q of [p, autrement(p)]) {
    const t = [...q.tronc]; let d = 0;
    for (const i of [0, 1, 3]) t[i] = a.tronc[i] + wrap(t[i] - a.tronc[i]);
    for (const i of [0, 1, 2, 3]) d += Math.abs(t[i] - a.tronc[i]);
    if (d < best.d - 1e-6) best = { p: { ...q, tronc: t }, d };
  }
  // the feet do not turn the long way round
  const P = best.p;
  for (const c of ['G', 'D'] as Cote[]) if (P[c].pied.m === 'abs' && a[c].pied.m === 'abs') P[c] = { ...P[c], pied: { m: 'abs', v: P[c].pied.v.map((x, i) => (i === 1 ? a[c].pied.v[1] + wrap(x - a[c].pied.v[1]) : x)) } };
  return best;
}

const os = (E: Etat, n: string) => E.p[NOMS.indexOf(n)];
/** From hands and knees to a pose on the feet and hands (plank, dog…): the hands first, then one foot, then the other. Null when the knees stay down. */
function surPointes(x: PoseN): [number, PoseN][] | null {
  const E = resoudre(x), h = hauteurs(E); if ((['G', 'D'] as Cote[]).some((c) => os(E, 'lowerleg01.' + (c === 'G' ? 'L' : 'R'))[1] < 0.13 && h['tibia' + c] < 0.08)) return null;
  if (Math.abs(Math.sin((x.tronc[0] * Math.PI) / 180)) > 0.1) return null;
  const dir = Math.cos((x.tronc[0] * Math.PI) / 180), mains = (p: PoseDef): PoseN => { // the arms already where they will be
    const n = normaliser(p);
    for (const c of ['G', 'D'] as Cote[]) if (x[c].bras.m.endsWith(':sol')) n[c] = { ...n[c], bras: x[c].bras, main: x[c].main, doigts: x[c].doigts };
    return n;
  };
  const t = os(E, 'toes.R'), a = t[0] * dir, back = Math.min(0, a + 0.8) * 0.8, y = os(E, 'spine01')[1] < 0.42 ? 0.05 : 0; // forearms: the chest is lower
  const p1: PoseDef = { en: [-0.17, 0.415, 0], pel: 80 + y * 120, buste: 79 + y * 200, tete: 80, bras: MAINS_QP, jambes: TALONS };
  const p2: PoseDef = { ...p1, en: [-0.16 + back, 0.43, 0.02], jambeG: TALONS, jambes: undefined, jambeD: { balle: [a, null, Math.max(0.07, t[2] * dir)], pied: 78, solOrteils: 0, versGenou: [0.35, -1, 0] } };
  const un = mains(p2); if (a > 0) un.D = { ...un.D, jambe: x.D.jambe, pied: x.D.pied }; // the front foot of a lunge: at once where it will be
  return [[0.34, mains(p1)], [0.67, un]];
}

/** How far back a foot can be under the raised hips before its knee locks. */
const LONGUE = -0.79;
/** One foot in front of the hips, the other behind (pigeon, low lunge): half-way to hands and knees, the front knee stays forward while its foot goes back under the hips. */
function sousHanche(x: PoseN): PoseN | null {
  const r = (x.tronc[0] * Math.PI) / 180; if (Math.abs(Math.sin(r)) > 0.1) return null;
  const E = resoudre(x), h = bassin(E)[0], loin = (c: Cote) => (os(E, 'foot.' + (c === 'G' ? 'L' : 'R'))[0] - h) * Math.cos(r);
  for (const [c, o] of [['G', 'D'], ['D', 'G']] as [Cote, Cote][]) {
    if (!x[c].jambe.m.endsWith(':sol') || loin(c) < 0.1 || loin(o) > 0 || (os(E, 'lowerleg01.' + (o === 'G' ? 'L' : 'R'))[1] > 0.12 && x[o].jambe.m !== 'balle:sol')) continue;
    const dehors = x[c].bras.m.endsWith(':sol') && x[c].jambe.v[2] > x[c].bras.v[2] + 0.05; // the foot ends outside the hand: it goes round that arm
    const n = normaliser({ en: [-0.17, 0.37, 0], pel: 70, buste: 76, tete: 74, bras: MAINS_QP, jambes: TALONS, [`jambe${c}`]: { cheville: [-0.33, 0.12, dehors ? 0.24 : 0.09], pied: 100, versGenou: [1, 0, dehors ? 0.9 : 0.5] } });
    for (const s of ['G', 'D'] as Cote[]) if (x[s].bras.m.endsWith(':sol')) n[s] = { ...n[s], bras: x[s].bras, main: x[s].main, doigts: x[s].doigts };
    if (x[o].jambe.m.endsWith(':sol') && loin(o) < -0.55) n[o] = { ...n[o], jambe: { m: x[o].jambe.m, v: x[o].jambe.v.map((y, i) => (i ? y : Math.max(y, LONGUE))) }, pied: x[o].pied }; // a long leg stays long while the hips go up, a little bent
    return n;
  }
  return null;
}

/** On the side with one foot on the floor in front of the other leg: that foot leaves first, and both legs are stretched, one on the other. Null for the others. */
function jambesJointes(x: PoseN): PoseN | null {
  const haut = x.tronc[3] < 0 ? 'G' : 'D', sous = haut === 'G' ? 'D' : 'G'; if (!x[haut].jambe.m.endsWith(':sol')) return null;
  return { ...x, [haut]: { ...x[haut], jambe: { m: 'ang', v: [14, 0, 14, 0] }, pied: { m: 'rel', v: [15, 0] } }, [sous]: { ...x[sous] } };
}
/** Side plank with straight legs: the same, the hip on the floor. The legs stretch out before the hips go up, and bend once they are down. Null for the others. */
function hancheBasse(x: PoseN): PoseN | null {
  const E = resoudre(x), g = x.tronc[3] < 0 ? 'D' : 'G', s = g === 'G' ? '.L' : '.R';
  if (os(E, 'spine01')[1] < 0.22 || Math.hypot(...sub(os(E, 'foot' + s), os(E, 'upperleg01' + s))) < 0.7) return null;
  const p: PoseDef = { en: [-0.04, null, 0], pel: 88, roul: 86, buste: 64, tete: 66, brasD: sol(0.3, 0.2, [0.2, 1, 0.6]), jambes: { lev: 4, plan: 0, genou: 7, pointe: 0 } }, n = normaliser(g === 'G' ? p : miroir(p));
  return { ...n, [g]: { ...n[g], bras: x[g].bras, main: x[g].main, doigts: x[g].doigts } };
}
/** On the belly, the arms stretched beyond the head: the hands come back by the sides first, elbows wide. Null for the others. */
function brasRamenes(x: PoseN): PoseN | null {
  if (!(['G', 'D'] as Cote[]).every((c) => x[c].bras.m === 'ang' && x[c].bras.v[0] > 140)) return null;
  const n = normaliser({ bras: sol(0.38, 0.33, [-0.3, 0.4, 1]) }), bras = (c: Cote): PoseN['G'] => ({ ...x[c], bras: n[c].bras, main: n[c].main, doigts: n[c].doigts });
  return { ...x, G: bras('G'), D: bras('D') };
}
/** Seat in the air, the hands on the floor behind: the same hands, sitting, the knees bent. Null for the others. */
function assisAppui(x: PoseN): PoseN | null {
  if (x.anc.v[3] || (['G', 'D'] as Cote[]).some((c) => x[c].bras.m !== 'cible:sol' || !x[c].bras.v[3]) || bassin(resoudre(x))[1] < 0.3) return null;
  const n = normaliser({ en: [-0.2, null, 0], pel: -26, buste: -18, tete: -8, jambes: { cheville: [0.4, null, 0.1], pied: 0, versGenou: [0.3, 1, 0] } });
  return { ...n, G: { ...x.G, jambe: n.G.jambe, pied: n.G.pied }, D: { ...x.D, jambe: n.D.jambe, pied: n.D.pied } };
}
/** Kneeling upright, one foot in front: that foot comes back under the hips, both knees are down, then the other foot goes forward, the knee first. */
function changerDeGenou(a: PoseN, b: PoseN): [number, PoseN][] | null {
  if (Math.max(a.tronc[2], b.tronc[2]) > 45) return null;
  const devant = (x: PoseN) => { const E = resoudre(x), r = (x.tronc[0] * Math.PI) / 180, h = bassin(E)[0]; return (['G', 'D'] as Cote[]).find((c) => x[c].jambe.m.endsWith(':sol') && (os(E, 'foot.' + (c === 'G' ? 'L' : 'R'))[0] - h) * Math.cos(r) > 0.1); };
  const ca = devant(a), cb = devant(b); if (!ca || !cb || ca === cb) return null;
  const comme = (x: PoseN, p: PoseDef): PoseN => { const n = normaliser(p); return { ...n, tronc: x.tronc, G: { ...x.G, jambe: n.G.jambe, pied: n.G.pied }, D: { ...x.D, jambe: n.D.jambe, pied: n.D.pied } }; };
  const passe = (c: Cote) => (c === 'G' ? passeGenou : miroir(passeGenou));
  return [[0.29, comme(a, passe(ca))], [0.5, comme(a, deuxGenoux)], [0.71, comme(b, passe(cb))]];
}
/** The same pose, the hands on the hips. */
function surHanches(p: PoseN): PoseN {
  const h = normaliser({ bras: HANCHES }), bras = (c: Cote): PoseN['G'] => ({ ...p[c], bras: h[c].bras, main: h[c].main, doigts: h[c].doigts });
  return { ...p, G: bras('G'), D: bras('D') };
}
/** On the hands and one foot (a knee under the chest): the same with both feet back; null when they already are. */
function auxDeuxPieds(x: PoseN): PoseN | null {
  for (const [c, o] of [['G', 'D'], ['D', 'G']] as [Cote, Cote][]) if (x[c].jambe.m === 'balle:sol' && x[o].jambe.m === 'balle:sol' && !x[c].jambe.v[3] && x[o].jambe.v[3]) return { ...x, [c]: { ...x[c], jambe: x[o].jambe, pied: x[o].pied } };
  return null;
}

/** The hand touches a leg: it holds it. */
function tientJambe(E: Etat, s: string): boolean {
  const V = volumes(E), main = V.find((v) => v.nom === 'hand' + s)!;
  return V.some((v) => /thigh|shin|foot/.test(v.nom) && rencontre(main, v).fond > -0.01);
}
/** A free hand, said by its place in the room, is said by its place before the chest: it then follows the trunk that rises or bends. */
function suivre(p: PoseN): PoseN {
  let r = p, E: Etat | null = null;
  for (const [c, s] of [['G', '.L'], ['D', '.R']] as [Cote, string][]) {
    const b = p[c].bras; if (b.m !== 'cible:sol' || b.v[3] || p[c].vers) continue;
    E ??= resoudre(p); const main = os(E, 'wrist' + s); if (main[1] < 0.2 || tientJambe(E, s)) continue;
    const i = NOMS.indexOf('spine01'), q = qinv(E.q[i]), dans = (v: V3): number[] => { const [x, y, z] = rot(q, v); return [z, y, c === 'G' ? x : -x]; };
    r = { ...r, [c]: { ...r[c], bras: { m: 'cible:buste', v: [...dans(sub(main, E.p[i])), 0, ...dans(sub(os(E, 'lowerarm01' + s), mul(add(os(E, 'upperarm01' + s), main), 0.5)))] } } };
  }
  return r;
}

/** Sitting with the legs wide apart, the hands on the floor between them. */
function ecartees(p: PoseN): boolean {
  if (p.anc.m !== 'bassin' || !p.anc.v[3] || (['G', 'D'] as Cote[]).some((c) => p[c].bras.m !== 'cible:sol' || !p[c].bras.v[3])) return false;
  const E = resoudre(p), x = (n: string) => sub(os(E, n), E.p[0]), [pg, pd, mg, md] = ['foot.L', 'foot.R', 'wrist.L', 'wrist.R'].map(x);
  return Math.hypot(...sub(pg, pd)) > 0.8 && Math.hypot(...sub(mg, md)) < 0.6 && dot(add(pg, pd), mg) > 0;
}
/** The same pose, the arms raised in front. */
function brasHauts(p: PoseN): PoseN {
  const h = normaliser({ bras: { lev: 80, plan: 10, coude: 22, paume: -20 } });
  return { ...p, G: { ...p.G, bras: h.G.bras, main: h.G.main }, D: { ...p.D, bras: h.D.bras, main: h.D.main } };
}
/** A pose on the way out of an exercise, reached in `s` seconds. */
interface Lache { s: number; p: PoseN }
/** A hand that holds a leg lets go before that leg moves, and takes hold of it once it is there: it comes back along the arm, which was free to be there. Null when no hand holds a leg. */
function lacher(p: PoseN, autre: PoseN): Lache[] | null {
  if (ecartees(p)) return [{ s: LACHER, p: brasHauts(p) }];
  // a hand behind the head comes out by the side, elbow wide, and not in front of the face
  const nuque = (['G', 'D'] as Cote[]).filter((c) => p[c].bras.m === 'cible:tete' && autre[c].bras.m !== 'cible:tete');
  if (nuque.length) return [{ s: LACHER, p: nuque.reduce((q, c) => ({ ...q, [c]: { ...q[c], main: { m: 'rel', v: [-20, 0] }, bras: { m: 'cible:buste', v: [0.13, 0.13, 0.4, 0, -0.1, -0.7, 0.8] } } }), p) }];
  const x = (['G', 'D'] as Cote[]).find((c) => p[c].bras.m === 'cible:sol' && !p[c].bras.v[3] && p[c].bras.v[2] < -0.05 && Math.abs(p.tronc[3]) < 30); if (x) return parDessus(p, x);
  const r = lacherJambe(p), e = (['G', 'D'] as Cote[]).filter((c) => enfile(p, c)); if (!r || !e.length) return r && [{ s: LACHER, p: r }];
  // out of the hole between the legs: the hand slides off the thigh it holds, comes back over the belly while the legs
  // move a little away from the chest, then goes out by the side; only then is the leg uncrossed, its foot goes off by its own side. Hand before the chest, then elbow: forwards, upwards, outwards
  const loin = (m: PoseN['G'], x: number) => (m.jambe.m === 'ang' ? { ...m, jambe: { m: 'ang', v: m.jambe.v.map((y, i) => (i ? y : y - x)) } } : m);
  const decroise = (m: PoseN['G'], x: number) => ({ ...m, jambe: { m: m.jambe.m, v: m.jambe.v.map((y, i) => (i === 2 ? y + x : i ? y : y + 0.2 * x)) } });
  const par = (s: number, ouvre: number, main: V3, coude: V3, cote = 0): Lache => ({ s, p: e.reduce((q, c) => { const o = c === 'G' ? 'D' : 'G'; return { ...q, [o]: loin(q[o], ouvre), [c]: { ...decroise(q[c], cote), bras: { m: 'cible:buste', v: [...main, 0, ...coude] } } }; }, r) });
  return [par(0.25, 8, [0.24, -0.32, 0.07], [0.085, -0.055, 0.035]), par(0.4, 18, [0.2, -0.12, 0.09], [0.05, 0.01, 0.07]), par(0.45, 18, [0.17, 0.06, 0.36], [-0.07, -0.02, 0.115]), par(0.35, 18, [0.17, 0.06, 0.36], [-0.07, -0.02, 0.115], 0.28)];
}
/** The hand is on the far side of the other knee (seated twist): it comes up, goes over that knee, and the chest turns back with it.
 *  Then the foot that is on the far side of the long leg goes up, over that leg, and down on its own side. */
function parDessus(p: PoseN, c: Cote): Lache[] | null {
  const E = resoudre(p), i = NOMS.indexOf('spine01'), q = qinv(E.q[i]), s = c === 'G' ? '.L' : '.R', genou = os(E, 'lowerleg01' + (c === 'G' ? '.R' : '.L')), main = os(E, 'wrist' + s); if (!tientJambe(E, s)) return null;
  const [x, y, z] = rot(q, sub([mix(genou[0], main[0], 0.4), genou[1] + 0.11, mix(genou[2], main[2], 0.4)], E.p[i]));
  const bras = (v: V3, coude: V3): PoseN['G'] => ({ ...p[c], main: { m: 'rel', v: [-20, 0] }, bras: { m: 'cible:buste', v: [...v, 0, ...coude] } }), tourne = (k: number) => p.tronc.map((n, i) => (i === 6 || i === 9 ? n * k : n));
  const libre = { ...p, [c]: bras([0.27, -0.03, 0.12], [-0.1, -0.3, 0.8]) }, l: Lache[] = [{ s: 0.35, p: { ...p, [c]: bras([z, y, c === 'G' ? x : -x], [0, 0.1, 0.8]) } }, { s: 0.35, p: { ...libre, tronc: tourne(0.6) } }];
  const o = c === 'G' ? 'D' : 'G', j = p[o].jambe; if (j.m !== 'cible:sol' || !j.v[3] || j.v[2] > -0.05) return l;
  const jambe = (k: number, v: number[], pied = p[o].pied, autre = {}): PoseN => ({ ...libre, tronc: tourne(k), [o]: { ...p[o], jambe: { m: j.m, v }, pied, ...autre } });
  const main2 = p[o].bras.m === 'cible:sol' && p[o].bras.v[3] ? { bras: { m: 'cible:sol', v: [-0.33, 0, 0.32, 1, -0.6, 0.1, 1] }, main: { m: 'abs:sol', v: [0.4, 0, 1, 0, -1, 0] } } : {}; // the hand behind comes beside the hip
  return [...l, { s: 0.45, p: jambe(0.4, [j.v[0], 0.3, j.v[2] + 0.04, 0, 0.25, 1, 0], { m: 'abs', v: [15, 0, 0, 15] }) }, { s: 0.6, p: jambe(0.2, [j.v[0], 0, 0.1, 1, 0.25, 1, 0.1], p[o].pied, main2) }];
}
/** The arm goes through the hole made by the leg of its side, crossed over the other one. */
const enfile = (p: PoseN, c: Cote) => p[c].bras.m === 'cible:cuisse2' && p[c].jambe.m.endsWith(':cuisse2');
function lacherJambe(p: PoseN): PoseN | null {
  const bras = (['G', 'D'] as Cote[]).filter((c) => /^cible:(sol|cuisse|tibia|pied)/.test(p[c].bras.m) && !p[c].bras.v[3]); if (!bras.length) return null;
  const E = resoudre(p), i = NOMS.indexOf('spine01'), q = qinv(E.q[i]); let r: PoseN | null = null;
  for (const c of bras) {
    const s = c === 'G' ? '.L' : '.R';
    if (p[c].bras.m === 'cible:sol' && !tientJambe(E, s)) continue;
    // before the chest: forwards, upwards, outwards
    const dans = (v: V3): V3 => { const [x, y, z] = rot(q, v); return [z, y, c === 'G' ? x : -x]; };
    const e = dans(sub(os(E, 'upperarm01' + s), E.p[i])), m = dans(sub(os(E, 'wrist' + s), E.p[i])), coude = dans(sub(os(E, 'lowerarm01' + s), mul(add(os(E, 'upperarm01' + s), os(E, 'wrist' + s)), 0.5)));
    const l = add(e, mul(sub(m, e), 0.55)), autre = p[c].bras.m.endsWith('2'), large = autre ? 0.07 : m[0] < 0.05 ? 0.14 : 0.03; // the arm that holds the other leg stays inside
    r = { ...(r ?? p), [c]: { ...p[c], main: { m: 'rel', v: [-20, 0] }, bras: { m: 'cible:buste', v: [l[0], l[1], l[2] + large, 0, ...(autre ? [-1, -0.3, 0.2] : add(coude, [0, 0, 0.1]))] } } };
  }
  return r;
}
const LACHER = 0.4;

export interface Etape { u: number; p: PoseN; tour: number; oeil?: number }
export interface Chemin { cles: Etape[]; s: number; sol?: Releve; bras?: Contours; /** the arms that are in the hole between the legs, from and to which moment */ trou?: { c: Cote; de: number; a: number }[]; /** what is in the hands along the way */ charge?: (u: number) => Charge }
interface Bout { p: PoseN; tour: number; oeil: number; position: Position }

/** The way from a pose to another, with how the mat turns meanwhile. */
export function chemin(a: Bout, b: Bout): Chemin {
  a = { ...a, p: fixer(a.p) }; b = { ...b, p: fixer(b.p) };
  const la = lacher(a.p, b.p), lb = lacher(b.p, a.p), duree = (l: Lache[] | null) => (l ?? []).reduce((s, k) => s + k.s, 0), da = duree(la), db = duree(lb), ea = ecartees(a.p) ? 0.9 : 0, eb = ecartees(b.p) ? 0.9 : 0; // the arms are up while wide legs open or close
  a.p = suivre(a.p); b.p = suivre(b.p);
  const lier = (r: Brut[], s: number): Chemin => aLAise(relier(r, s)), relier = (r: Brut[], s: number): Chemin => {
    if (!la && !lb) return ranger(r, s);
    const S = (s || proximite(la?.[la.length - 1].p ?? a.p, lb?.[lb.length - 1].p ?? b.p, b.tour - a.tour)) - [da, db].reduce((s, d) => s + (d > 1 ? LACHER : Math.min(d, LACHER) / 2), 0), T = S + da + db + ea + eb, D = da + ea, cles = (l: Lache[] | null) => (l ?? []).map((k, i) => ({ u: duree(l!.slice(0, i + 1)) / T, p: k.p }));
    const n = la?.length ?? 0, m = lb?.length ?? 0, pris = (p: PoseN, de: number, a: number) => (['G', 'D'] as Cote[]).filter((c) => enfile(p, c)).map((c) => ({ c, de, a }));
    const trou = [...(n > 1 ? pris(a.p, 0, (la![0].s + la![1].s + 0.2) / T) : []), ...(m > 1 ? pris(b.p, 1 - (lb![0].s + lb![1].s + 0.2) / T, 1) : [])];
    return { ...ranger([r[0], ...cles(la), ...(ea ? [{ u: D / T, p: brasHauts(normaliser(ASSIS)) }] : []), ...r.slice(1, -1).map((k) => ({ ...k, u: (D + k.u * S) / T })), ...(eb ? [{ u: 1 - (db + eb) / T, p: brasHauts(normaliser(ASSIS)) }] : []), ...cles(lb).reverse().map((k) => ({ ...k, u: 1 - k.u })), r[r.length - 1]], T), trou };
  };
  const side = (x: Bout) => x.position === 'cote' && x.p.tronc[3] < 0;
  const mir = side(a) || (side(b) && a.position !== b.position), over = a.position === 'cote' && b.position === 'cote' && side(a) !== side(b);
  const l = over ? [{ s: 5.5, cles: RETOURNER, vers: b.position }] : a.position === b.position ? [] : chaine(a.position, b.position);
  // from a plank or a deep stretch on the knees: first back to hands and knees
  const eloigne = (x: Bout) => Math.abs(bassin(resoudre(x.p))[1] - 0.43) + Math.abs(x.p.tronc[2] - 84) / 150 > 0.15, loin = (x: Bout) => l.length > 0 && !over && x.position === 'quatre-pattes' && eloigne(x);
  const qp = (x: Bout) => x.position === 'quatre-pattes' && !over, pa = qp(a) ? surPointes(a.p) : null, pb = qp(b) ? surPointes(b.p) : null, seul = !!pa !== !!pb;
  // standing with the arms up, the feet wide apart or on one leg: first both feet under the hips and the arms along the body
  const dresse = (x: Bout) => { if (x.position !== 'debout' || !l.length) return false; const E = resoudre(x.p); return ['L', 'R'].some((c) => os(E, 'wrist.' + c)[1] > 1.25 || os(E, 'foot.' + c)[1] > 0.16) || Math.hypot(...sub(os(E, 'foot.L'), os(E, 'foot.R'))) > 0.5; };
  const ha = qp(a) && !pa ? sousHanche(a.p) : null, hb = qp(b) && !pb ? sousHanche(b.p) : null;
  const via = (x: Bout, p: typeof pa) => (p && (l.length || seul) ? 2.7 : dresse(x) ? 1.5 : loin(x) || (seul && qp(x) && eloigne(x)) ? ((x === a ? ha : hb) ? 2.2 : 1.4) : 0);
  const appui = (x: Bout) => (x.position === 'assis' ? assisAppui(x.p) : null), bas = (x: Bout) => (!l.length ? (appui(x === a ? b : a) ? null : appui(x)) : x.position === 'cote' ? hancheBasse(x.p) ?? jambesJointes(x.p) : x.position === 'assis' ? appui(x) : x.position === 'ventre' ? brasRamenes(x.p) : null);
  const ta = (pa && auxDeuxPieds(a.p)) || bas(a), tb = (pb && auxDeuxPieds(b.p)) || bas(b), joint = (x: Bout) => over && !hancheBasse(x.p), t0 = (x: Bout) => (joint(x) ? 0.6 : appui(x) ? 1.2 : 0.85), t0a = ta ? t0(a) : 0, t0b = tb ? t0(b) : 0;
  const avant = (joint(a) ? 0 : t0a) + via(a, pa), apres = (joint(b) ? 0 : t0b) + via(b, pb), // a foot joins the other one while she starts to turn
    direct = (ta || tb) && !l.length && !seul ? proximite(ta || a.p, tb || b.p, b.tour - a.tour) : 0;
  const total = l.reduce((s, t) => s + t.s, 0) + avant + direct + apres;
  const raw: Brut[] = [{ u: 0, p: a.p, tour: a.tour, oeil: a.oeil }];
  if (ta) raw.push({ u: t0a / total, p: ta });
  if (avant > t0a && pa) for (const [u, p] of [...pa].reverse()) raw.push({ u: (t0a + (1 - u) * (avant - t0a)) / total, p });
  // a foot that is placed on the floor slides there from hands and knees, instead of swinging under the hips
  const penches = !l.length && a.position === 'debout' && Math.min(a.p.tronc[2], b.p.tronc[2]) > 50; // bent over at both ends: no need to stand up straight
  const relais = (x: Bout) => normaliser(penches ? DEMI_PENCHE : x.position === 'quatre-pattes' && x.p.G.jambe.m.endsWith(':sol') && x.p.D.jambe.m.endsWith(':sol') ? appuiQP : side(x) ? miroir(COTE) : NOEUD[x.position]);
  if (avant > t0a && ha) raw.push({ u: (0.5 * avant) / total, p: ha });
  if (avant > t0a && l.length) raw.push({ u: avant / total, p: relais(a) });
  let at = avant + direct;
  // propped on an elbow, one gets on hands and knees without lying down first
  const accoude = (x: Bout) => x.position === 'cote' && resoudre(x.p).p[NOMS.indexOf('spine01')][1] > 0.22;
  l.forEach((t, i) => {
    for (const [u, p] of t.cles) {
      if (p === surCote && t.cles.length === 4 && ((i === 0 && accoude(a)) || (i === l.length - 1 && accoude(b)))) continue;
      const q = normaliser(mir ? miroir(p) : p);
      raw.push({ u: (at + u * t.s) / total, p: q });
    }
    at += t.s;
    if (i < l.length - 1) raw.push({ u: at / total, p: normaliser(mir && t.vers === 'cote' ? miroir(NOEUD[t.vers]) : NOEUD[t.vers]) });
  });
  if (apres > t0b && at) raw.push({ u: at / total, p: relais(b) });
  if (apres > t0b && hb) raw.push({ u: 1 - (0.5 * apres) / total, p: hb });
  if (apres > t0b && pb) for (const [u, p] of pb) raw.push({ u: (at + u * (apres - t0b)) / total, p });
  if (tb) raw.push({ u: 1 - t0b / total, p: tb });
  raw.push({ u: 1, p: b.p, tour: b.tour, oeil: b.oeil });
  const genoux = !l.length && ha && hb ? changerDeGenou(la ? surHanches(a.p) : a.p, lb ? surHanches(b.p) : b.p) : null; // a hand that has let go of its foot does not take it again
  if (genoux) return lier([raw[0], ...genoux.map(([u, p]) => ({ u, p })), raw[1]], 4.5);
  const c = lier(raw, total);
  if (raw.length > 2 || !flotte(c)) return c;
  // nothing would carry the body half-way (one foot leaves as the other comes): both are put down in between
  const couche = a.position === 'cote' ? hancheBasse(b.p) ?? hancheBasse(a.p) : null, p = couche ?? relais(a), s = [proximite(a.p, p, (b.tour - a.tour) / 2), proximite(p, b.p, (b.tour - a.tour) / 2)].map((x) => x * 0.85), S = Math.min(5.5, s[0] + s[1]), u = s[0] / (s[0] + s[1]);
  const fa = qp(a) ? sousHanche(a.p) : null, fb = qp(b) ? sousHanche(b.p) : null;
  return lier([raw[0], ...(fa ? [{ u: u / 2, p: fa }] : []), { u, p }, ...(fb ? [{ u: (1 + u) / 2, p: fb }] : []), raw[1]], S);
}
/** Is the whole body in the air somewhere on the way, or a leg deep in the floor? */
function flotte(c: Chemin): boolean {
  for (let i = 1, n = Math.round(c.s / PAS); i < n; i++) {
    const p = poseSur(c, i / n).p, h = hauteurs(resoudre(p, essai)), autre = p.G.pli?.jambe.genou || p.D.pli?.jambe.genou || Math.min(...Object.values(h)) < -MOU; // shown otherwise than it is written
    if (Math.min(h.tibiaG, h.tibiaD, h.piedG, h.piedD) < -0.1 || Math.min(...Object.values(autre ? hauteurs(resoudrePassage(p, { hausse: 0, large: 1, bras: DROIT }, essai)) : h)) > 0.02) return true;
  }
  return false;
}
/** Each pose is placed on the mat the way round that asks for the smallest turn of the body; `total`: seconds, 0 when only the two ends count. */
interface Brut { u: number; p: PoseN; tour?: number; oeil?: number }
function ranger(raw: Brut[], total: number): Chemin {
  const a = raw[0] as Etape, b = raw[raw.length - 1];
  const cles: Etape[] = [{ u: 0, p: a.p, tour: a.tour, oeil: a.oeil }];
  let half = 0;
  for (const k of raw.slice(1)) {
    const last = cles[cles.length - 1], tours = [0, 180].map((h) => {
      const r = proche(last.p, h ? demiTour(k.p) : k.p), tour = k.tour === undefined ? undefined : last.tour + wrap(k.tour + h - last.tour);
      return { ...r, h, tour, d: r.d + (tour === undefined ? 0 : 0.35 * Math.abs(tour - last.tour)) + (h === half ? 0 : 1) };
    });
    const r = tours[0].d <= tours[1].d ? tours[0] : tours[1];
    half = r.h;
    cles.push({ u: k.u, p: r.p, tour: r.tour ?? NaN, oeil: k.oeil });
    if (r.tour === undefined) cles[cles.length - 1].tour = last.tour; // for now; spread below
  }
  // the mat turns evenly all along the way
  const end = cles[cles.length - 1], t0 = cles[0].tour;
  for (const k of cles) k.tour = mix(t0, end.tour, smooth(0, 1, k.u));
  return { cles, s: total || proximite(a.p, b.p, end.tour - t0) };
}
/** Metres a second, on average from one pose to the next: beyond, the gesture looks hurried. */
const ALLURE = 0.8;
/** Where two poses are too far apart for the time between them, that time gets longer. */
function aLAise(c: Chemin): Chemin {
  const K = c.cles, t = [0]; let plus = 0;
  for (let i = 1; i < K.length; i++) {
    const m = bouts(K[i - 1].p).points, n = bouts(K[i].p).points, s = (K[i].u - K[i - 1].u) * c.s, besoin = Math.max(...m.map((p, j) => Math.hypot(...sub(p, n[j])))) / ALLURE;
    plus += Math.max(0, besoin - s); t.push(t[i - 1] + Math.max(s, besoin));
  }
  if (plus < 0.05) return c;
  const s = c.s + plus, la = (u: number) => { let i = 1; while (i < K.length - 1 && K[i].u < u) i++; return mix(t[i - 1], t[i], (u - K[i - 1].u) / (K[i].u - K[i - 1].u)) / s; };
  const de = K[0].tour, vers = K[K.length - 1].tour;
  return { ...c, s, cles: K.map((k, i) => ({ ...k, u: t[i] / s, tour: mix(de, vers, smooth(0, 1, t[i] / s)) })), trou: c.trou?.map((x) => ({ ...x, de: la(x.de), a: la(x.a) })) };
}
/** Seconds needed between two poses of the same position. */
function proximite(a: PoseN, b: PoseN, tour: number): number {
  let d = 0;
  a.tronc.forEach((x, i) => { d = Math.max(d, Math.abs(wrap(x - b.tronc[i])) / 40); });
  for (const c of ['G', 'D'] as Cote[]) for (const w of ['bras', 'jambe'] as const) {
    const x = a[c][w], y = b[c][w];
    if (x.m !== y.m) d = Math.max(d, 1.5);
    else d = Math.max(d, ...x.v.map((q, i) => Math.abs(q - y.v[i]) / (x.m === 'ang' ? 60 : 0.3)));
  }
  return clamp(1.5 + Math.max(d, Math.abs(tour) / 60) * 0.7, 2, 4);
}

/** Where a hand or foot that stands on the floor is, on the mat; null for the others. */
function auSol(p: PoseN, c: Cote, w: 'bras' | 'jambe'): [number, number] | null {
  const l = p[c][w]; if (!l.m.endsWith(':sol')) return null;
  const r = (p.tronc[0] * Math.PI) / 180, co = Math.cos(r), si = Math.sin(r), z = c === 'G' ? -l.v[2] : l.v[2];
  return [l.v[0] * co - z * si, l.v[0] * si + z * co];
}
interface Bouts { /** where the main joints are */ points: V3[]; plans: Record<string, Plan>; fins: Record<string, Fin>; /** the knee of a leg that kneels: knee and foot on the floor */ genoux: Partial<Record<Cote, V3>> }
const ARTICULATIONS = ['head', 'root', 'wrist.L', 'wrist.R', 'foot.L', 'foot.R', 'lowerleg01.L', 'lowerleg01.R'];
const connus = new WeakMap<PoseN, Bouts>();
function bouts(p: PoseN): Bouts {
  let r = connus.get(p);
  if (!r) { const E = resoudre(p); connus.set(p, (r = { points: ARTICULATIONS.map((n) => os(E, n)), genoux: Object.fromEntries([['G', 'L'], ['D', 'R']].flatMap(([c, s]) => { const g = os(E, 'lowerleg01.' + s); return g[1] < 0.13 && os(E, 'foot.' + s)[1] < 0.16 ? [[c, g]] : []; })), plans: E.plans, fins: Object.fromEntries((['G', 'D'] as Cote[]).flatMap((c) => (['bras', 'jambe'] as const).map((w) => [w + c, bout(E, w, c)]))) })); }
  return r;
}
// ---- the floor along the way: the trunk rises before something would push it up, and comes back down after, never at once
/** Seconds between two readings of the way, readings on each side that a height is spread over. */
const PAS = 1 / 12, LARGE = 4;
/** What was read so far: by how much the trunk has to be higher (+) or lower (−) at each step. */
interface Releve { n: number; besoin: Float32Array; bouts: [number, number] }
const essai = new Etat();
const large = (ch: Chemin, k: number) => smooth(0, 0.35, k * ch.s) * smooth(0, 0.35, (1 - k) * ch.s);
function besoin(ch: Chemin, r: Releve, i: number): number {
  if (!Number.isNaN(r.besoin[i])) return r.besoin[i];
  const k = i / r.n; resoudrePassage(poseSur(ch, k).p, { hausse: 0, large: large(ch, k), bras: DROIT }, essai);
  const sous = dessous(essai), bas = Math.min(...Object.values(hauteurs(essai)));
  // what an exercise lets sink into the mat is given back little by little
  const mou = Math.max(0.004, r.bouts[0] * (1 - smooth(0, 1, k * ch.s)), r.bouts[1] * (1 - smooth(0, 1, (1 - k) * ch.s)));
  return (r.besoin[i] = i === 0 || i === r.n ? 0 : sous > mou ? sous - mou : bas > 0.003 ? 0.003 - bas : 0);
}
function hausse(ch: Chemin, k: number): number {
  if (!ch.sol) {
    const n = Math.max(8, Math.round(ch.s / PAS)), sous = (u: number) => dessous(resoudrePassage(poseSur(ch, u).p, { hausse: 0, large: 0, bras: DROIT }, essai));
    ch.sol = { n, besoin: new Float32Array(n + 1).fill(NaN), bouts: [sous(0), sous(1)] };
  }
  const r = ch.sol, haut = (i: number, m: number) => { let y = -1; for (let j = -m; j <= m; j++) y = Math.max(y, besoin(ch, r, clamp(i + j, 0, r.n))); return y; };
  const doux = (i: number) => { // the highest need around, then its average: always at least the need
    const m = Math.min(LARGE, i, r.n - i); let y = 0, w = 0;
    for (let j = -m; j <= m; j++) { const c = 1 + Math.cos((Math.PI * j) / (m + 1)); y += c * haut(i + j, m); w += c; }
    return y / w;
  };
  return entreLectures(k, r.n, (i) => [doux(i)])[0];
}
/** Between readings, through each of them without a corner. */
function entreLectures(k: number, n: number, lire: (i: number) => number[]): number[] {
  const x = clamp(k, 0, 1) * n, i = Math.min(n - 1, Math.floor(x)), f = x - i, [a, b, c, d] = [Math.max(0, i - 1), i, i + 1, Math.min(n, i + 2)].map(lire);
  return b.map((_, j) => b[j] + 0.5 * f * (c[j] - a[j] + f * (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j] + f * (3 * (b[j] - c[j]) + d[j] - a[j]))));
}
// ---- the arms along the way: they start going round the body before they would touch it
/** What the arms need at each step, then once what is around is spread over time: read again on top, as many times as it takes. */
interface Contours { n: number; besoins: (Detour | undefined)[][]; doux: (Detour | undefined)[][] }
const TOURS = 3;
/** The way round at step `i` after `t` readings. */
function contour(ch: Chemin, r: Contours, t: number, i: number): Detour {
  if (t < 0) return DROIT;
  const m = Math.min(LARGE, i, r.n - i), o = [...contour(ch, r, t - 1, i)]; let w = 0;
  if (r.doux[t][i]) return r.doux[t][i]!;
  const v = Array(12).fill(0) as number[];
  for (let j = -m; j <= m; j++) {
    const c = 1 + Math.cos((Math.PI * j) / (m + 1)), b = (r.besoins[t][i + j] ??= detour(poseSur(ch, (i + j) / r.n).p, contour(ch, r, t - 1, i + j), large(ch, (i + j) / r.n), essai, ch.trou?.filter((x) => (i + j) / r.n >= x.de && (i + j) / r.n <= x.a).map((x) => x.c), ch.charge?.((i + j) / r.n))); w += c;
    for (let q = 0; q < 12; q++) v[q] += c * b[q];
  }
  const k = t ? large(ch, i / r.n) : 1; // at both ends, only what the exercise does
  return (r.doux[t][i] = o.map((x, q) => x + (k * v[q]) / w));
}
function contours(ch: Chemin, k: number): Detour {
  if (!ch.bras) { const n = Math.max(8, Math.round(ch.s / PAS)), vide = () => Array.from({ length: TOURS }, () => Array<Detour | undefined>(n + 1)); ch.bras = { n, besoins: vide(), doux: vide() }; }
  const r = ch.bras; return entreLectures(k, r.n, (i) => contour(ch, r, TOURS - 1, i));
}
/** How free the hands are along the way: 0 from the moment one is laid on the floor until none has to be any more, 1 when they can hold something. */
export function mainsLibres(ch: Chemin, k: number): number {
  const au = ch.cles.filter(({ p }) => (['G', 'D'] as Cote[]).some((c) => p[c].bras.m === 'cible:sol' && p[c].bras.v[3] > 0.5)).map((q) => q.u), d = 0.45 / ch.s;
  const pose = au.length ? 1 - Math.min(smooth(0, d, k - (au[0] - 1.3 * d)), smooth(0, d, au[au.length - 1] + 1.3 * d - k)) : 1;
  return Math.max(pose, 1 - smooth(0, 0.1, k), smooth(0.9, 1, k)); // at both ends, as the exercise has it
}
/** The pose along the way, k from 0 to 1, how the mat is turned, and what the floor asks for. */
export function surChemin(ch: Chemin, k: number): { p: PoseN; tour: number; sol: Sol } {
  return { ...poseSur(ch, k), sol: { hausse: hausse(ch, k), large: large(ch, k), bras: contours(ch, k) } };
}
/** What moves on the floor is lifted, one side after the other. */
function poseSur(ch: Chemin, k: number): { p: PoseN; tour: number } {
  const K = ch.cles, u = clamp(k, 0, 1);
  let j = 0; while (j < K.length - 2 && u >= K[j + 1].u) j++;
  const a = K[j], b = K[j + 1], d = b.u - a.u, x = clamp((u - a.u) / d, 0, 1), z0 = K[j - 1], z1 = K[j + 2];
  const e = entre(a.p, b.p, clamp(x, 1e-6, 1 - 1e-6), z0?.p, z1?.p, z0 ? d / (a.u - z0.u) : 1, z1 ? d / (z1.u - b.u) : 1), p: PoseN = { ...e, G: { ...e.G }, D: { ...e.D } };
  const rythme = { G: smooth(0, 1, x), D: smooth(0, 1, x) }; // how far each knee is
  const flanc = smooth(40, 70, Math.min(Math.abs(a.p.tronc[3]), Math.abs(b.p.tronc[3]))); // on the side, the arm that carried slides: lifted, it would leave her in the air
  for (const w of ['jambe', 'bras'] as const) {
    const porte = a.p.anc.v[3] < 0.5 || b.p.anc.v[3] < 0.5;
    const moves = (['G', 'D'] as Cote[]).map((c) => {
      const m = auSol(a.p, c, w), n = auSol(b.p, c, w);
      return m && n && a.p[c][w].v[3] && b.p[c][w].v[3] ? Math.hypot(m[0] - n[0], m[1] - n[1]) : 0;
    });
    const croise = (i: number) => { const c = (['G', 'D'] as Cote[])[i]; return w === 'jambe' && !porte && a.p[c][w].v[2] < -0.05 !== b.p[c][w].v[2] < -0.05; }; // sitting, the foot goes over the other leg
    // a foot in the air comes down before the other one moves, and leaves the floor once the other is still
    const rang = (['G', 'D'] as Cote[]).map((c, i) => {
      const m = a.p[c][w], n = b.p[c][w];
      if (moves[i] >= 0.03) return 2;
      return w === 'jambe' && m.m.endsWith(':sol') && n.m.endsWith(':sol') && m.v[3] !== n.v[3] ? (n.v[3] ? 1 : 3) : 0;
    });
    (['G', 'D'] as Cote[]).forEach((c, i) => {
      if (!rang[i] || (rang[i] !== 2 && !rang[1 - i])) return;
      const both = rang[1 - i] > 0, seule = croise(0) !== croise(1), first = seule ? croise(i) === a.p[croise(0) ? 'G' : 'D'][w].v[2] < -0.05 : rang[i] === rang[1 - i] ? moves[i] > moves[1 - i] || (moves[i] === moves[1 - i] && i === 1) : rang[i] < rang[1 - i];
      // what carries the body goes one at a time; seated or lying, the two may overlap
      const e = porte ? 0.49 : seule ? 0.6 : 0.7, y = !both ? x : first ? clamp(x / e, 0, 1) : clamp((x - 1 + e) / e, 0, 1), q = entre(a.p, b.p, clamp(y, 1e-6, 1 - 1e-6))[c]; // both descriptions of the limb, always
      if (w === 'jambe') rythme[c] = smooth(0, 1, y);
      const l = q[w], at = l.v.slice(); at[1] += Math.sin(Math.PI * smooth(0, 1, y)) * Math.min(croise(i) ? 0.17 : 0.07, moves[i] * 0.3) * (w === 'bras' ? 1 - flanc : 1);
      let tour = 0; const h = p[c].bras; // a foot that comes forward outside the hand of its side goes round that arm
      if (w === 'jambe' && h.m === 'cible:sol' && h.v[3] && b.p[c][w].m.endsWith(':sol') && b.p[c][w].v[0] > h.v[0] - 0.2 && b.p[c][w].v[2] > h.v[2] && a.p[c][w].v[0] < h.v[0] - 0.3) tour = Math.sin(Math.PI * smooth(0.05, 0.95, y)) * 0.17;
      at[2] += tour;
      p[c] = { ...p[c], [w]: { m: l.m, v: at }, ...(w === 'jambe' ? { pied: q.pied } : { main: q.main }), vers: p[c].vers || q.vers ? { ...p[c].vers, ...q.vers, k: (q.vers ?? p[c].vers)!.k } : undefined };
      const z = p[c].vers?.jambe; if (tour && z) p[c].vers = { ...p[c].vers!, jambe: { m: z.m, v: z.v.map((n, i) => (i === 2 ? n + tour : n)) } };
    });
  }
  // sitting, a hand that goes from the lap to the floor beside goes over the thigh
  if (a.p.anc.m === 'bassin' && b.p.anc.m === 'bassin' && Math.max(Math.abs(a.p.tronc[2]), Math.abs(b.p.tronc[2])) < 30) for (const c of ['G', 'D'] as Cote[]) {
    const m = a.p[c].bras, n = b.p[c].bras, pose = (l: Canal) => l.m === 'cible:sol' && l.v[3] === 1; if (pose(m) === pose(n) || m.m === 'ang' || n.m === 'ang') continue;
    const lap = pose(m) ? n : m, h = (lap.m === 'cible:buste' ? mix(0.22, 0.08, smooth(-0.1, -0.03, lap.v[1])) : 0.22) * Math.sin(Math.PI * smooth(0, 1, x)), haut = (l: Canal): Canal => ({ m: l.m, v: l.v.map((y, i) => (i === 1 ? y + h : y)) }), z = p[c].vers;
    p[c] = { ...p[c], bras: haut(p[c].bras), vers: z?.bras ? { ...z, bras: haut(z.bras) } : z };
  }
  // knees and elbows turn from one side to the other without ever flipping
  const A = bouts(a.p), B = bouts(b.p), pk = mix(x, smooth(0, 1, x), 0.6), pli = (l: string, vers: V3) => ({ ...plier(A.plans[l], B.plans[l], vers), de: A.fins[l], vers: B.fins[l] });
  for (const c of ['G', 'D'] as Cote[]) {
    p[c].pli = { bras: pli('bras' + c, [-0.8, -0.6, 0]), jambe: pli('jambe' + c, [0.8, 0.6, 0]), k: pk };
    const m = A.genoux[c], n = B.genoux[c]; if (m && n && (p[c].jambe.m !== 'ang' || p[c].vers?.jambe)) p[c].pli!.jambe.genou = lerp3(m, n, rythme[c]);
  }
  const f = smooth(0, 1, u);
  return { p, tour: mix(K[0].tour, K[K.length - 1].tour, f) };
}
