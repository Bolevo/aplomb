// The session laid out in time. Pure: from a session and a second, says what is going on.
import type { Etape, Pose, Seance } from '../contrat';

/** Seconds added before the first step (the opening bowl) and after the last one (the closing one).
 *  Whole seconds, like every time in a session: the music has one beat per second. */
export const OUVERTURE = 6;
export const CLOTURE = 7;
/** An exercise tried on its own begins and ends at once. */
export const ouverture = (s: Seance) => (s.seule ? 0 : OUVERTURE);
export const cloture = (s: Seance) => (s.seule ? 3 : CLOTURE);
/** A hold has no rhythm of its own: the breath it shows, [in, out] in seconds, unless it says. */
export const SOUFFLE_TENUE: [number, number] = [4, 4];
/** A movement faster than a breath (running on the spot) has a runner's: two steps in, two steps out. */
const SOUFFLE_VIF: [number, number] = [1, 1];

/** One breath in or out, or a pause in it. */
export interface Souffle {
  sens: 'inspire' | 'expire' | null;
  s: number;
}

/** One step in time: getting into place from t0, effort from te to t1. */
export interface Segment {
  i: number;
  etape: Etape;
  t0: number;
  te: number;
  t1: number;
  /** length of one cycle (the whole effort for a hold) */
  cycle: number;
  tenue: boolean;
  /** the breath of the effort, over and over from te */
  respiration: Souffle[];
}

export interface Frise {
  seance: Seance;
  segments: Segment[];
  total: number;
}

export type Partie = 'prep' | 'effort' | 'fin';

export interface Instant {
  i: number;
  segment: Segment;
  partie: Partie;
  /** seconds left in this part */
  reste: number;
  /** seconds since its beginning */
  ecoule: number;
  phase: number;
  avance: number;
  souffle: number;
  /** repetition under way (from 0) and how many; 1 for a hold */
  rep: number;
  reps: number;
}

export function friseDe(seance: Seance): Frise {
  let t = 0;
  const segments = seance.etapes.map((etape, i): Segment => {
    const t0 = t;
    const te = t0 + (i === 0 ? ouverture(seance) : 0) + Math.max(0, etape.prep);
    const t1 = te + Math.max(1, etape.duree);
    const tenue = etape.phases.length === 0 || etape.phases.some((p) => p.tenue);
    const cycle = tenue ? t1 - te : Math.max(0.5, sum(etape.phases.map((p) => p.s)));
    t = t1;
    return { i, etape, t0, te, t1, cycle, tenue, respiration: respirationDe(etape, tenue) };
  });
  return { seance, segments, total: t + (segments.length ? cloture(seance) : 0) };
}

const sum = (l: number[]) => l.reduce((a, b) => a + b, 0);
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
/** 0 → 1, soft at both ends: a breath */
const doux = (x: number) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(x, 0, 1));

export function segmentA(f: Frise, t: number): Segment {
  let k = f.segments.length - 1;
  while (k > 0 && t < f.segments[k].t0) k--;
  return f.segments[k];
}

/** A hold breathes on its own; a movement breathes with its phases, those that follow each other in the
 *  same direction being one breath. */
function respirationDe({ phases }: Etape, tenue: boolean): Souffle[] {
  const regulier = ([inspire, expire]: [number, number]): Souffle[] => [
    { sens: 'inspire', s: inspire },
    { sens: 'expire', s: expire },
  ];
  if (tenue) return regulier(phases[0]?.respiration ?? SOUFFLE_TENUE);
  if (phases.every((p) => p.s < 1)) return regulier(SOUFFLE_VIF);
  const l: Souffle[] = [];
  for (const { souffle, s } of phases) {
    const avant = l.at(-1);
    if (avant && avant.sens === (souffle ?? null)) avant.s += s;
    else l.push({ sens: souffle ?? null, s });
  }
  return l;
}

/** How full the lungs are, 0..1, e seconds into the effort. */
function souffleA(l: Souffle[], e: number): number {
  let r = e % sum(l.map((x) => x.s));
  let k = 0;
  while (k < l.length - 1 && r >= l[k].s) r -= l[k++].s;
  // full after breathing in, empty after breathing out, else as it was left
  const vers = (n: number) => {
    for (let j = 0; j < l.length; j++) {
      const { sens } = l[(n - j + 2 * l.length) % l.length];
      if (sens) return sens === 'inspire' ? 1 : 0;
    }
    return 0.5;
  };
  return lerp(vers(k - 1), vers(k), doux(r / l[k].s));
}

export function instantA(f: Frise, t: number): Instant {
  const segment = segmentA(f, t);
  const { etape, t0, te, t1, cycle, tenue, respiration, i } = segment;
  const reps = tenue ? 1 : Math.max(1, Math.round((t1 - te) / cycle));
  const base = { i, segment, rep: 0, reps };
  const calme = etape.phases[0]?.respiration;
  // in place, waiting for the start: the first position, breathing quietly
  if (t < te) {
    const souffle = lerp(soufflePaisible(t - te, calme), souffleA(respiration, 0), clamp((t - te + 2) / 2, 0, 1));
    return { ...base, partie: 'prep', reste: te - t, ecoule: t - t0, phase: 0, avance: tenue ? 1 : 0, souffle };
  }
  if (t >= t1) {
    // over: the position held at the end
    return { ...base, partie: 'fin', reste: Math.max(0, f.total - t), ecoule: t - t1, rep: reps - 1, phase: Math.max(0, etape.phases.length - 1), avance: 1, souffle: soufflePaisible(t - te, calme) };
  }
  const e = t - te;
  const souffle = souffleA(respiration, e);
  if (tenue) return { ...base, partie: 'effort', reste: t1 - t, ecoule: e, phase: 0, avance: 1, souffle };
  const rep = Math.min(reps - 1, Math.floor(e / cycle));
  let r = e - rep * cycle;
  let k = 0;
  while (k < etape.phases.length - 1 && r >= etape.phases[k].s) r -= etape.phases[k++].s;
  const p = etape.phases[k];
  const avance = clamp(r / Math.max(0.05, p.s), 0, 1);
  return { ...base, partie: 'effort', reste: t1 - t, ecoule: e, rep, phase: k, avance, souffle };
}

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export function soufflePaisible(t: number, [i, e]: [number, number] = SOUFFLE_TENUE): number {
  const c = Math.max(1, i + e);
  const r = ((t % c) + c) % c;
  return r < i ? doux(r / i) : 1 - doux((r - i) / e);
}

/** Where the character is at t: a pose, and, while getting into place, the one it comes from. */
export function posesA(f: Frise, t: number, placement = 3.5): { pose: Pose; depuis?: Pose; melange?: number } {
  const now = instantA(f, t);
  const { segment } = now;
  const pose: Pose = { ...posture(segment.etape, t), phase: now.phase, avance: now.avance, souffle: now.souffle };
  if (now.partie !== 'prep') return { pose };
  if (f.seance.seule && segment.i === 0) return { pose }; // already shown above the list
  // the move takes the time it needs, but the character is there before the effort begins
  const debut = segment.t0 + (segment.i === 0 ? OUVERTURE * 0.5 : 0.4);
  const long = Math.min(placement, Math.max(0.5, segment.te - debut - 0.6));
  const melange = clamp((t - debut) / long, 0, 1);
  if (melange >= 1) return { pose };
  const avant = f.segments[segment.i - 1];
  return { pose, depuis: avant ? { ...postureFinale(avant.etape, t), souffle: now.souffle } : poseAccueil(t), melange };
}

/** The first position of a step, and the last one. */
const posture = (e: Etape, t: number): Pose => ({ ex: e.ex, cote: e.cote, phase: 0, avance: 0, souffle: 0.5, t, ...(e.avec?.length ? { avec: e.avec } : {}) });
const postureFinale = (e: Etape, t: number): Pose => ({ ...posture(e, t), phase: Math.max(0, e.phases.length - 1), avance: 1 });

/** What the character goes through to get in place for step i; after the last step, back to sitting. */
export function passageVers(f: Frise, i: number): [Pose, Pose] {
  const avant = f.segments[i - 1];
  const vers = f.segments[i];
  return [avant ? postureFinale(avant.etape, 0) : poseAccueil(0), vers ? posture(vers.etape, 0) : poseAccueil(0)];
}

/** Sitting quietly: before a session, and after. */
export const poseAccueil = (t: number): Pose => ({ ex: 'accueil', phase: 0, avance: 1, souffle: soufflePaisible(t), t });

/** The two sides of an exercise, side by side in the session, are one line on screen. */
export interface Ligne {
  ex: string;
  debut: number; // index of its first step
  n: number; // how many steps
  duree: number; // effort, all of its steps
}
export function lignesDe(s: Seance): Ligne[] {
  const out: Ligne[] = [];
  s.etapes.forEach((e, i) => {
    const l = out[out.length - 1];
    if (l && l.ex === e.ex) {
      l.n++;
      l.duree += e.duree;
    } else out.push({ ex: e.ex, debut: i, n: 1, duree: e.duree });
  });
  return out;
}
