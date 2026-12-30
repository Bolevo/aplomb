// Where the app meets its modules (docs/CONTRAT.md). The only file that knows where they are.
import * as moduleExercices from '../../exercices';
import liste from '../../personnage/liste.json';
import type { ModuleExercices, Notes, Parole, Plage, Scene, Son, Souffle } from './contrat';
import { estDecompte } from './seance/evenements';
import type { Source } from './son/musique';
import paroles from '../paroles.json';

// --- exercices/
export const exercices: ModuleExercices = moduleExercices;

/** The exercises the character can show. */
export const animes: string[] = liste;

// --- personnage/ (loaded apart: three.js and the model are most of the app's weight)
export const creerScene = async (canvas: HTMLCanvasElement): Promise<Scene> => (await import('../../personnage')).creerScene(canvas);

// --- audio/
const index = import.meta.glob<unknown>('../../audio/{voix,sons,souffles,musique}/index.json', { eager: true, import: 'default' });
// (their folders hold working material, which the app has no use for)
const fichiers = import.meta.glob<string>('../../audio/{voix,sons,souffles,musique}/*.mp3', { eager: true, query: '?url', import: 'default' });
const lire = <T>(d: string, vide: T) => (index[`../../audio/${d}/index.json`] as T | undefined) ?? vide;
const adresse = (d: string, f: string): string | undefined => fichiers[`../../audio/${d}/${f}`];

const voix = lire<Record<string, Parole>>('voix', {});
const sons = lire<Record<string, Son>>('sons', {});

/** What a recording must say today: a text changed since it was recorded is not played. */
export function texteDe(cle: string): string | undefined {
  if (cle.startsWith('app.')) return (paroles as Record<string, string>)[cle.slice(4)];
  const [id, quoi, n] = cle.split('.');
  const ex = exercices.EXERCICES[id];
  if (!ex) return undefined;
  if (quoi === 'nom') return ex.nom;
  if (quoi === 'position' || quoi === 'action') return ex.paroles[quoi];
  if (quoi === 'avec') return ex.accessoires?.[n];
  if (quoi === 'conseil') return ex.paroles.conseils[Number(n)];
  if (quoi === 'phase') return ex.phases.find((p) => p.id === n)?.dire;
  return undefined;
}
/** The recordings that say it as it is written today. */
const prises = (cle: string): { s: number; f: string }[] => {
  const v = voix[cle];
  return v && v.texte === texteDe(cle) ? [v, ...(v.autres ?? [])].filter((x) => adresse('voix', x.f)) : [];
};
/** Seconds the nth saying of a sentence takes (n not told: the longest one): its recording's, or about
 *  the time to read it on screen when there is no recording that says it; null when there is nothing to
 *  say. */
export function dureeVoix(cle: string, n?: number): number | null {
  const l = prises(cle);
  if (l.length) return n == null ? Math.max(...l.map((x) => x.s)) : l[n % l.length].s;
  const texte = texteDe(cle);
  return texte ? 0.6 + texte.length / 15 : null;
}
export function adresseVoix(cle: string, n = 0): string | undefined {
  const l = prises(cle);
  return l.length ? adresse('voix', l[n % l.length].f) : undefined;
}
/** A note of a countdown that has no sound of its own is the plain tick. */
export const adresseSon = (nom: string) => {
  const s = sons[nom] ?? (estDecompte(nom) ? sons.tic : undefined);
  return s && adresse('sons', s.f);
};

const souffles = lire<Souffle[]>('souffles', []).filter((x) => adresse('souffles', x.f));
/** The voice's breath, for a phase of `s` seconds: the longest that fits, another one each time. */
export function souffle(sens: 'inspire' | 'expire', s: number, n: number): { cle: string; s: number } | null {
  const l = souffles.filter((x) => x.sens === sens && x.s <= s + 0.01);
  const long = Math.max(...l.map((x) => x.s));
  const pareils = l.filter((x) => x.s === long);
  const x = pareils[n % pareils.length];
  return x ? { cle: x.f, s: x.s } : null;
}
export const adresseSouffle = (f: string) => adresse('souffles', f);

const musiques = lire<(Plage | Notes)[]>('musique', []);
export const plages: Source[] = musiques.flatMap((p) => {
  const url = 'f' in p && adresse('musique', p.f);
  return url ? [{ ...p, url }] : [];
});
export const notes = musiques.filter((p) => 'notes' in p);
/** Every sound file, for the offline copy: what today's session cannot do without, then the rest. */
export function tousLesSons(duJour: (p: Plage) => boolean, prioritaires: string[] = []): { aujourdhui: string[]; ensuite: string[] } {
  const aujourdhui = [...new Set([...prioritaires, ...plages.filter(duJour).map((p) => p.url)])];
  const pris = new Set(aujourdhui);
  const autres = Object.entries(fichiers).flatMap(([f, u]) => (f.includes('/musique/') || pris.has(u) ? [] : [u]));
  const ensuite = [...new Set([...autres, ...plages.map((p) => p.url).filter((u) => !pris.has(u))])];
  return { aujourdhui, ensuite };
}
