// A picture too fine for the device (a television, an old phone) is drawn less often than the eye
// wants. From the time between images, says how fine it can be, from 1 down to 0.5.
import { chez } from '../donnees/garde';

const LOT = 45;
/** the longest of each lot, left out: a sound being read, a message coming in */
const ACCIDENTS = 3;
/** ms between two images, on average, above which the movement is no longer smooth: 46 a second. A screen
 *  shows an image or waits for its next turn, so the average tells what the median hides; and one of
 *  50 Hz, as televisions have, is not slow. */
const LENT = 21.5;
const PAS = [1, 0.75, 0.5];
/** a tab coming back, a pause of the page: not a slow image */
const ABSENCE = 400;

export function mesureFinesse(changer: (k: number) => void) {
  let lot: number[] = [];
  let rang = 0;
  let avant = 0; // before the last step down
  let fini = false;
  return (ecart: number) => {
    if (fini || ecart > ABSENCE) return;
    lot.push(ecart);
    if (lot.length < LOT) return;
    const gardes = lot.sort((a, b) => a - b).slice(0, LOT - ACCIDENTS);
    const m = gardes.reduce((a, b) => a + b) / gardes.length;
    lot = [];
    // fewer pixels changed nothing: they were not the cause, the fine picture comes back
    if (rang && avant && m > avant * 0.88) {
      changer(PAS[--rang]);
      fini = true;
      return;
    }
    avant = 0;
    if (m <= LENT) return;
    if (rang === PAS.length - 1) {
      fini = true;
      return;
    }
    avant = m;
    changer(PAS[++rang]);
  };
}

const CLE = chez('fluidite');
/** How the last session was drawn on this device, written small next to the version: the only way to know
 *  how a real phone or television does. */
export function mesureFluidite() {
  let n = 0;
  let ms = 0;
  return {
    debut: () => void (n = ms = 0),
    image(ecart: number) {
      if (ecart > ABSENCE) return;
      n++;
      ms += ecart;
    },
    garder(finesse: number) {
      if (ms < 10_000) return;
      try {
        localStorage.setItem(CLE, JSON.stringify({ parSeconde: Math.round((n * 1000) / ms), finesse }));
      } catch {
        /* storage refused: not known */
      }
    },
  };
}
/** « 60 images/s », and how much finer the picture could have been; empty before the first session. */
export function fluidite(): string {
  try {
    const f = JSON.parse(localStorage.getItem(CLE) ?? 'null') as { parSeconde: number; finesse: number } | null;
    if (!f) return '';
    return `${Number(f.parSeconde)} images/s${f.finesse < 1 ? `, finesse ${Math.round(f.finesse * 100)} %` : ''}`;
  } catch {
    return '';
  }
}
