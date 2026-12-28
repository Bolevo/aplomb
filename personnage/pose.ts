// The language of the poses: a few angles and points of contact, in metres and degrees.
//
// Frame of a pose: [avant, haut, dehors]. `avant` is where the body faces when `cap` is 0 (to the
// right of the screen in profile), `haut` is the vertical (0 = top of the mat), `dehors` is away
// from the middle of the body, on the side of the limb (for the trunk: to its right).
// A height of null means "on the floor".
import type { V3 } from './maths';

export type Point = [number, number | null, number];
export type Cote = 'G' | 'D';
export type Repere = 'sol' | 'bassin' | 'buste' | 'tete' | 'cuisse' | 'tibia' | 'pied' | 'main' | 'cuisse2' | 'tibia2' | 'pied2' | 'main2'; // …2 = the other side
export type Ancre = 'bassin' | 'epaules' | 'genoux' | 'chevilles' | 'balles' | 'genou' | 'cheville' | 'balle' | 'epaule' | 'coude';

export interface Bras {
  // either angles, relative to the chest…
  lev?: number;      // 0 along the body, 90 horizontal, 180 overhead
  plan?: number;     // direction of that raise: 0 forward, 90 sideways, 180 backward
  coude?: number;    // elbow flexion, 0 straight
  rot?: number;      // rotation of the arm on itself: + turns the forearm outward
  ecart?: number;    // the whole arm away from the body, sideways: a swinging arm passes beside the hips and the thighs
  // …or a place for the wrist
  main?: Point; sur?: Repere; versCoude?: V3; // where the elbow points
  // hand, relative to the forearm…
  paume?: number;    // 0 towards the body, 90 to the ceiling with the elbow bent, -90 to the floor
  poignet?: number;  // + closes the wrist towards the palm
  // …or absolute directions, in the frame given by `main2`
  doigts?: V3; versPaume?: V3; oriente?: Repere;
  poing?: number;    // 0 open, 1 closed
  plat?: number;     // 1 hand flat on the floor
  epaule?: [number, number]; // degrees: raised, forward
}
export interface Jambe {
  lev?: number;      // 0 in line with the trunk, 90 thigh at right angle
  plan?: number;     // 0 forward, 90 sideways, 180 backward
  genou?: number;    // knee flexion
  rot?: number;      // + turns the knee outward
  cheville?: Point; balle?: Point; sur?: Repere; versGenou?: V3;
  // foot, relative to the shin…
  pointe?: number;   // + pointed, - flexed, 0 at right angle
  orteils?: number;  // + bent back
  // …or absolute
  pied?: number;     // 0 flat, 90 vertical toes down, 180 on its top
  ouv?: number;      // toes outward
  tranche?: number;  // + on the outer edge
  solOrteils?: number; // absolute pitch of the toes (default: as the foot)
}
export interface PoseDef {
  cap?: number;                       // where the body faces on the mat: 0 along, 90 towards the viewer
  ancre?: Ancre; cote?: Cote; en?: Point; // the point of the body that is placed, and where
  pel?: number;                       // pelvis: 0 upright, 90 face down, -90 on the back
  roul?: number;                      // roll around the spine: + turns the chest towards the viewer (cap 0)
  lacet?: number;
  hausse?: number;                    // the whole body higher by so much (sitting on a cushion)
  buste?: number; tete?: number;      // same scale as pel; default: in line with what precedes
  haut?: number;                      // where the spine bends between both: 0 all along (default), 1 in the upper back, the loins stay where they are
  incl?: number; rot?: number;        // chest relative to pelvis: leaning / turning to its right
  tincl?: number; trot?: number;      // head relative to chest
  bras?: Bras; brasG?: Bras; brasD?: Bras;
  jambes?: Jambe; jambeG?: Jambe; jambeD?: Jambe;
}

/** One limb, as numbers that can be interpolated when `m` is the same. */
export interface Canal { m: string; v: number[] }
export interface Membres {
  bras: Canal; main: Canal; doigts: number[]; jambe: Canal; pied: Canal;
  /** Between two poses that do not describe the limb the same way: what it goes to, and how far. */
  vers?: { bras?: Canal; main?: Canal; jambe?: Canal; pied?: Canal; k: number };
  /** On the way between two exercises: where the knee and the elbow point at both ends, instead of the poles. */
  pli?: { bras: Pli; jambe: Pli; k: number };
}
/** Line of a limb (`u`) and side its middle joint sticks out (`p`), seen from the trunk, at both ends. */
/** `genou`: where a knee goes that is on the floor at both ends of the way (a place on the mat). */
export interface Pli { a: Plan; b: Plan; /** angle to turn at mid-way, which settles the way round */ t: number; /** where the limb ends at both ends of the way */ de?: Fin; vers?: Fin; genou?: [number, number, number] }
/** Where a limb ends, seen from the trunk: from its root, and how the hand or foot (and toes) turns on it. */
export interface Fin { d: [number, number, number]; q: [number, number, number, number]; r: [number, number, number, number] }
export interface Plan { u: [number, number, number]; p: [number, number, number] }
/** A pose reduced to numbers. */
export interface PoseN {
  tronc: number[];                    // see TRONC
  anc: Canal;                         // m: part, v: [avant, haut, dehors, sol]
  G: Membres; D: Membres;
}
export const TRONC = ['cap', 'lacet', 'pel', 'roul', 'buste', 'incl', 'rot', 'tete', 'tincl', 'trot', 'haut'] as const;

const point = (p: Point): number[] => [p[0], p[1] ?? 0, p[2], p[1] === null ? 1 : 0];

function bras(b: Bras): Pick<Membres, 'bras' | 'main' | 'doigts'> {
  const ref = b.sur ?? 'sol';
  return {
    bras: b.main ? { m: 'cible:' + ref, v: [...point(b.main), ...(b.versCoude ?? [-1, -0.3, 0.6])] } : { m: 'ang', v: [b.lev ?? 8, b.plan ?? 60, b.coude ?? 12, b.rot ?? 0, b.ecart ?? 0] },
    main: b.doigts ? { m: 'abs:' + (b.oriente ?? ref), v: [...b.doigts, ...(b.versPaume ?? [0, -1, 0])] } : { m: 'rel', v: [b.paume ?? 0, b.poignet ?? 0] },
    doigts: [b.poing ?? 0.18, b.plat ?? 0, b.epaule?.[0] ?? 0, b.epaule?.[1] ?? 0],
  };
}
function jambe(j: Jambe): Pick<Membres, 'jambe' | 'pied'> {
  const at = j.cheville ?? j.balle, ouv = (j.ouv ?? 0) * Math.PI / 180;
  return {
    jambe: at ? { m: (j.cheville ? 'cible:' : 'balle:') + (j.sur ?? 'sol'), v: [...point(at), ...(j.versGenou ?? [Math.cos(ouv), 0.3, Math.sin(ouv)])] } : { m: 'ang', v: [j.lev ?? 0, j.plan ?? 0, j.genou ?? 0, j.rot ?? 0] },
    pied: j.pied !== undefined ? { m: 'abs', v: [j.pied, j.ouv ?? 0, j.tranche ?? 0, j.solOrteils ?? j.pied] } : { m: 'rel', v: [j.pointe ?? 0, j.orteils ?? 0] },
  };
}

type Membre = Bras & Jambe;
const PLACE = ['main', 'sur', 'versCoude', 'lev', 'plan', 'coude', 'rot', 'ecart', 'cheville', 'balle', 'genou', 'versGenou'], BOUT = ['doigts', 'versPaume', 'oriente', 'paume', 'poignet', 'pied', 'ouv', 'tranche', 'solOrteils', 'pointe', 'orteils'];
/** A limb changed by another: a new place or new angles replace the old ones as a whole. */
function changer(base: Membre | undefined, m: Membre | undefined): Membre {
  if (!m) return { ...base };
  const o = { ...base } as Record<string, unknown>;
  if (m.main || m.lev !== undefined || m.cheville || m.balle) for (const q of PLACE) delete o[q];
  if (m.doigts || m.paume !== undefined || m.pied !== undefined || m.pointe !== undefined) for (const q of BOUT) delete o[q];
  return { ...o, ...m };
}

export function normaliser(p: PoseDef): PoseN {
  const pel = p.pel ?? 0, buste = p.buste ?? pel;
  const cote = (s: Cote): Membres => ({ ...bras(changer(p.bras, p[`bras${s}`])), ...jambe(changer(p.jambes, p[`jambe${s}`])) });
  return {
    tronc: [p.cap ?? 0, p.lacet ?? 0, pel, p.roul ?? 0, buste, p.incl ?? 0, p.rot ?? 0, p.tete ?? buste, p.tincl ?? 0, p.trot ?? 0, p.haut ?? 0],
    anc: { m: (p.ancre ?? 'bassin') + (p.cote ?? ''), v: point(p.en ?? [0, null, 0]).map((x, i) => (i === 1 ? x + (p.hausse ?? 0) : x)) },
    G: cote('G'), D: cote('D'),
  };
}

/** Copies a pose and changes it, limb by limb. A limb given as angles replaces one given as a place. */
export function varier(p: PoseDef, d: PoseDef): PoseDef {
  const r: Record<string, unknown> = { ...p };
  for (const [k, v] of Object.entries(d)) {
    if (!/^(bras|jambe)/.test(k)) { r[k] = v; continue; }
    // a change to both sides also applies to what each side had of its own
    r[k] = changer(r[k] as Membre, v as Membre);
    if (k === 'bras' || k === 'jambes') {
      const one = k === 'bras' ? 'bras' : 'jambe';
      for (const s of ['G', 'D']) if (r[one + s]) r[one + s] = changer(r[one + s] as Membre, v as Membre);
    }
  }
  return r as PoseDef;
}

/** The same pose, left and right exchanged. */
export function miroir(p: PoseDef): PoseDef {
  const neg = (x?: number) => (x === undefined ? undefined : -x);
  const r: PoseDef = {
    ...p, lacet: neg(p.lacet), roul: neg(p.roul), incl: neg(p.incl), rot: neg(p.rot), tincl: neg(p.tincl), trot: neg(p.trot),
    brasG: p.brasD, brasD: p.brasG, jambeG: p.jambeD, jambeD: p.jambeG,
    cote: p.cote && (p.cote === 'G' ? 'D' : 'G'),
    en: p.en && [p.en[0], p.en[1], p.cote ? p.en[2] : -p.en[2]],
  };
  for (const k of Object.keys(r) as (keyof PoseDef)[]) if (r[k] === undefined) delete r[k];
  return r;
}
