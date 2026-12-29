// What is heard during a session, laid out on its timeline: the voice, and the sounds that mark the
// tempo. Pure: the same session always gives the same list.
import type { Etape, Exercice, ModuleExercices, Seance } from '../contrat';
import { cloture, ouverture, type Frise, type Segment } from './frise';

export interface Evenement {
  t: number;
  type: 'voix' | 'son' | 'souffle';
  /** voice: key of the recording; sound: its name; breath: its file */
  cle: string;
  /** seconds */
  s: number;
  /** 0..1, on top of the bus volume */
  gain?: number;
  /** voice: which saying of it this is, from 0: another recording each time, where there are several */
  n?: number;
}

export interface OptionsEvenements {
  exercice(id: string): Exercice | undefined;
  /** length of the nth recording that says what is expected, of the longest when n is not told; null when
   *  there is none: it is left out */
  duree(cle: string, n?: number): number | null;
  /** a breath as long as a phase of `s` seconds, or a little shorter; `n`: another one each time */
  souffle?(sens: 'inspire' | 'expire', s: number, n: number): { cle: string; s: number } | null;
  /** what is taken, kept or put down from one step to the next */
  accessoires?: ModuleExercices['accessoiresDe'];
  /** how many times the person has already done this exercise: what they know is not said again */
  dejaFait(ex: string): number;
}

/** From this many times on, how to do it is not said again, only the name, the position, the side and two
 *  reminders; from SU times on, or a second time in the same session, no position and a single reminder. */
export const CONNU = 4;
export const SU = 10;
/** The two countdowns, one note a second: rising to the effort, falling to its end. */
export const DEPART = 3;
export const COMPTE = 5;
export const decompte = (nom: 'depart' | 'compte', n: number, fin: number, gain = 1): Evenement[] =>
  Array.from({ length: n }, (_, i) => ({ t: fin - n + i, type: 'son' as const, cle: `${nom}-${n - i}`, s: 0, gain }));
export const estDecompte = (cle: string) => /^(depart|compte)-/.test(cle);
/** silence kept between two sentences, and before a sentence is allowed to end in a transition */
const ECART = 0.45;
const ENTRE_CONSEILS = 11;
/** an effort longer than that is a long moment alone: a word now and then, and halfway through (s) */
const LONGUE = 180;
const ENTRE_REPERES = 120;
/** the voice waits for the sound that opens a step */
const APRES_SON = 0.9;

/** What is said of the equipment, before and after the name of the exercise: every time, however well it
 *  is known. Weights kept without a word look like a mistake. */
export const estAccessoire = (cle: string) => /\.(avec|garder|poser)\./.test(cle);
function accessoires(o: Pick<OptionsEvenements, 'accessoires'>, e: Etape, avant?: Etape): { avant: string[]; apres: string[] } {
  const { poser, prendre, garder } = o.accessoires?.(e, avant) ?? { poser: [], prendre: [], garder: [] };
  return { avant: poser.map((a) => `app.poser.${a}`), apres: [...garder.map((a) => `app.garder.${a}`), ...prendre.map((a) => `${e.ex}.avec.${a}`)] };
}

/** The first words and the last ones: without a mat there is none to settle on, nor to get up from. */
export const deSeance = (quoi: 'debut' | 'fin', s: Seance) => (s.tapis === false ? `app.${quoi}.debout` : `app.${quoi}`);

/** Seconds to say these one after the other, with a silence after each. */
const parole = (cles: string[], duree: OptionsEvenements['duree']) => cles.reduce((a, cle) => a + (duree(cle) ?? -ECART) + ECART, 0);

/** The session, with room for the voice before each exercise: whoever composed it could only guess how
 *  long the sentences are. They end before the three notes of the start. */
export function laisserParler(s: Seance, o: Pick<OptionsEvenements, 'accessoires' | 'duree' | 'dejaFait'>): Seance {
  const vus = new Set<string>();
  const etapes = s.etapes.map((e, i) => {
    const avant = s.etapes[i - 1];
    const deja = vus.has(e.ex);
    vus.add(e.ex);
    const outils = accessoires(o, e, avant);
    const autreCote = avant?.ex === e.ex;
    if (autreCote && !outils.apres.length) return e; // a word is enough
    const dits = autreCote ? ['app.cote', ...outils.apres] : [...outils.avant, `${e.ex}.nom`, ...outils.apres];
    if (!autreCote) {
      if (e.bloc === 'retour' && avant?.bloc !== 'retour') dits.unshift('app.retour');
      if (!deja && o.dejaFait(e.ex) < CONNU) dits.push(`${e.ex}.position`);
      if (e.cote) dits.push(`app.cote.${e.cote}`);
    }
    const prep = Math.ceil((i || s.seule ? APRES_SON : 0) + parole(dits, o.duree) - ECART + DEPART);
    return prep > e.prep ? { ...e, prep } : e;
  });
  return etapes.every((e, i) => e === s.etapes[i]) ? s : { ...s, etapes };
}

export function evenementsDe(f: Frise, o: OptionsEvenements): Evenement[] {
  const out: Evenement[] = [];
  let libre = 0; // when the voice is free again
  const son = (nom: string, t: number, gain = 1) => out.push({ t, type: 'son', cle: nom, s: 0, gain });
  const dites = new Map<string, number>();
  /** Says it at t, or as soon as the voice is free; not at all if it would end after `max`. */
  const dire = (cle: string, t: number, max = Infinity): boolean => {
    const quoi = cle.replace(/^.*\.(?=phase\.)/, ''); // « Montez. » is said in many exercises
    const n = dites.get(quoi) ?? 0;
    const s = o.duree(cle, n);
    if (s == null) return false;
    const a = Math.max(t, libre);
    if (a + s > max) return false;
    out.push({ t: a, type: 'voix', cle, s, n });
    dites.set(quoi, n + 1);
    libre = a + s + ECART;
    return true;
  };

  const vus = new Map<string, number>(); // said earlier in this session
  const souffles = { inspire: 0, expire: 0 };
  f.segments.forEach((seg, i) => {
    const { etape, t0, te, t1, cycle, tenue } = seg;
    const ex = o.exercice(etape.ex);
    const id = etape.ex;
    const avant = f.segments[i - 1]?.etape;
    const autreCote = !!avant && avant.ex === id && avant.cote !== etape.cote;
    const deja = o.dejaFait(id);
    const rang = vus.get(id) ?? 0;
    const encore = rang > 0;
    const connu = encore || deja >= CONNU;
    vus.set(id, rang + 1);

    // --- getting into place
    let t = t0 + APRES_SON;
    if (i === 0) {
      son('debut', t0);
      if (!f.seance.seule) dire(deSeance('debut', f.seance), t0 + 1.4, te);
      t = Math.max(t, t0 + ouverture(f.seance));
    } else son(autreCote ? 'cote' : 'change', t0);
    const retour = etape.bloc === 'retour' && avant?.bloc !== 'retour';
    const outils = accessoires(o, etape, avant);
    if (autreCote) {
      if (!dire('app.cote', t, te - DEPART - parole(outils.apres, o.duree))) dire(`app.cote.${etape.cote}`, t); // else the shorter one
      for (const c of outils.apres) dire(c, t); // the weight goes to the other hand
    } else {
      // only where it leaves the room for what comes next
      const cote = etape.cote ? [`app.cote.${etape.cote}`] : [];
      const suite = [`${id}.nom`, ...outils.apres, ...(connu ? [] : [`${id}.position`]), ...cote];
      for (const c of outils.avant) dire(c, t);
      if (retour) dire('app.retour', t, te - DEPART - parole(suite, o.duree));
      dire(`${id}.nom`, t);
      for (const c of outils.apres) dire(c, t);
      if (!connu) dire(`${id}.position`, t);
      else if (!encore && deja < SU) dire(`${id}.position`, t, te - DEPART - parole(cote, o.duree)); // only where it leaves the countdown clear
      for (const c of cote) dire(c, t, te + 1);
    }
    if (te - t0 >= 4) out.push(...decompte('depart', DEPART, te));

    // --- effort, held or repeated: its end is counted down, and nothing is said over it
    const phases = etape.phases;
    const compte = t1 - te >= 2 * COMPTE ? COMPTE : 3;
    const calme = t1 - compte;
    out.push(...decompte('compte', compte, t1));
    if (tenue) son('phase-a', te);
    else {
      const reps = Math.round((t1 - te) / cycle);
      for (let r = 0; r < reps; r++) {
        let p0 = te + r * cycle;
        phases.forEach((p, k) => {
          // a phase shorter than a second would rattle: only the beginning of the movement is marked
          if (k === 0 || p.s >= 1) son(marque(p.souffle, k), p0, (k === 0 ? 1 : 0.8) * (p0 < calme ? 1 : 0.6));
          p0 += p.s;
        });
      }
    }
    if (!connu) dire(`${id}.action`, te + 0.4, calme);
    // the rhythm said out loud, on the first repetitions, where there is room for it
    if (!tenue && !connu) {
      for (let r = 0; r < 3; r++) {
        let p0 = te + r * cycle;
        phases.forEach((p) => {
          const s = p.dire ? o.duree(`${id}.phase.${p.id}`) : null;
          if (s != null && libre <= p0 + 0.05) dire(`${id}.phase.${p.id}`, p0 + 0.05, Math.min(p0 + p.s + 1, calme));
          p0 += p.s;
        });
      }
    }
    // the reminders: all there is room for while one learns, then two, then one, as a coach says less and less.
    // Spread over the effort then, where attention fades; each time begins with another, and they all come back
    const n = ex?.paroles.conseils.length ?? 0;
    const appris = deja >= CONNU;
    const combien = appris ? Math.min(n, deja < SU && !encore ? 2 : 1) : n;
    const longue = t1 - te >= LONGUE;
    const fin = Math.min(calme - 0.3, tenue ? Infinity : t1 - cycle);
    let c = Math.max(te + (connu ? 4 : 6), libre + 3);
    const conseil = (k: number) => `${id}.conseil.${(k + deja + rang) % n}`;
    let k = 0;
    for (; k < combien; k++) {
      const s = o.duree(conseil(k));
      if (s == null) continue;
      if (appris && !longue) c = Math.max(c, Math.min(te + ((t1 - te) * (k + 1)) / (combien + 1), fin - s));
      if (c + s > fin) break;
      dire(conseil(k), c);
      c = Math.max(c + ENTRE_CONSEILS, libre + 4);
    }
    // a long one: a word every two minutes, as a breath out begins, and halfway through
    if (longue) {
      const milieu = te + (t1 - te) / 2;
      const rang = Math.floor((milieu - c) / ENTRE_REPERES);
      for (let j = -Math.max(0, rang); j <= Math.max(0, rang); j++) {
        const p = expiration(seg, milieu + j * ENTRE_REPERES) + 0.4;
        if (p > Math.max(c, libre) + 30 && p < t1 - 45) dire(j || o.duree('app.moitie') == null ? conseil(k++) : 'app.moitie', p, calme);
      }
    }
    if (tenue && t1 - te >= 40) dire('app.encore.10', t1 - 10.5, calme);
    if (!tenue && cycle >= 3 && (t1 - te) / cycle >= 4) dire('app.derniere', t1 - cycle, calme);

    // she breathes along, as the halo does: never while she speaks, nor over the countdown
    const dit = out.filter((e) => e.type === 'voix' && e.t + e.s > te);
    const respirer = (sens: 'inspire' | 'expire', a: number, s: number) => {
      const b = a + s <= calme && !dit.some((e) => e.t < a + s && e.t + e.s > a - 0.2) ? o.souffle?.(sens, s, souffles[sens]) : null;
      if (!b) return;
      out.push({ t: a, type: 'souffle', cle: b.cle, s: b.s });
      souffles[sens]++;
    };
    const { respiration } = seg;
    let dernier = respiration.at(-1)!.sens;
    for (let a = te; a < calme; ) for (const { sens, s } of respiration) {
      if (sens && (sens !== dernier || a === te)) respirer(sens, a, s);
      dernier = sens ?? dernier;
      a += s;
    }
  });

  const fin = f.total - cloture(f.seance);
  if (f.segments.length) {
    son(f.seance.seule ? 'change' : 'fin', fin);
    if (!f.seance.seule) dire(deSeance('fin', f.seance), fin + 1.6);
  }
  return out.sort((a, b) => a.t - b.t);
}

/** The beginning of the breath out nearest to t. */
function expiration({ te, respiration }: Segment, t: number): number {
  const tour = respiration.reduce((a, x) => a + x.s, 0);
  let avant = 0;
  for (const { sens, s } of respiration) {
    if (sens === 'expire') break;
    avant += s;
  }
  return te + avant + Math.round((t - te - avant) / tour) * tour;
}

/** One sound for breathing in, one for breathing out; first and other phases when not told. */
function marque(souffle: string | null | undefined, k: number): string {
  if (souffle === 'inspire') return 'phase-a';
  if (souffle === 'expire') return 'phase-b';
  return k % 2 ? 'phase-b' : 'phase-a';
}
