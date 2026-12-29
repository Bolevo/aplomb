// What the person asks for today only: another kind of session, longer, with other equipment, or an
// exercise changed. It leaves the profile alone, and ends with the session it was asked for.
import type { Seance } from '../contrat';
import { exercices } from '../modules';
import { gardeDe } from './garde';

export interface DuJour {
  jour: string;
  /** sessions already in the history of that day when it was asked */
  n: number;
  minutes?: number;
  accent?: string;
  materiel?: string[];
  tapis?: boolean;
  /** the session as they changed it; `pour`: what the one they changed was made from */
  retouche?: { pour: string; seance: Seance };
}

export function lireDuJour(brut: unknown): DuJour | null {
  const d = brut as DuJour | null;
  if (!d || typeof d !== 'object' || typeof d.jour !== 'string' || !Number.isFinite(d.n)) return null;
  const { jour, n, minutes, accent, materiel, tapis, retouche } = d;
  return {
    jour,
    n,
    ...(Number.isFinite(minutes) ? { minutes: Math.min(exercices.DUREE.max, Math.max(exercices.DUREE.min, minutes!)) } : {}),
    ...(exercices.ACCENTS.some((a) => a.id === accent) ? { accent } : {}),
    ...(Array.isArray(materiel) ? { materiel: materiel.filter((m) => typeof m === 'string') } : {}),
    ...(typeof tapis === 'boolean' ? { tapis } : {}),
    ...(typeof retouche?.pour === 'string' && Array.isArray(retouche.seance?.etapes) ? { retouche } : {}),
  };
}
export const gardeDuJour = gardeDe('aujourdhui', lireDuJour);
