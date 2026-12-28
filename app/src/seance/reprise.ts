// Starting again after a pause. The person has a phone to put down, a plank to take up again: the
// effort does not go on at once, nor from the middle of a movement or of a sentence.
import { decompte, DEPART, type Evenement } from './evenements';
import { segmentA, type Frise } from './frise';

/** Seconds to get back into place. */
export const ELAN = 5;

/** Where to start again after a pause at t, and the run-up before the session goes on from there.
 *  A repetition starts again from its beginning; a hold goes on for what was left of it. */
export function repriseA(f: Frise, evenements: Evenement[], t: number): { t: number; elan: number } {
  const s = segmentA(f, t);
  if (t >= s.t1) return { t, elan: 0 };
  if (t >= s.te) return { t: s.tenue ? t : s.te + Math.floor((t - s.te) / s.cycle + 1e-6) * s.cycle, elan: ELAN };
  // getting into place: with time enough left for it, and the sentence said again
  const x = Math.max(s.t0, Math.min(t, s.te - ELAN));
  const phrase = evenements.find((e) => e.type === 'voix' && e.t < x && e.t + e.s > x);
  return { t: phrase ? Math.max(s.t0, phrase.t - 0.2) : x, elan: 0 };
}

/** What is heard during the run-up to t. */
export const evenementsElan = (t: number, elan: number, duree: (cle: string, n: number) => number | null): Evenement[] => {
  const n = Math.floor(t); // another way of saying it from one pause to the next
  const s = duree('app.reprise', n);
  return [
    ...(s != null && s < elan - 1 ? [{ t: t - elan + 0.4, type: 'voix' as const, cle: 'app.reprise', s, n }] : []),
    ...decompte('depart', DEPART, t),
  ];
};
