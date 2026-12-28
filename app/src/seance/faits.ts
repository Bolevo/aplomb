import type { Frise } from './frise';

/** Adds to `faits` (seconds of effort done, per step) what was played from a to b. */
export function ajouterFaits(f: Frise, faits: number[], a: number, b: number): number[] {
  if (!(b > a)) return faits;
  const out = f.segments.map((_, i) => faits[i] ?? 0);
  for (const s of f.segments) {
    const d = Math.min(b, s.t1) - Math.max(a, s.te);
    if (d > 0) out[s.i] = Math.min(s.t1 - s.te, out[s.i] + d);
  }
  return out;
}
