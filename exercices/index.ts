// Point d'entrée du module exercices. Pur : ni DOM, ni réseau, ni horloge.
import { ACCENTS as TOUS_ACCENTS, accentDe as trouver, THEMES as TOUS_THEMES, themeDuGroupe } from './commun';
import liste from './donnees/exercices.json';
import reglages from './donnees/reglages.json';
import type { Exercice } from './types';

export type * from './types';

export const EXERCICES: Record<string, Exercice> = Object.fromEntries(
  (liste as unknown as Exercice[]).map((e) => [e.id, e]),
);
/** `nom` se choisit dans une liste ; `court` dit ce qu'une étape utilise. */
export const MATERIEL: { id: string; nom: string; court: string }[] = reglages.materiel.map(({ id, nom, court }) => ({ id, nom, court }));
/** Ce que la personne peut ménager. Donné à `Demande.menager`. */
export const ZONES: { id: string; nom: string }[] = reglages.zones;
/** Minutes d'une séance, au moins et au plus. */
export const DUREE: { min: number; max: number } = reglages.duree;
/** Comment la personne se décrit. Donné à `Demande.niveau` ; 0 par défaut. */
export const NIVEAUX: { id: number; nom: string; detail?: string }[] = reglages.niveaux.map(({ id, nom, detail }) => ({ id, nom, detail }));
interface TypeDeSeance { id: string; nom: string; detail?: string; profil?: boolean; theme?: string }
/** Types de séance. `profil` : peut être la routine de tous les jours, le premier par défaut ; les autres, une séance de
 *  temps en temps. `theme` : son thème fixe ; absent quand il change chaque jour. */
export const ACCENTS: TypeDeSeance[] = TOUS_ACCENTS;
/** Le type de séance d'un identifiant enregistré ; ancien, il est traduit ; absent ou inconnu, c'est la routine par défaut. */
export const accentDe = (id?: string): TypeDeSeance => trouver(id);
/** Les grands thèmes, communs aux séances, aux exercices et au calendrier. `nom` se lit seul ; `court` tient dans une petite case. */
export const THEMES: { id: string; nom: string; court: string }[] = TOUS_THEMES.map(({ id, nom, court }) => ({ id, nom, court }));
/** Le thème d'un exercice, un seul ; '' pour un exercice inconnu. */
export const themeDeExercice = (ex: string) => themeDuGroupe(EXERCICES[ex]?.groupe ?? '');
/** Tous les exercices rangés par thème, dans l'ordre d'affichage. Chacun est dans un seul groupe. */
export const CATEGORIES: { id: string; nom: string; groupes: { id: string; nom: string; ex: string[] }[] }[] = TOUS_THEMES.filter((t) => t.groupes).map((t) => ({
  id: t.id,
  nom: t.nom,
  groupes: Object.entries(t.groupes!).map(([id, nom]) => ({
    id,
    nom,
    ex: Object.values(EXERCICES).filter((e) => e.groupe === id).sort((a, b) => a.niveau - b.niveau || a.nom.localeCompare(b.nom, 'fr')).map((e) => e.id),
  })).filter((g) => g.ex.length),
}));
export { accessoiresDe } from './commun';
export { programme, themeDe } from './programme';
export { composer, seul, remplacer, ajuster, varier, parcours } from './composer';
