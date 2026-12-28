// Which music each step of a session takes. Pure.
import type { Bloc, Etape } from '../contrat';
import type { Frise } from './frise';

export type Sorte = Bloc | 'elan';
/** The calm music gives way for a moment to the other calm one of the same mood, when the calm lasts
 *  longer than that (s), or than one round of it; it comes back for at least that long. */
const LASSE = 300;
const RETOUR = 120;

/** One for each step. `tour`: seconds one round of a music lasts, 0 when there is none. */
export function sortesDe({ segments }: Frise, sorteDe: (e: Etape) => Sorte, tour: (s: Sorte) => number): Sorte[] {
  const l = segments.map((g) => sorteDe(g.etape));
  const long = tour('eveil');
  if (!long) return l;
  let depuis = 0;
  for (let i = 0; i < l.length; i++) {
    if (l[i] !== 'retour') continue;
    if (l[i - 1] !== 'retour') depuis = segments[i].t0;
    if (segments[i].t0 - depuis < Math.max(LASSE, tour('retour'))) continue;
    // changes fall with those of the exercises, and the calm ends as it began
    const suite = l.findIndex((s, k) => k > i && s !== 'retour');
    const fin = suite < 0 ? l.length : suite;
    const revenir = segments.findIndex((g, k) => k > i && k < fin && g.t0 - segments[i].t0 >= long);
    if (revenir < 0 || segments[fin - 1].t1 - segments[revenir].t0 < RETOUR) continue;
    l.fill('eveil', i, revenir);
    i = revenir - 1;
  }
  return l;
}
