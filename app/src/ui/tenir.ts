// What has just been touched stays where it is: under the finger, or under the eyes with a remote. What
// opens, folds or changes above it is made up for by the scroll of its panel.
const TOUCHABLE = 'button, summary, label, a';
const doux = () => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth');

/** `boite`: what scrolls. */
export function tenir(boite: HTMLElement): () => void {
  const toucher = (ev: Event) => {
    const b = (ev.target as Element).closest<HTMLElement>(TOUCHABLE);
    if (!b) return;
    const y = b.getBoundingClientRect().top;
    // drawn again by then, and not yet seen
    requestAnimationFrame(() => {
      if (!b.isConnected || !boite.isConnected) return;
      const voulu = boite.scrollTop + b.getBoundingClientRect().top - y;
      // what is left is now too short to scroll that far: room is made under it
      const h = boite.clientHeight;
      boite.style.setProperty('--reste', `${h}px`);
      const manque = voulu - (boite.scrollHeight - 2 * h);
      boite.style.setProperty('--reste', `${Math.max(0, Math.ceil(manque))}px`);
      if (Math.abs(voulu - boite.scrollTop) > 0.5) boite.scrollTop = voulu;
      if (b.getAttribute('aria-expanded') === 'true' || (b.matches('summary') && b.closest('details')!.open)) montrer(b);
    });
  };
  /** What has just opened under it is brought into view, no further than needed to read its beginning. */
  const montrer = (b: HTMLElement) => {
    const { top, bottom, height } = boite.getBoundingClientRect();
    const r = b.getBoundingClientRect();
    const ouvert = b.closest('li, details')!.getBoundingClientRect().bottom;
    const monte = Math.min(ouvert, r.bottom + height * 0.5) - bottom;
    if (monte > 0) boite.scrollBy({ top: Math.min(monte, r.top - top - 8), behavior: doux() });
  };
  boite.addEventListener('click', toucher, true);
  return () => boite.removeEventListener('click', toucher, true);
}
