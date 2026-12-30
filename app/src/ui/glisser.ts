// What a finger expects of a sheet: pulled up from its edge, it opens; pulled down, it follows the
// finger and closes. Everything done so can also be done with a touch.
import type { TargetedPointerEvent } from 'preact';

type Pointeur = TargetedPointerEvent<HTMLElement>;
const couchee = () => matchMedia('(min-aspect-ratio: 1/1)').matches; // panels then come from the side
/** let go lower than that (px), or faster (px/ms), it closes */
const LOIN = 90;
const VITE = 0.5;

/** For the handle of a sheet (the closest `[data-feuille]`). */
export function tirerVersLeBas(fermer: () => void) {
  let de: { y: number; t: number; feuille: HTMLElement } | null = null;
  const lacher = (e: Pointeur, annule: boolean) => {
    if (!de) return;
    const { y, t, feuille } = de;
    de = null;
    const dy = e.clientY - y;
    if (Math.abs(dy) > 8) {
      const el = e.currentTarget;
      const stop = (ev: Event) => ev.stopPropagation();
      el.addEventListener('click', stop, { capture: true, once: true });
      setTimeout(() => el.removeEventListener('click', stop, true), 0);
    }
    if (!annule && (dy > LOIN || (dy > 24 && dy / Math.max(1, e.timeStamp - t) > VITE))) {
      feuille.style.transform = '';
      feuille.style.animation = '';
      feuille.style.transition = '';
      return fermer();
    }
    feuille.style.transition = 'transform 0.25s';
    feuille.style.transform = '';
  };
  return {
    onPointerDown: (e: Pointeur) => {
      const feuille = e.currentTarget.closest<HTMLElement>('[data-feuille]');
      if (!e.isPrimary || !feuille || couchee()) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      feuille.style.transition = 'none';
      feuille.style.animation = 'none';
      de = { y: e.clientY, t: e.timeStamp, feuille };
    },
    onPointerMove: (e: Pointeur) => {
      if (de) de.feuille.style.transform = `translateY(${Math.max(0, e.clientY - de.y)}px)`;
    },
    onPointerUp: (e: Pointeur) => lacher(e, false),
    onPointerCancel: (e: Pointeur) => lacher(e, true),
  };
}

/** For what opens a sheet: pulled up, as well as touched. */
export function tirerVersLeHaut(ouvrir: () => void) {
  let y = 0;
  return {
    onClick: ouvrir,
    onPointerDown: (e: Pointeur) => {
      if (!e.isPrimary) return;
      y = e.clientY;
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerUp: (e: Pointeur) => void (e.isPrimary && y - e.clientY > 30 && ouvrir()),
  };
}
