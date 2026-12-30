// The interfaces between the app and its three modules, as the app reads them (docs/CONTRAT.md).
// The modules do not import this file: modules.ts is the only place where the two sides meet.

export type Cote = 'G' | 'D';
export type Bloc = 'eveil' | 'corps' | 'retour';

/** One stretch of a movement. A hold (`tenue`) is a single phase as long as its step. */
export interface Phase {
  id: string;
  s: number;
  souffle?: 'inspire' | 'expire' | null;
  tenue?: boolean;
  dire?: string;
  /** in a hold: its breath, [in, out] in seconds */
  respiration?: [number, number];
}

export interface Exercice {
  id: string;
  nom: string;
  paroles: { position: string; action: string; conseils: string[] };
  /** to read when asked, never said; without its label */
  detail: { but: string; eviter: string; plusFacile: string; plusDur: string };
  phases: Phase[];
  bilateral: boolean;
  /** same movement, harder and harder: `rang` 1, 2, 3… */
  lignee: string;
  rang: number;
  /** what it cannot do without, and what can be added to it */
  materiel: string[];
  option: string[];
  /** for each piece of equipment it can take, the sentence that says how: said and read as it is */
  accessoires?: Record<string, string>;
  /** true: stands in for the floor exercises, comes only when there is no mat; false: never comes without one */
  sansTapis?: boolean;
  /** 'cardio': has its own music */
  famille?: string;
}

export interface Etape {
  ex: string;
  cote?: Cote;
  /** seconds to get into place, before the effort */
  prep: number;
  /** seconds of effort: a whole number of cycles, or the length of the hold */
  duree: number;
  phases: Phase[];
  bloc: Bloc;
  niveau?: number;
  variante?: string;
  /** equipment used in this step */
  avec?: string[];
  /** one of the two or three efforts in a row that are the high point of the session */
  fort?: boolean;
}

export interface Seance {
  id: string;
  titre: string;
  accent: string;
  /** what it leans to (THEMES) */
  theme?: string;
  /** the level it was made for (NIVEAUX); that of a step is something else: how far along in the movement */
  niveau?: number;
  minutes: number;
  /** made without a mat: the voice does not mention one */
  tapis?: false;
  etapes: Etape[];
  /** set by the app: one exercise tried on its own. Nothing of it is ever written down. */
  seule?: true;
}

export type Ressenti = -1 | 0 | 1;

export interface EtapeFaite {
  ex: string;
  cote?: Cote;
  /** share of the effort really done, 0..1 */
  fait: number;
  duree: number;
  niveau?: number;
  variante?: string;
}

export interface SeanceFaite {
  id: string;
  /** local day, YYYY-MM-DD */
  jour: string;
  debut: number;
  /** seconds really done */
  duree: number;
  /** counts as the session of its day */
  compte: boolean;
  accent: string;
  theme?: string;
  /** that of the session */
  niveau?: number;
  etapes: EtapeFaite[];
  ressenti?: Ressenti;
}

export interface Demande {
  jour: string;
  minutes: number;
  /** the kind of session wanted this time */
  accent?: string;
  /** the one of every day: another one, for once, is given in full, without a lighter day */
  routine?: string;
  materiel: string[];
  /** false: no mat, only the feet and the hands touch the floor; absent: there is one */
  tapis?: boolean;
  exclus: string[];
  favoris: string[];
  niveau?: number;
  historique: SeanceFaite[];
  graine?: number;
  /** areas to spare: wrists, knees… */
  menager?: string[];
}

export interface Choix {
  id: string;
  nom: string;
  /** one short line: what it means */
  detail?: string;
}
/** The exercises put away, in the order to show them; each one is in a single group. */
export interface Categorie {
  id: string;
  nom: string;
  groupes: { id: string; nom: string; ex: string[] }[];
}

export interface ModuleExercices {
  EXERCICES: Record<string, Exercice>;
  /** `court`: one word */
  MATERIEL: (Choix & { court: string })[];
  /** One exercise on its own, with the equipment wanted among its own, said in full. */
  seul(ex: string, avec?: string[]): Seance;
  /** Between two steps, what is put down, taken (the sentence of the exercise) and kept (a sentence for
   *  all of them). Between the two sides of an exercise, only what changes hands: taken again. */
  accessoiresDe(etape: Etape, avant?: Etape): { poser: string[]; prendre: string[]; garder: string[] };
  /** areas to spare: `Demande.menager` */
  ZONES: Choix[];
  /** minutes of a session, at least and at most */
  DUREE: { min: number; max: number };
  /** kinds of session; `profil`: can be the routine of every day; `theme`: always the same one,
   *  otherwise it changes with the days */
  ACCENTS: (Choix & { profil?: boolean; theme?: string })[];
  /** the kind of session kept under this id: translated when it is an old one, the first of ACCENTS when unknown */
  accentDe(id?: string): Choix & { profil?: boolean; theme?: string };
  /** how the person describes themselves */
  NIVEAUX: { id: number; nom: string; detail?: string }[];
  CATEGORIES: Categorie[];
  /** what a session leans to, and the kinds of exercise (CATEGORIES has the same ids); `court`: 8 letters
   *  at most. Their colours: themes.css */
  THEMES: { id: string; nom: string; court: string }[];
  composer(d: Demande): Seance;
  remplacer(s: Seance, index: number, d: Demande): Seance;
  ajuster(s: Seance, minutes: number, depuis: number, d: Demande): Seance;
  /** the same movement, easier or harder; the same session when there is nothing beyond */
  varier(s: Seance, index: number, sens: -1 | 1, d: Demande): Seance;
  themeDeExercice(ex: string): string;
  /** also for a session done before there were themes */
  themeDe(s: SeanceFaite): string | undefined;
  /** the themes planned from that day on, a session a day. Worked out again from the sessions done: a
   *  day missed loses nothing. */
  programme(d: Demande, jours: number): { jour: string; theme: string }[];
  /** how far each movement already practised has come, 0..1 */
  parcours(d: Demande): { lignee: string; ex: string; avancee: number }[];
}

export interface Pose {
  ex: string;
  cote?: Cote;
  phase: number;
  avance: number;
  souffle: number;
  /** seconds of a clock that never jumps nor steps back, for the small life of the picture: eyes, hair, the dog */
  t: number;
  /** equipment in the character's hands */
  avec?: string[];
}

export interface Marges {
  haut: number;
  droite: number;
  bas: number;
  gauche: number;
}

export interface Scene {
  connait(ex: string): boolean;
  precharger(ids: string[]): Promise<void>;
  cadrer(l: number, h: number, m: Marges): void;
  montrer(p: Pose, depuis?: Pose, melange?: number): void;
  tourner(dx: number, dy: number): void;
  rendre(): void;
  liberer(): void;
  /** how long the way from one exercise to the next should take, in seconds */
  dureePlacement(depuis: Pose, vers: Pose): number;
  exercices(): string[];
  /** share of the screen's pixels per side, 0.5..1, lowered by the app on a slow device */
  finesse(k: number): void;
  /** leaves on the plant (sessions of the last 30 days) and the light of the hour */
  decor(d: { feuilles: number; heure: number }): void;
}

export interface Parole {
  texte: string;
  s: number;
  f: string;
  /** other recordings of the same sentence: a person never says it twice in the same way */
  autres?: { s: number; f: string }[];
}
export interface Son {
  s: number;
  f: string;
}
/** The voice breathing in or out, in audio/souffles/. */
export interface Souffle {
  sens: 'inspire' | 'expire';
  s: number;
  f: string;
}
export interface Plage {
  id: string;
  nom: string;
  s: number;
  f: string;
  /** [start, end] of the seamless loop, in seconds */
  boucle: [number, number];
  ambiance?: string;
  /** the part of the session it is for; `elan`: the cardio exercises */
  bloc?: Bloc | 'elan';
  /** for a layer: the parts of the session where it is heard */
  blocs?: (Bloc | 'elan')[];
  /** a layer mixed under the music, and the name the settings turn it off by */
  couche?: string;
  /** dB */
  gain?: number;
}
/** A layer without a file, made by the app: two held notes almost alike, one for each ear. */
export interface Notes {
  id: string;
  nom: string;
  couche: string;
  blocs: (Bloc | 'elan')[];
  /** Hz, left ear then right */
  notes: [number, number];
  /** level of the note, dB */
  gain: number;
}
