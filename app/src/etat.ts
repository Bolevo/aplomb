// The state of the app: one screen, a few signals, and what the person can do in it. What they have
// chosen, and the session made from it: choix.ts.
import { batch, computed, effect, signal } from '@preact/signals';
import { actuelle, demande, garder, historique, inconnus, jour, modifierSeance, ouvrirChoix, pourLaVoix, preparee, reglages, relireChoix, retoucher } from './choix';
import type { Bloc, Etape, Ressenti, Seance, SeanceFaite } from './contrat';
import { chargerEnCours, CLE_EN_COURS, garderEnCours, type EnCours } from './donnees/enCours';
import { effacerTout } from './donnees/garde';
import { oublierTout } from './donnees/historique';
import { ecartJours, jourDe } from './donnees/jour';
import { adresseSon, adresseSouffle, adresseVoix, dureeVoix, exercices, notes, plages, souffle } from './modules';
import { bilanDe, compteCommeFaite, estAuBout, partFaite, tempsPasse } from './seance/bilan';
import { evenementsDe, laisserParler } from './seance/evenements';
import { ajouterFaits } from './seance/faits';
import { cloture, friseDe, instantA, lignesDe, segmentA, type Frise, type Partie } from './seance/frise';
import { sortesDe, type Sorte } from './seance/musique';
import { evenementsElan, repriseA } from './seance/reprise';
import { Moteur, type Lecture } from './son/moteur';
import type { MusiqueVoulue } from './son/musique';
import { SessionMedia } from './son/session';
import { dureeDe, nomDuType } from './ui/textes';

export type Panneau = 'seance' | 'exercices' | 'parcours' | 'reglages' | 'son' | 'arret' | 'profil';

// ------------------------------------------------------------------ what is on screen
/** What the device keeps has been read. */
export const pret = signal(false);
/** The session under way, as it goes; null at rest. */
const enCours = signal<Seance | null>(null);
/** A session has been started and neither finished nor stopped. */
export const enSeance = computed(() => !!enCours.value);
/** The session shown: the one under way, or the next one. */
export const seance = computed<Seance | null>(() => enCours.value ?? (pret.value ? preparee.value : null));
export const enLecture = signal(false);
export const panneau = signal<Panneau | null>(null);
/** An exercise is being tried on its own: nothing of it is written down, neither what is done nor where it
 *  has come to, and the session of the day waits for its end. */
export const seule = computed(() => !!seance.value?.seule);
/** The session just finished, until the person says how it was or leaves. */
const derniere = signal<string | null>(null);
export const finie = computed<SeanceFaite | null>(() => historique.value.find((s) => s.id === derniere.value && s.compte) ?? null);

export const frise = computed<Frise | null>(() => (seance.value ? friseDe(seance.value) : null));

// the moment under way; they change a few times a second at most, the scene reads the clock itself
export const index = signal(0);
export const partie = signal<Partie>('prep');
export const reste = signal(0);
export const rep = signal(0);
/** Seconds of run-up left, after a pause, before the session goes on; 0 otherwise. */
export const elan = signal(0);
/** The pause the run-up comes from: session time at which the character stood still. */
export let quittee = 0;
let elanPrevu = 0; // shown while the recordings are being loaded

let t = 0; // seconds into the session, when paused
let faits: number[] = [];
let debut = 0;
let compteJusqua = 0; // session time up to which `faits` is counted
/** The session as it was when it was paused. What is changed from there on is a try: going on takes
 *  it up, cancelling it or ending the session drops it. */
let avant: { seance: Seance; t: number; faits: number[] } | null = null;
/** Something has been changed since the pause. */
export const essai = signal(false);
let vuA = 0;

// ------------------------------------------------------------------ sound
let moteur: Moteur | null = null;
const son = () => {
  if (moteur?.fige) {
    moteur.liberer();
    moteur = null;
  }
  if (!moteur) {
    moteur = new Moteur();
    moteur.onFin = () => finir();
    moteur.onInterruption = () => pause();
    moteur.volumes(reglages.value);
  }
  return moteur;
};
const media = new SessionMedia({
  lire: () => enSeance.value && !enLecture.value && void lancer(),
  pause: () => pause(),
  precedent: () => enSeance.value && precedent(),
  suivant: () => enSeance.value && suivant(),
  aller: (x) => enSeance.value && aller(x),
  interrompre: () => pause(),
});

/** Session time heard now (s). */
export const temps = () => (enLecture.value && moteur ? moteur.position() : t);

/** Tried on its own, an exercise is explained in full, however well it is known. */
const pourLEssai = { ...pourLaVoix, dejaFait: () => 0 };
function lectureDe(f: Frise): Lecture {
  const sortes = sortesDe(f, sorteDe, tourDe);
  const evenements = evenementsDe(f, { exercice: (id) => exercices.EXERCICES[id], souffle, ...(f.seance.seule ? pourLEssai : pourLaVoix) });
  return {
    evenements,
    total: f.total,
    elan: (x, s) => evenementsElan(x, s, dureeVoix),
    adresse: ({ type, cle, n }) => (type === 'voix' ? adresseVoix(cle, n) : type === 'son' ? adresseSon(cle) : reglages.value.coupes.includes('respiration') ? undefined : adresseSouffle(cle)),
    musique: (x) => {
      if (x > f.total - cloture(f.seance) * 0.6) return null; // the closing bowl rings alone
      const { i } = segmentA(f, x);
      return musiqueDe(sortes[i], sortes[i]);
    },
  };
}
/** The moods the music comes in. */
export const AMBIANCES: [string, string][] = [...new Map(plages.filter((p) => p.ambiance).map((p) => [p.ambiance!, p.nom]))];
/** The mood of the day: the one chosen, or another one every day. */
const ambianceDuJour = () => {
  const { ambiance } = reglages.value;
  const n = Math.abs(ecartJours('2026-01-01', jour.value));
  return AMBIANCES.some(([a]) => a === ambiance) ? ambiance : AMBIANCES[n % Math.max(1, AMBIANCES.length)]?.[0];
};
const pistesDuJour = () => plages.filter((p) => !p.couche && p.ambiance === ambianceDuJour());
/** Which music a step takes: its part of the session's, or a livelier one, where there is one, for cardio
 *  and the high point of the session. */
const sorteDe = (e: Etape): Sorte => (e.bloc === 'corps' && (e.fort || exercices.EXERCICES[e.ex]?.famille === 'cardio') && pisteDe('elan') ? 'elan' : e.bloc);
const pisteDe = (sorte: Sorte) => pistesDuJour().find((p) => p.bloc === sorte);
const tourDe = (sorte: Sorte) => {
  const [a, b] = pisteDe(sorte)?.boucle ?? [0, 0];
  return b - a;
};
function musiqueDe(sorte: Sorte, bloc: Bloc | 'elan'): MusiqueVoulue {
  const la = (c: { couche?: string; blocs?: (Bloc | 'elan')[] }) => !!c.couche && !reglages.value.coupes.includes(c.couche) && (c.blocs?.includes(bloc) ?? true);
  return { plage: pisteDe(sorte) ?? pistesDuJour()[0] ?? null, couches: plages.filter(la), notes: notes.find(la) ?? null };
}
let lecture: { f: Frise; l: Lecture } | null = null;
const lectureActuelle = () => {
  const f = frise.value!;
  if (lecture?.f !== f) lecture = { f, l: lectureDe(f) };
  return lecture.l;
};

/** What is said and heard in the session shown. */
export const evenementsActuels = () => (frise.value ? lectureActuelle().evenements : []);

// ------------------------------------------------------------------ changes to the session
/** A change to the session shown, under way or not. */
function changer(s: Seance) {
  if (!s.etapes.length || s === seance.value) return;
  const ici = temps();
  s = laisserParler(s, s.seule ? pourLEssai : pourLaVoix);
  if (!enSeance.value) return retoucher(s);
  enCours.value = s;
  if (enLecture.value) son().changer(lectureActuelle());
  else {
    t = Math.min(ici, frise.value!.total - 1);
    essai.value = true;
  }
  noter();
}

/** Another exercise in place of the one at step i (both its sides). Under way: the current one is
 *  left for its replacement, from the beginning. */
export function remplacer(i: number) {
  const s = seance.value;
  if (!s) return;
  const l = lignesDe(s).find((x) => i >= x.debut && i < x.debut + x.n)!;
  const nouvelle = exercices.remplacer(s, l.debut, demande());
  poserA(l.debut, nouvelle);
}
/** The same movement at step i, easier or harder; false when there is nothing beyond. */
export function varier(i: number, sens: -1 | 1): boolean {
  const s = seance.value;
  const v = s && exercices.varier(s, i, sens, demande());
  if (!s || !v || v === s) return false;
  poserA(lignesDe(s).find((x) => i >= x.debut && i < x.debut + x.n)!.debut, v);
  return true;
}
/** What `varier` would give at step i, in a few words: the other movement, or its new dose; null when
 *  there is nothing beyond. */
export function apercu(i: number, sens: -1 | 1): { nom?: string; dose: string } | null {
  const s = seance.value;
  const v = s && exercices.varier(s, i, sens, demande());
  if (!s || !v || v === s) return null;
  const e = v.etapes[lignesDe(s).find((x) => i >= x.debut && i < x.debut + x.n)!.debut];
  return { ...(e.ex !== s.etapes[i].ex ? { nom: exercices.EXERCICES[e.ex].nom } : {}), dose: dureeDe(e.duree) };
}
/** The exercise at step i taken out of today's session, which is shorter. */
export function retirer(i: number) {
  const s = seance.value;
  if (!s) return;
  const l = lignesDe(s).find((x) => i >= x.debut && i < x.debut + x.n)!;
  if (l.n >= s.etapes.length) return;
  const etapes = s.etapes.filter((_, k) => k < l.debut || k >= l.debut + l.n);
  poserA(Math.min(l.debut, etapes.length - 1), { ...s, etapes, minutes: Math.max(1, Math.round((s.minutes * etapes.length) / s.etapes.length)) });
}
function poserA(i: number, s: Seance) {
  const ici = enSeance.value && index.value >= i;
  if (enSeance.value) {
    compter();
    // steps after the change have not been done yet, except when the person went back
    faits = faits.slice(0, i);
  }
  changer(s);
  if (ici) aller(frise.value!.segments[Math.min(i, s.etapes.length - 1)].t0);
}
export function allonger(minutes: number) {
  const s = seance.value;
  if (!s) return;
  const l = lignesDe(s).find((x) => index.value >= x.debut && index.value < x.debut + x.n);
  const depuis = l ? l.debut + l.n : index.value + 1;
  const { min, max } = exercices.DUREE;
  const total = Math.max(min, Math.min(max, s.minutes + minutes));
  if (total !== s.minutes) changer(exercices.ajuster(s, total, depuis, demande()));
}

// ------------------------------------------------------------------ one exercise on its own
/** The one chosen in the list of them all: its line there, open; and what is shown and played from it, the
 *  same movement in one of its ways, with what is held. */
export const choisi = signal<{ ligne: string; ex: string; avec: string[] } | null>(null);
export const choisir = (ligne: string) => (choisi.value = { ligne, ex: ligne, avec: [] });
export const seul = computed<Seance | null>(() => (choisi.value ? laisserParler({ ...exercices.seul(choisi.value.ex, choisi.value.avec), seule: true }, pourLEssai) : null));
export function ouvrirExercices() {
  choisi.value = null;
  panneau.value = 'exercices';
}
/** What the character does above the list. */
export const montree = computed<Frise | null>(() => (panneau.value === 'exercices' && !enSeance.value && seul.value ? friseDe(seul.value) : null));
/** Plays it as in a session: the voice, the tempo, the words; then back to the list. */
export function lancerSeul() {
  if (seul.value && !enSeance.value) void lancer(seul.value);
}
/** The exercise the address asks for, `./#exercice=<id>`: other pages lead here. */
export const lien = () => /^#exercice=([\w-]+)$/.exec(location.hash)?.[1];
/** Opens the list on it; a session under way goes first. */
function suivreLien() {
  const ex = lien();
  if (!ex) return;
  history.replaceState(history.state, '', location.pathname + location.search);
  if (enSeance.value && !seule.value) return;
  if (!exercices.EXERCICES[ex] || inconnus.includes(ex)) return;
  if (seule.value) arreter('effacer');
  choisir(ex);
  panneau.value = 'exercices';
}
/** Closes the panel. Come by a link before the first visit, the welcome is only put off. */
export function fermer() {
  panneau.value = panneau.value === 'exercices' && !reglages.value.profil ? 'profil' : null;
}

// ------------------------------------------------------------------ playing
let tourLancement = 0;
/** Begins the session shown, or this one; under way, goes on with it. */
export async function lancer(s = seance.value) {
  if (!s || enLecture.value) return;
  // every exercise has been put aside: to where they are taken back
  if (!s.etapes.length) return void (panneau.value = 'exercices');
  const monTour = ++tourLancement;
  const m = son();
  const reveil = m.reveiller(); // in the gesture, before anything asynchronous
  media.demarrer();
  if (!enSeance.value) {
    batch(() => {
      enCours.value = s;
      derniere.value = null;
    });
    m.rembobiner();
    faits = [];
    debut = Date.now();
    t = 0;
  }
  avant = null;
  batch(() => {
    essai.value = false;
    panneau.value = null;
    enLecture.value = true;
  });
  const depart = t;
  const l = lectureActuelle();
  quittee = t;
  const r = repriseA(frise.value!, l.evenements, t);
  elanPrevu = r.elan;
  m.placer(r.t);
  await Promise.all([m.preparer(l, r.t, r.elan), Promise.race([reveil, new Promise((res) => setTimeout(res, 1200))])]);
  if (monTour !== tourLancement || !enLecture.value || m.enLecture) return; // paused or replaced meanwhile
  if (t !== depart) {
    while (monTour === tourLancement && enLecture.value && !m.enLecture) {
      const cible = t;
      await m.preparer(lectureActuelle(), cible, 0);
      if (monTour !== tourLancement || !enLecture.value || m.enLecture) return;
      if (t === cible) {
        compteJusqua = cible;
        m.lire(lectureActuelle(), cible, 0);
        break;
      }
    }
  } else {
    compteJusqua = quittee; // what is done again counts once
    m.lire(lectureActuelle(), r.t, r.elan);
  }
  suivre();
  annoncer();
}
export function pause() {
  ++tourLancement;
  if (!enLecture.value) return;
  compter();
  if (moteur?.enLecture) {
    moteur.pause();
    t = moteur.position();
  }
  retenir();
  enLecture.value = false;
  media.arreter();
  noter();
}
export const basculer = () => (enLecture.value ? pause() : void lancer());

const retenir = () => {
  avant = { seance: seance.value!, t, faits };
  essai.value = false;
};
/** Everything as it was when the session was paused. */
export function retablir() {
  if (!avant || !enSeance.value || enLecture.value) return;
  ({ t, faits } = avant);
  enCours.value = avant.seance;
  moteur?.placer(t);
  essai.value = false;
  suivre();
}

export function aller(x: number) {
  const f = frise.value;
  if (!f) return;
  compter();
  t = Math.max(0, Math.min(f.total - 0.5, x));
  compteJusqua = t;
  if (enLecture.value) {
    elanPrevu = 0;
    if (moteur?.enLecture) moteur.lire(lectureActuelle(), t);
    else moteur?.placer(t);
  } else {
    moteur?.placer(t);
    essai.value = enSeance.value;
  }
  suivre();
  annoncer();
}
export function suivant() {
  const f = frise.value;
  if (!f) return;
  const s = f.segments[index.value + 1];
  if (s) aller(s.t0);
  else finir();
}
/** The beginning of this step, or the step before when it has just begun. */
export function precedent() {
  const f = frise.value;
  if (!f) return;
  const s = f.segments[index.value];
  aller(temps() - s.t0 > 4 || s.i === 0 ? s.t0 : f.segments[s.i - 1].t0);
}

/** The signals brought to the present moment (called on every image, and while hidden). */
export function suivre() {
  const f = frise.value;
  if (!f || !f.segments.length) return;
  const now = instantA(f, enSeance.value ? temps() : 0);
  const changeEtape = now.i !== index.value;
  batch(() => {
    index.value = now.i;
    partie.value = now.partie;
    reste.value = Math.max(1, Math.ceil(now.reste - 0.02));
    rep.value = now.rep;
    elan.value = !enLecture.value ? 0 : moteur?.enLecture ? Math.ceil(moteur.elan() - 0.02) : elanPrevu;
  });
  if (changeEtape && enLecture.value) annoncer();
}
const compter = () => {
  if (!enLecture.value || !moteur?.enLecture || !frise.value) return;
  const ici = moteur.position();
  if (ici <= compteJusqua) return;
  faits = ajouterFaits(frise.value, faits, compteJusqua, ici);
  compteJusqua = ici;
};
function annoncer() {
  const f = frise.value;
  const e = f?.segments[segmentA(f, temps()).i]?.etape;
  if (!f || !e) return;
  media.titre(exercices.EXERCICES[e.ex]?.nom ?? '', e.cote ? cote(e.cote) : seule.value ? '' : nomDuType(seance.value?.accent ?? ''));
  media.position(temps(), f.total);
}
export const cote = (c: 'G' | 'D') => (c === 'G' ? 'côté gauche' : 'côté droit');

/** The session under way, written down in case the app is closed. */
function noter() {
  if (!enSeance.value || !seance.value || seule.value) return;
  vuA = Date.now();
  // paused: what is only being tried is not written down
  const etat = (!enLecture.value && avant) || { seance: seance.value, t: temps(), faits };
  garderEnCours({ ...etat, debut, jour: jour.value, vu: vuA });
}

// ------------------------------------------------------------------ the end
function clore() {
  ++tourLancement;
  moteur?.pause();
  media.fermer();
  const s = enCours.value;
  batch(() => {
    if (s?.seule) {
      const { ex, avec = [] } = s.etapes[index.value]; // made easier or harder meanwhile
      choisi.value = { ligne: choisi.value?.ligne ?? ex, ex, avec };
    } else garderEnCours(null);
    enLecture.value = false;
    enCours.value = null;
    panneau.value = s?.seule ? 'exercices' : null; // back to where it was chosen
    essai.value = false;
  });
  t = 0;
  faits = [];
  avant = null;
  suivre();
}
function ranger(e: Omit<EnCours, 't' | 'vu'>, compte: boolean): SeanceFaite | null {
  if (e.seance.seule) return null;
  const b = bilanDe(e, compte);
  if (!b.etapes.length) return null;
  void garder([b]);
  return b;
}

function finir() {
  compter();
  const s = seance.value;
  if (!s) return;
  const b = ranger({ seance: s, faits, debut, jour: jour.value }, partFaite({ seance: s, faits }) >= 0.3);
  clore();
  derniere.value = b?.id ?? null;
}
/** Seconds really spent in the session under way. */
export const passe = () => {
  const e = avant ?? (seance.value && { seance: seance.value, faits });
  return e ? tempsPasse(e) : 0;
};
/** « Quitter la séance »: nothing to decide when almost nothing was done. */
export function demanderArret() {
  pause();
  const e = avant ?? (seance.value && { seance: seance.value, faits });
  if (seule.value || (e && partFaite(e) < 0.03)) return arreter('effacer');
  panneau.value = 'arret';
}
export function arreter(choix: 'compter' | 'garder' | 'effacer') {
  pause();
  retablir();
  const s = seance.value;
  const b = s && choix !== 'effacer' ? ranger({ seance: s, faits, debut, jour: jour.value }, choix === 'compter') : null;
  clore();
  derniere.value = b?.id ?? null;
}
export function direRessenti(r: Ressenti) {
  const f = finie.value;
  if (f) modifierSeance(f.id, { ressenti: f.ressenti === r ? undefined : r });
}

// ------------------------------------------------------------------ settings
/** Everything erased: the app as it is on the first visit. */
export async function toutEffacer() {
  await oublierTout();
  effacerTout();
  location.reload();
}
/** A taste of what is being set, when nothing is playing. */
export function gouterSon(quoi: 'voix' | 'sons' | 'musique' | 'souffle') {
  if (enLecture.value) return;
  const m = son();
  m.placer(t);
  if (quoi === 'musique') m.essayerMusique(musiqueDe('corps', 'corps'));
  else if (quoi === 'sons') m.essayer('sons', adresseSon('phase-a'));
  else m.essayer('voix', quoi === 'voix' ? adresseVoix('app.reprise') : adresseSouffle(souffle('inspire', 4, 0)?.cle ?? ''));
}
/** The music to keep first for offline use: the day's. */
export const estDuJour = (p: { ambiance?: string }) => !p.ambiance || p.ambiance === ambianceDuJour();
/** The sound files needed by the session currently prepared. */
export function sonsDuJour(): string[] {
  const f = frise.value;
  if (!f) return [];
  const l = lectureActuelle();
  return [...new Set(l.evenements.map((e) => l.adresse(e)).filter((u): u is string => !!u))];
}
// ------------------------------------------------------------------ opening the app
function reprendre(e: EnCours) {
  debut = e.debut;
  faits = e.faits.map((x) => (Number.isFinite(x) ? x : 0));
  enCours.value = e.seance;
  t = Math.max(0, Math.min(friseDe(e.seance).total - 1, e.t));
  retenir();
}
/** Another window may have finished or moved the session forward while this one sat paused. */
function reconcilierEnCours() {
  if (!enSeance.value || enLecture.value || seule.value) return;
  const e = chargerEnCours();
  if (!e) clore();
  else if (e.debut === debut && e.t > t) {
    reprendre(e);
    suivre();
  }
}
/** A session that will not go on is filed as it was left. */
function classer(e: EnCours) {
  garderEnCours(null);
  if (partFaite(e) >= 0.1) ranger(e, compteCommeFaite(e));
}
export async function ouvrir() {
  await ouvrirChoix();
  const e = chargerEnCours();
  if (e && e.jour === jour.value && !estAuBout(e) && actuelle(e.seance)) reprendre(e);
  else if (e) classer(e);
  pret.value = true;
  suivre();
  if (!enSeance.value && !reglages.value.profil) panneau.value = 'profil';
  suivreLien();
  addEventListener('hashchange', suivreLien);
  addEventListener('pageshow', suivreLien);
  effect(() => {
    const r = reglages.value;
    moteur?.volumes(r);
  });
  void navigator.storage?.persist?.().catch(() => {});

  // while playing: what is done is counted, and written down
  setInterval(() => {
    if (!enLecture.value) return;
    compter();
    suivre();
    // more often at the end: the app can be closed as soon as the last effort is over
    if (Date.now() - vuA > 4000 || estAuBout({ seance: seance.value!, t: temps() })) noter();
  }, 1000);
  // (paused, it is already written down, and another window may have gone on with it)
  const partir = () => {
    if (!enLecture.value) return;
    compter();
    noter();
  };
  const cacher = () => {
    if (document.hidden) {
      partir();
    } else {
      reconcilierEnCours();
      jourSuivant();
      void relireChoix();
    }
  };
  document.addEventListener('visibilitychange', cacher);
  // another window has written something, other than where its session has come to
  addEventListener('storage', (e) => {
    if (e.key === CLE_EN_COURS) reconcilierEnCours();
    if (e.key !== CLE_EN_COURS || !e.newValue) void relireChoix();
  });
  addEventListener('pagehide', partir);
  setInterval(jourSuivant, 60_000);
}
/** The app left open from one day to the next: today's session, not yesterday's. */
function jourSuivant() {
  const j = jourDe(Date.now());
  if (j === jour.value || enLecture.value) return;
  if ((enSeance.value || finie.value) && Date.now() - vuA < 30 * 60_000) return;
  const e = enSeance.value ? chargerEnCours() : null;
  jour.value = j;
  if (e) classer(e);
  if (enSeance.value) clore();
  derniere.value = null;
}

// The screen stays on while the session plays. What is kept is the request, not its answer: a pause
// that comes before the answer still releases it, and two are never made at once.
let verrou: Promise<WakeLockSentinel> | null = null;
function eveiller() {
  if (!enLecture.value) {
    void verrou?.then((v) => v.release()).catch(() => {});
    verrou = null;
  } else if (!document.hidden && !verrou && navigator.wakeLock) {
    const v = navigator.wakeLock.request('screen');
    const perdu = () => {
      if (verrou === v) verrou = null;
    };
    verrou = v;
    v.then((x) => (x.released ? perdu() : x.addEventListener('release', perdu, { once: true })), perdu); // refused by the battery saver
  }
}
export function veiller() {
  document.addEventListener('visibilitychange', eveiller);
  const fin = effect(eveiller);
  return () => {
    fin();
    document.removeEventListener('visibilitychange', eveiller);
  };
}
