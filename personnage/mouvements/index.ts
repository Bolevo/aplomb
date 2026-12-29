import type { Mouvement } from '../mouvement';
import { ASSIS_ } from './assis';
import { TAILLEUR } from './bases';
import { CARDIO } from './cardio';
import { COTES } from './cote';
import { DEBOUTS } from './debout';
import { DOS_ } from './dos';
import { QUATRE } from './quatre-pattes';
import { SANS_TAPIS } from './sans-tapis';
import { VENTRES } from './ventre';

/** Shown when an exercise has no movement yet, and on the first screen: sitting, quiet. */
export const NEUTRE: Mouvement = { position: 'tailleur', tour: 62, souffle: 'ample', depart: TAILLEUR, phases: { tenir: TAILLEUR } };

/** Every movement, by the identifier of its exercise. */
export const MOUVEMENTS: Record<string, Mouvement> = { accueil: NEUTRE, ...DEBOUTS, ...SANS_TAPIS, ...QUATRE, ...DOS_, ...VENTRES, ...COTES, ...ASSIS_, ...CARDIO };
