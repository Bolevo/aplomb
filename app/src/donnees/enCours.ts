// The session under way, written as it goes: the app can be closed, killed or run out of battery at
// any moment, and picks up where it was.
import type { Seance } from '../contrat';
import { chez, gardeDe } from './garde';

export interface EnCours {
  seance: Seance;
  t: number;
  faits: number[];
  debut: number;
  jour: string;
  /** when it was last written */
  vu: number;
}

export function lireEnCours(brut: unknown): EnCours | null {
  const e = brut as EnCours | null;
  if (!e || typeof e !== 'object' || !e.seance || !Array.isArray(e.seance.etapes) || !e.seance.etapes.length) return null;
  if (!Number.isFinite(e.t) || !Number.isFinite(e.debut) || typeof e.jour !== 'string' || !Array.isArray(e.faits)) return null;
  return { ...e, vu: Number.isFinite(e.vu) ? e.vu : e.debut };
}
export const CLE_EN_COURS = chez('encours');
export const { charger: chargerEnCours, garder: garderEnCours, change: enCoursChange } = gardeDe('encours', lireEnCours);
