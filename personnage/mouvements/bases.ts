// Poses shared by many movements. Measures of the body: thigh 0.37 m, shin 0.40, arm 0.24,
// forearm 0.22; hips to shoulders 0.44; shoulders at 0.16 from the middle, hips at 0.09.
import type { Bras, Jambe, PoseDef } from '../pose';
import { varier } from '../pose';

// hands
export const MAIN_PLATE: Bras = { doigts: [1, 0, 0.12], versPaume: [0, -1, 0], plat: 1, poing: 0 };
export const LE_LONG: Bras = { lev: 7, plan: 70, coude: 10, paume: -10 };
export const AU_CIEL: Bras = { lev: 172, plan: 60, coude: 6, paume: 0, poing: 0.08 };
export const HANCHES: Bras = { main: [-0.017, 0.123, 0.193], sur: 'bassin', versCoude: [-0.47, 0.13, 0.87], doigts: [0.6, -0.8, 0.02], versPaume: [-0.2, -0.17, -0.96], poing: 0.2 };
export const NUQUE: Bras = { main: [-0.05, 0.07, 0.12], sur: 'tete', versCoude: [0.25, 0.1, 1], doigts: [-0.45, 0.25, -1], versPaume: [1, 0.1, -0.35], poing: 0.15 };
/** A plank or on all fours, the palm on the opposite shoulder. */
export const EPAULE: Bras = { main: [0.17, 0.075, -0.05], sur: 'buste', versCoude: [0.6, -0.8, 0.8], doigts: [-0.07, 0.06, -0.11], versPaume: [-0.5, -0.8, -0.3], poing: 0.15 };
export const MAINS_JOINTES: Bras = { main: [0.2, -0.02, 0.02], sur: 'buste', versCoude: [-0.2, -1, 0.9], doigts: [0.35, 1, -0.05], versPaume: [0, 0, -1], poing: 0.05 };
// feet
export const PIED_PLAT: Jambe = { pied: 0 };
/** Lying on its top, the toes down and the heel up: an ankle points by 60 degrees, not in line with the shin. */
export const DESSUS_DU_PIED: Jambe = { pied: 145, solOrteils: 168 };
export const SUR_ORTEILS: Jambe = { pied: 82, solOrteils: 0 };

export const DEBOUT: PoseDef = { pel: 0, bras: LE_LONG, jambes: { lev: 0, genou: 2, ...PIED_PLAT } };

export const QUATRE_PATTES: PoseDef = {
  ancre: 'genoux', en: [-0.2, null, 0], pel: 84, buste: 81, tete: 82,
  bras: { main: [0.23, null, 0.16], versCoude: [-1, 0, 0.7], ...MAIN_PLATE },
  jambes: { lev: 86, genou: 92, ...DESSUS_DU_PIED },
};

/** Straight body on the toes; the arms are to be added. */
export const CORPS_TENDU: PoseDef = { ancre: 'balles', en: [-0.8, null, 0], pel: 72, buste: 72, tete: 74, jambes: { lev: 0, genou: 0, ...SUR_ORTEILS } };
export const PLANCHE_HAUTE: PoseDef = varier(CORPS_TENDU, { pel: 71, bras: { main: [0.5, null, 0.17], versCoude: [-1, 0, 0.5], ...MAIN_PLATE } });
export const AVANT_BRAS: Bras = { main: [0.72, null, 0.1], versCoude: [-0.3, -1, 0.1], doigts: [1, 0, -0.05], versPaume: [0, 0, -1], poing: 0.8 };
export const PLANCHE_COUDES: PoseDef = varier(CORPS_TENDU, { pel: 82, buste: 82, tete: 83, bras: AVANT_BRAS });

/** On the back, knees bent, feet flat. */
export const DOS: PoseDef = {
  en: [0.1, null, 0], pel: -97, buste: -90, tete: -84,
  bras: { main: [0.09, null, 0.25], versCoude: [-0.3, 0.2, 1], doigts: [1, 0, 0.05], versPaume: [0, -1, 0], plat: 1, poing: 0.03 },
  jambes: { cheville: [0.52, null, 0.1], versGenou: [0.3, 1, 0], ...PIED_PLAT },
};
/** Same, thighs vertical and shins level. */
export const TABLE: PoseDef = varier(DOS, { jambes: { lev: 83, genou: 90, pointe: 20 } });

/** Face down, the legs lying on the floor from the knees to the toes: 96 degrees less the lean of the pelvis. */
export const jambesAuSol = (pel: number): Jambe => ({ lev: pel - 84, genou: 0, plan: 0, ...DESSUS_DU_PIED });
export const VENTRE: PoseDef = {
  en: [-0.05, null, 0], pel: 90, buste: 89, tete: 86,
  bras: { lev: 8, plan: 90, coude: 6, paume: 0 }, jambes: jambesAuSol(90),
};

export const ASSIS: PoseDef = {
  en: [-0.2, null, 0], pel: -8, buste: 4, tete: 0,
  bras: { main: [-0.12, 0.02, 0.1], sur: 'tibia', versCoude: [-0.3, -0.6, 1], doigts: [0.8, -0.8, -0.35], versPaume: [-0.4, 0, -1], poing: 0.2 },
  jambes: { cheville: [0.42, null, 0.1], versGenou: [0.3, 1, 0], ...PIED_PLAT },
};
export const JAMBES_DEVANT: PoseDef = {
  en: [-0.35, null, 0], pel: -4, buste: 2, tete: 0,
  bras: { lev: 20, plan: 170, coude: 6, ...MAIN_PLATE }, jambes: { lev: 92, genou: 2, pointe: -5 },
};
export const TAILLEUR: PoseDef = {
  en: [-0.12, null, 0], pel: 2, buste: 3, tete: 2,
  bras: { main: [0.1, 0.185, 0.24], versCoude: [-0.52, -0.85, -0.07], doigts: [0.94, -0.06, 0.33], versPaume: [0.17, 0.94, -0.36], poing: 0.3 }, // the elbows hang under the shoulders: the palms can only face up from there
  jambeD: { cheville: [0.122, 0.087, -0.102], versGenou: [0.46, 0.18, 0.87], pied: 14, ouv: -56, tranche: 80 },
  jambeG: { cheville: [0.25, 0.087, -0.088], versGenou: [0.48, 0.2, 0.85], pied: 14, ouv: -48, tranche: 80 },
};

/** On the left side, facing the viewer, head on the arm; the top leg lies on the other one, knee on knee, foot on foot. */
export const COTE: PoseDef = {
  en: [0, null, 0], pel: 90, roul: 90, buste: 90, tete: 90, tincl: -18,
  brasG: { lev: 172, plan: 12, coude: 20, paume: 0, poing: 0.1 },
  brasD: { main: [0.28, -0.12, 0.0], sur: 'buste', versCoude: [0.2, -0.4, 1], doigts: [0.3, 1, -0.4], versPaume: [0, 0, -1], poing: 0.1 },
  jambeG: { lev: 45, plan: 4, genou: 90, pointe: 10 }, jambeD: { lev: 46.8, plan: -20.4, genou: 87.6, rot: -3.7, pointe: 12.9 },
};
