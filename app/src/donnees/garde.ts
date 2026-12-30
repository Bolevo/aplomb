/** The name of what the app keeps on the device: it bears the address the app is served at. All the pages of a site share one
 *  store, and two versions of the app on the same site (a copy to try things in) must not touch what is the other's. */
const POUR = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('pour');
const PROFIL = POUR && /^[a-zA-Z0-9_-]{1,24}$/.test(POUR) ? `?pour=${POUR}` : '';
const ICI = (typeof document === 'undefined' ? '/' : new URL('.', document.baseURI).pathname) + PROFIL;
export const chez = (nom: string) => `${ICI}#${nom}`;

// One value kept on the device under its own name. The device can refuse (private window, no room left):
// the value then lasts for this visit only.
export function gardeDe<T>(nom: string, lire: (brut: unknown) => T) {
  const cle = chez(nom);
  /** what the device held the last time this window looked, or wrote */
  let vu: string | null = null;
  const regarder = () => {
    try {
      vu = localStorage.getItem(cle);
    } catch {
      vu = null;
    }
    return vu;
  };
  return {
    charger(): T {
      try {
        return lire(JSON.parse(regarder() ?? 'null'));
      } catch {
        return lire(null);
      }
    },
    /** null: nothing left to keep. */
    garder(v: T | null) {
      try {
        if (v === null) localStorage.removeItem(cle);
        else localStorage.setItem(cle, JSON.stringify(v));
      } catch {
        /* refused */
      }
      regarder();
    },
    /** Another window has written it since. */
    change: () => vu !== regarder(),
  };
}
/** Everything the app keeps this way. */
export function effacerTout() {
  try {
    for (const cle of Object.keys(localStorage)) if (cle.startsWith(chez(''))) localStorage.removeItem(cle);
  } catch {
    /* refused: nothing is kept */
  }
}
