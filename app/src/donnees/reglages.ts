// What the person has chosen, kept on this device: their profile, and how the app sounds.
import { exercices } from '../modules';
import { gardeDe } from './garde';

export interface Reglages {
  /** they have said who they are: asked once, the first time */
  profil: boolean;
  minutes: number;
  /** the routine of every day */
  accent: string;
  /** the equipment they own */
  materiel: string[];
  /** they have a mat: nearly everyone does, so yes unless they said no */
  tapis: boolean;
  exclus: string[];
  favoris: string[];
  /** areas to spare */
  menager: string[];
  /** one of NIVEAUX: from -1, back to exercise, to 2, very sporty */
  niveau: number;
  voix: number;
  sons: number;
  musique: number;
  /** the music's mood; '' : another one every day */
  ambiance: string;
  /** layers under the music that are turned off: brown noise, binaural beats */
  coupes: string[];
}

export const MINUTES = [5, 10, 15, 20, 25, 30, 40];
/** The kinds of session that can be the routine of every day; the first one is the usual one. */
export const ROUTINES = exercices.ACCENTS.filter((a) => a.profil);
export const DEFAUTS: Reglages = { profil: false, minutes: 15, accent: ROUTINES[0].id, materiel: [], tapis: true, exclus: [], favoris: [], menager: [], niveau: 0, voix: 0.9, sons: 0.7, musique: 0.75, ambiance: '', coupes: [] };

const textes = (v: unknown): string[] => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string'))] : []);
const nombre = (v: unknown, a: number, b: number, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d);

/** Saved settings (any version, possibly damaged) brought to the current shape. */
export function lireReglages(brut: unknown): Reglages {
  const r = (brut && typeof brut === 'object' ? brut : {}) as Partial<Record<keyof Reglages, unknown>>;
  const exclus = textes(r.exclus);
  const accent = exercices.accentDe(typeof r.accent === 'string' ? r.accent : undefined);
  return {
    profil: r.profil === true,
    minutes: Math.round(nombre(r.minutes, exercices.DUREE.min, exercices.DUREE.max, DEFAUTS.minutes)),
    accent: accent.profil ? accent.id : DEFAUTS.accent,
    materiel: textes(r.materiel),
    tapis: r.tapis !== false,
    exclus,
    favoris: textes(r.favoris).filter((f) => !exclus.includes(f)),
    menager: textes(r.menager),
    niveau: Math.round(nombre(r.niveau, -1, 2, 0)),
    voix: nombre(r.voix, 0, 1, DEFAUTS.voix),
    sons: nombre(r.sons, 0, 1, DEFAUTS.sons),
    musique: nombre(r.musique, 0, 1, DEFAUTS.musique),
    ambiance: typeof r.ambiance === 'string' ? r.ambiance : DEFAUTS.ambiance,
    coupes: textes(r.coupes),
  };
}

export const gardeReglages = gardeDe('reglages', lireReglages);
