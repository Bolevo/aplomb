// Arrows move from one button to the next, as a television's remote expects (its other key is Enter).
// Browsers leave this to the page: without it, only Tab, which remotes do not have, goes anywhere.

export type Sens = 'ArrowLeft' | 'ArrowRight' | 'ArrowUp' | 'ArrowDown';
export const estFleche = (k: string): k is Sens => /^Arrow(Left|Right|Up|Down)$/.test(k);

const CIBLES = 'button:not(:disabled), a[href], input:not([type=file]), select, summary, [tabindex="0"]';
/** Straight ahead first: a step aside costs this many times a step forward. */
const ECART = 2.5;

type Boite = Pick<DOMRect, 'left' | 'right' | 'top' | 'bottom'>;

/** The nearest of `boites` in a direction from `de`, or -1. Pure. */
export function voisin(de: Boite, boites: Boite[], sens: Sens): number {
  // seen so that every direction is « downwards »
  const tourner = ({ left, right, top, bottom }: Boite): Boite =>
    sens === 'ArrowDown' ? { left, right, top, bottom } : sens === 'ArrowUp' ? { left, right, top: -bottom, bottom: -top } : sens === 'ArrowRight' ? { left: top, right: bottom, top: left, bottom: right } : { left: top, right: bottom, top: -right, bottom: -left };
  const a = tourner(de);
  let mieux = -1;
  let moindre = Infinity;
  boites.forEach((x, i) => {
    const b = tourner(x);
    // it must be further on, by its far edge and by its middle
    if (b.bottom <= a.bottom + 1 || b.top + b.bottom <= a.top + a.bottom + 2) return;
    const avance = Math.max(0, b.top - a.bottom);
    const cote = Math.max(0, b.left - a.right, a.left - b.right);
    const travers = Math.abs((b.left + b.right) / 2 - (a.left + a.right) / 2);
    const cout = avance + ECART * cote + 0.1 * travers;
    if (cout < moindre) {
      moindre = cout;
      mieux = i;
    }
  });
  return mieux;
}

/** Moves the focus, within `zone` (a selector); from nowhere, it goes to `depart`. False when there is
 *  nothing that way. */
export function allerVers(sens: Sens, zone: string, depart: HTMLElement | null): boolean {
  const l = [...document.querySelectorAll<HTMLElement>(CIBLES)].filter((e) => e.closest(zone) && e.tabIndex >= 0 && (e.checkVisibility?.() ?? e.offsetParent !== null));
  const ici = document.activeElement as HTMLElement | null;
  const de = ici && l.includes(ici) ? ici : null;
  let vers = de ? null : (depart ?? l[0]);
  if (de) {
    const autres = l.filter((e) => e !== de);
    const i = voisin(de.getBoundingClientRect(), autres.map((e) => e.getBoundingClientRect()), sens);
    vers = autres[i] ?? null;
  }
  if (!vers) return false;
  vers.focus({ preventScroll: true });
  vers.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  return true;
}
