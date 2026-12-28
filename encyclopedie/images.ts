// Les images de Nanou dont la page a besoin. Une seule liste, pour la page et pour le script qui les prend.
import type { Exercice, Phase } from '../exercices/types';

export interface Image {
  /** Nom du fichier, dans le dossier `nanou/` à côté de la page. */
  f: string;
  ex: string;
  phase: number;
  avance: number;
  avec: string[];
}

export const LARGEUR = 640;
export const HAUTEUR = 480;
/** Petite image de la liste, prise dans la première. */
export const vignette = (id: string) => `${id}.webp`;

/** Les phases à décrire : quand les côtés alternent, la gauche est le miroir de la droite. */
export const phasesDe = (e: Exercice): { p: Phase; i: number }[] => e.phases.map((p, i) => ({ p, i })).filter(({ p }) => e.cotes !== 'alterne' || p.id.endsWith('-d'));

/** Une image par phase, à la fin du geste, puis une par accessoire facultatif. */
export function imagesDe(e: Exercice): (Image & { option?: string })[] {
  const prises = phasesDe(e).map(({ p, i }) => ({ f: `${e.id}-${p.id}.webp`, ex: e.id, phase: i, avance: 1, avec: e.materiel }));
  return [...prises, ...e.option.map((m) => ({ ...prises[0]!, f: `${e.id}-avec-${m}.webp`, avec: [...e.materiel, m], option: m }))];
}
