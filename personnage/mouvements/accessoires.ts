// What the app can add to an exercise (`avec`): the objects, and how the pose makes room for them.
import type { Accessoire } from '../mouvement';
import type { PoseDef } from '../pose';

export interface Option { objets: Accessoire[]; pose?: PoseDef | ((p: PoseDef) => PoseDef) }
/** Arms hanging from the shoulders, whatever the lean of the chest; upright, what they hold is in front of the thighs. */
const pendus = (p: PoseDef): PoseDef => ({ bras: { lev: (p.buste ?? p.pel ?? 0) + 4 + 8 * Math.cos(((p.buste ?? p.pel ?? 0) * Math.PI) / 180), plan: 0, coude: 4, paume: -80, poing: 1 } });
const deux: Option = { objets: [{ quoi: 'poids', mains: 'deux' }], pose: { bras: { poing: 1 } } };
/** Along the body, clear of the thighs. */
const cotes: Option = { ...deux, pose: { bras: { lev: 10, plan: 80, coude: 6, paume: 0, poing: 1 } } };
const ensemble: Option = { objets: [{ quoi: 'poids', mains: 'un' }], pose: { bras: { poing: 0.5 } } };
const genoux: Option = { objets: [{ quoi: 'elastique', autour: 'genoux' }] };
const entre = (...l: string[]): Option => ({ objets: [{ quoi: 'elastique', entre: l }], pose: { bras: { poing: 0.9 } } });
const coussin = (en: [number, number, number], sens: 'long' | 'travers', long: number, rayon: number, plat = 1, pose?: PoseDef): Option => ({ objets: [{ quoi: 'coussin', en, sens, long, rayon, plat }], pose });

export const OPTIONS: Record<string, Partial<Record<'poids' | 'elastique' | 'coussin', Option>>> = {
  insecte: { poids: deux }, 'insecte-double': { poids: deux }, squat: { poids: deux }, 'squat-pause': { poids: deux },
  'fente-arriere': { poids: cotes }, 'fente-statique': { poids: cotes },
  'fente-genou': { poids: deux }, 'charniere-une-jambe': { poids: deux }, 'pointes-pieds': { poids: deux }, 'pointe-une-jambe': { poids: deux }, 'cercles-bras': { poids: deux }, 'battements-bras': { poids: deux }, 'envol-penche': { poids: deux },
  charniere: { poids: { ...deux, pose: pendus }, elastique: { ...entre('mainG', 'pieds', 'mainD'), pose: pendus } },
  'squat-sumo': { poids: ensemble }, 'rotation-assise': { poids: ensemble },
  'lateral-rotation': { poids: { objets: [{ quoi: 'poids', mains: 'G' }], pose: { brasG: { poing: 1 } } } }, // the arm on top, when lying on the right
  pont: { elastique: genoux }, coquillage: { elastique: genoux }, 'jambe-cote': { elastique: genoux }, 'talon-ciel': { elastique: genoux }, 'jambe-arriere': { elastique: genoux }, 'jambe-ecartee': { elastique: genoux },
  'enroulement-complet': { elastique: entre('mainG', 'pieds', 'mainD') }, 'pince-assise': { elastique: entre('mainG', 'pieds', 'mainD') },
  'tirage-ventre': { elastique: entre('mainG', 'mainD') }, 'ischios-dos': { elastique: { ...entre('mainG', 'piedD', 'mainD'), pose: { brasD: { lev: 62, plan: 4, coude: 40, paume: 0, poing: 0.9 }, brasG: { lev: 62, plan: 4, coude: 40, paume: 0, poing: 0.9 } } } },
  'figure-quatre': { elastique: entre('mainG', 'cuisseG', 'mainD') }, 'fente-quadriceps': { elastique: entre('mainG', 'piedG') }, 'quadriceps-cote': { elastique: entre('mainD', 'piedD') },
  enfant: { coussin: coussin([0.0, 0.07, 0], 'long', 0.8, 0.13, 0.55) },
  papillon: { coussin: coussin([-0.2, 0.045, 0], 'travers', 0.46, 0.11, 0.42, { hausse: 0.075 }) },
  'respiration-assise': { coussin: coussin([-0.18, 0.045, 0], 'travers', 0.46, 0.11, 0.42, { hausse: 0.075 }) },
  pigeon: { coussin: coussin([-0.1, 0.045, 0.06], 'travers', 0.4, 0.11, 0.42) },
  'respiration-allongee': { coussin: coussin([0.4, 0.075, 0], 'travers', 0.62, 0.075, 1, { jambes: { lev: 22, plan: 0, genou: 34, rot: 18, pointe: 30 } }) },
};
