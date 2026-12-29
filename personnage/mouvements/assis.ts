import { alterner, type Mouvement } from '../mouvement';
import { type Bras, type Jambe, type PoseDef, varier as v } from '../pose';
import { ASSIS, JAMBES_DEVANT, MAINS_JOINTES, PIED_PLAT, TAILLEUR } from './bases';

const assis: Pick<Mouvement, 'position' | 'tour'> = { position: 'assis', tour: 16 };
const tenue = (p: PoseDef, tour: number, plus: Partial<Mouvement> = {}): Mouvement => ({ ...assis, tour, depart: p, phases: { tenir: p }, ...plus });

const incline = v(ASSIS, { pel: -36, buste: -30, tete: -10, bras: { ...MAINS_JOINTES, main: [0.24, -0.06, 0.02] }, jambes: { cheville: [0.34, null, 0.1], versGenou: [0.3, 1, 0], pied: -14 } });
const tourne = v(incline, { rot: 46, trot: 6, bras: { ...MAINS_JOINTES, main: [0.2, -0.18, 0.02] } });

// hands behind the hips, fingers to the feet
const DERRIERE: Bras = { main: [-0.42, null, 0.17], versCoude: [-1, 0.3, 0.25], doigts: [1, 0, 0.2], versPaume: [0, -1, 0], plat: 1, poing: 0 };
const plies: Jambe = { cheville: [0.36, null, 0.1], versGenou: [0.3, 1, 0], ...PIED_PLAT };
const appui: PoseDef = { en: [-0.14, 0.17, 0], pel: -46, buste: -38, tete: -16, bras: DERRIERE, jambes: plies };
const table: PoseDef = { en: [-0.05, 0.43, 0], pel: -92, buste: -84, tete: -62, bras: { ...DERRIERE, main: [-0.46, null, 0.17] }, jambes: plies };
const pose = v(appui, { en: [-0.2, null, 0], pel: -26, buste: -18, tete: -8, bras: { ...DERRIERE, main: [-0.46, null, 0.17] } });

// a straight line from the shoulders to the heels, over the hands
const inversee: PoseDef = { en: [-0.1, 0.345, 0], pel: -70, buste: -68, tete: -58, bras: { ...DERRIERE, main: [-0.5, null, 0.17] }, jambes: { cheville: [0.61, null, 0.07], versGenou: [0.2, 1, 0], pied: -34 } };
/** The crab: seat off the floor, then a hand to the opposite foot. */
const crabe: PoseDef = v(appui, { en: [-0.08, 0.215, 0], pel: -54, buste: -42, tete: -16 });
const crabeD = v(crabe, { en: [-0.045, 0.205, -0.005], pel: -50, buste: -29, tete: -9, rot: -18, trot: 8, jambeG: { lev: 122, plan: 2, genou: 19, pointe: -14 }, brasD: { lev: 102, plan: -2, coude: 4, paume: -30, poing: 0.06, epaule: [0, 10] } });

const rame = v(JAMBES_DEVANT, { en: [-0.3, null, 0], pel: 0, buste: 2, jambes: { cheville: [0.45, null, 0.08], pied: -84, versGenou: [0.1, 1, 0] }, bras: { lev: 74, plan: 2, coude: 6, paume: 0, poing: 0.9, ecart: 4 } });
const tire = v(rame, { buste: -3, bras: { lev: -32, plan: 0, coude: 96, paume: 0, poing: 0.9, ecart: 16, epaule: [0, -10] } });

const pince = v(JAMBES_DEVANT, { en: [-0.3, null, 0], pel: 34, buste: 62, tete: 66, jambes: { cheville: [0.45, null, 0.08], pied: -84, versGenou: [0.1, 1, 0] }, bras: { main: [0.42, 0.14, 0.12], versCoude: [-0.2, -0.2, 1], doigts: [1, -0.1, -0.2], versPaume: [0, -0.2, -1], poing: 0.25 } });
const ecart = v(JAMBES_DEVANT, { en: [-0.2, null, 0], pel: 20, buste: 40, tete: 32, jambes: { lev: 104.5, plan: 50, genou: 3, rot: 50, pointe: -4 }, bras: { main: [0.32, null, 0.13], versCoude: [-0.6, 0, 1], doigts: [1, 0, -0.1], versPaume: [0, -1, 0], plat: 1, poing: 0 } });
const papillon = v(ASSIS, { en: [-0.16, null, 0], pel: 8, buste: 14, tete: 12, jambes: { cheville: [0.17, null, 0.045], versGenou: [0.42, 0.22, 1], pied: 10, ouv: 4, tranche: 72 }, bras: { main: [0.2, 0.12, 0.09], versCoude: [-0.5, -0.2, 1], doigts: [0.6, -0.5, -0.6], versPaume: [-0.2, -1, -0.3], poing: 0.4 } });
const torsion: PoseDef = {
  en: [-0.2, null, 0], pel: -2, buste: 2, tete: 0, rot: 48, trot: 26,
  jambeG: { cheville: [0.55, null, 0.09], pied: -80, versGenou: [0.1, 1, 0] }, jambeD: { cheville: [0.2, null, -0.18], ...PIED_PLAT, ouv: -16, tranche: 14, versGenou: [0.25, 1, -0.1] },
  brasG: { main: [-0.02, 0.25, -0.14], versCoude: [1, 0.6, -0.4], doigts: [-0.6, -0.8, -0.1], versPaume: [0, 0, 1], poing: 0.12 }, // round the knee, from outside
  brasD: { main: [-0.42, null, 0.12], versCoude: [-1, 0.2, 0.5], doigts: [-0.6, 0, 1], versPaume: [0, -1, 0], plat: 1, poing: 0 },
};

// knees from side to side, hands behind
const large = (d: -1 | 0 | 1): PoseDef => v(appui, { en: [-0.22, null, 0], pel: -22, buste: -16, tete: -8, lacet: 10 * d, bras: { ...DERRIERE, main: [-0.5, null, 0.2] }, jambeD: { cheville: [0.3, null, 0.26], versGenou: d ? [0.2, 0.16, d] : [0.3, 1, 0], pied: 0, ouv: d > 0 ? 20 : 0, tranche: d > 0 ? 80 : d < 0 ? -58 : 0 }, jambeG: { cheville: [0.3, null, 0.26], versGenou: d ? [0.2, 0.16, -d] : [0.3, 1, 0], pied: 0, ouv: d < 0 ? 20 : 0, tranche: d > 0 ? -58 : d < 0 ? 80 : 0 } });

const tailleur: Pick<Mouvement, 'position' | 'tour'> = { position: 'tailleur', tour: 78 };
const COTE_SOL: Bras = { main: [0, null, 0.36], versCoude: [-0.6, 0, 1], doigts: [0.3, 0, 1], versPaume: [0, -1, 0], plat: 1, poing: 0 };
const penche = v(TAILLEUR, { incl: 32, tincl: 6, brasD: { ...COTE_SOL, main: [0, null, 0.39] }, brasG: { lev: 158, plan: 90, coude: 30, paume: 30, poing: 0.06 } });
const droit = v(TAILLEUR, { brasD: { ...COTE_SOL, main: [0, 0.155, 0.28], doigts: [0.15, -1, 0.35], versPaume: [0.1, -0.35, -1], plat: 0, poing: 0.08 }, brasG: { lev: 170, plan: 80, coude: 6, paume: 0, poing: 0.06 } });
const nuque = v(TAILLEUR, { tincl: 30, brasG: { ...COTE_SOL, main: [-0.14, null, 0.34], doigts: [0.1, 0, 1], epaule: [-6, 0] }, brasD: { main: [0.0, 0.235, -0.01], sur: 'tete', versCoude: [0.1, 0.5, 1], doigts: [0, -1, -0.62], versPaume: [0, -0.62, 1], poing: 0.1 } });

export const ASSIS_: Record<string, Mouvement> = {
  'rotation-assise': { ...assis, tour: 52, depart: incline, phases: alterner({ 'tourner-d': tourne, 'revenir-d': incline }) },
  'dips-sol': { ...assis, depart: appui, phases: { plier: v(appui, { en: [-0.17, 0.11, 0], pel: -56, buste: -46, tete: -24 }), pousser: appui } },
  'planche-inversee': { ...assis, longue: true, depart: inversee, phases: { tenir: inversee } },
  'planche-inversee-jambe': { ...assis, longue: true, depart: inversee, phases: alterner({ 'lever-d': v(inversee, { jambeD: { lev: 64, genou: 3, pointe: 4 } }), 'poser-d': inversee }) },
  crabe: { ...assis, tour: 44, depart: crabe, phases: alterner({ 'toucher-d': { cles: [[1, crabeD]], lie: true }, 'poser-d': { cles: [[1, crabe]], lie: true } }) },
  'table-inversee': { ...assis, longue: true, depart: pose, phases: { monter: table, tenir: table, descendre: pose } },
  'tirage-elastique': { ...assis, accessoires: [{ quoi: 'elastique', entre: ['mainG', 'pieds', 'mainD'] }], depart: rame, phases: { tirer: tire, tenir: tire, revenir: rame } },
  'pince-assise': tenue(pince, 16),
  'ecart-assis': tenue(ecart, 70, { oeil: 16 }),
  papillon: tenue(papillon, 66),
  'torsion-assise': tenue(torsion, 52),
  'genoux-bascules': { ...assis, tour: 62, oeil: 14, depart: large(-1), phases: alterner({ 'basculer-d': [[0.5, large(0)], [1, large(1)]] }) },
  sirene: { ...tailleur, depart: v(TAILLEUR, { brasD: COTE_SOL, brasG: { lev: 12, plan: 80, coude: 12, paume: -20 } }), phases: { pencher: penche, revenir: droit } },
  nuque: { ...tailleur, depart: nuque, phases: { tenir: nuque } },
  'respiration-assise': { ...tailleur, tour: 66, souffle: 'ample', yeux: 'clos', depart: TAILLEUR, phases: { inspirer: v(TAILLEUR, { buste: 1, tete: 0, bras: { ...TAILLEUR.bras!, epaule: [2, -3] } }), souffler: TAILLEUR } },
};
