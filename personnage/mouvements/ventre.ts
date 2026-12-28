import { alterner, type Mouvement } from '../mouvement';
import { type Bras, type PoseDef, varier as v } from '../pose';
import { jambesAuSol, VENTRE } from './bases';

const base: Pick<Mouvement, 'position' | 'tour'> = { position: 'ventre', tour: 16 };
const DEVANT: Bras = { lev: 170, plan: 18, coude: 4, paume: 0, poing: 0.05 };
const long = v(VENTRE, { bras: { main: [0.93, null, 0.15], versCoude: [0, 0.2, 1], doigts: [1, 0, 0], versPaume: [0, -1, 0], plat: 1, poing: 0 } });
const leve = v(VENTRE, { pel: 92, buste: 72, tete: 74, jambes: jambesAuSol(92), bras: { lev: -14, plan: -20, coude: 2, paume: 0, poing: 0.05 } });
const superman = v(VENTRE, { pel: 91, buste: 74, tete: 74, bras: { ...DEVANT, lev: 172 }, jambes: { lev: -11, genou: 2, pointe: 60 } });
const nage = v(VENTRE, { pel: 91, buste: 78, tete: 78, brasG: { ...DEVANT, lev: 184 }, brasD: { ...DEVANT, lev: 166 }, jambeD: { lev: -14, genou: 2, pointe: 60 }, jambeG: { lev: -4, genou: 2, pointe: 60 } });
const ange = v(VENTRE, { buste: 82, tete: 84, bras: { lev: 172, plan: 26, coude: 4, paume: 0, poing: 0.05 } });
const deploie = v(ange, { bras: { lev: 134, plan: 88, coude: 5, paume: 0, poing: 0.05 } }); // the arms sweep above the floor
const tirage = v(VENTRE, { buste: 78, tete: 80, bras: { ...DEVANT, lev: 170, rot: 84, paume: -84 } }), tire = v(VENTRE, { buste: 74, tete: 76, bras: { lev: 38, plan: 98, coude: 128, rot: 84, paume: -110, poing: 0.7, epaule: [0, -10] } });
const PAUME: Bras = { main: [0.35, null, 0.25], versCoude: [-1, 0.5, 0.15], doigts: [1, 0, 0], versPaume: [0, -1, 0], plat: 1, poing: 0 };
const pose = v(VENTRE, { bras: PAUME }), cobra = v(VENTRE, { pel: 82, buste: 40, tete: 22, jambes: jambesAuSol(82), bras: PAUME });
const sphinx: PoseDef = v(VENTRE, { pel: 84, buste: 56, tete: 34, jambes: jambesAuSol(84), bras: { main: [0.52, null, 0.15], versCoude: [-0.3, -1, 0.1], doigts: [1, 0, 0], versPaume: [0, -1, 0], plat: 1, poing: 0 } });
/** One knee bent, the thigh on the floor. */
const talon = (genou: number): PoseDef => v(sphinx, { jambeD: { lev: 2, genou, plan: 0, pied: 172 + genou * 0.55 } });
// push-up of the cobra: elbows against the ribs, the hips stay down
const COTES: Bras = { main: [0.32, null, 0.2], versCoude: [-1, 0.6, 0.02], doigts: [1, 0, 0], versPaume: [0, -1, 0], plat: 1, poing: 0 };
const cobraBas = v(VENTRE, { buste: 87, tete: 86, bras: COTES }), cobraHaut = v(VENTRE, { pel: 78, buste: 25, tete: 6, bras: COTES, jambes: jambesAuSol(78) });

export const VENTRES: Record<string, Mouvement> = {
  flechette: { ...base, depart: VENTRE, phases: { lever: leve, tenir: leve, descendre: VENTRE } },
  superman: { ...base, depart: long, phases: { lever: superman, tenir: v(superman, { buste: 73 }), descendre: long } },
  nageur: { ...base, depart: v(nage, { brasG: nage.brasD!, brasD: nage.brasG!, jambeD: nage.jambeG!, jambeG: nage.jambeD! }), phases: alterner({ 'changer-d': nage }) },
  'ange-ventre': { ...base, tour: 40, oeil: 16, depart: ange, phases: { ouvrir: [[0.25, deploie], [0.5, v(ange, { bras: { lev: 92, plan: 96, coude: 6, paume: 0, poing: 0.05 } })], [1, v(ange, { bras: { lev: 14, plan: 120, coude: 4, paume: 10, poing: 0.05 } })]], revenir: [[0.5, v(ange, { bras: { lev: 92, plan: 96, coude: 6, paume: 0, poing: 0.05 } })], [0.75, deploie], [1, ange]] } },
  'tirage-ventre': { ...base, tour: 36, oeil: 14, depart: tirage, phases: { tirer: tire, tenir: tire, tendre: tirage } },
  sphinx: { ...base, depart: sphinx, phases: { tenir: sphinx } },
  'coups-talon': { ...base, depart: sphinx, phases: alterner({ 'plier-d': [[0.42, talon(112)], [0.58, talon(92)], [0.72, talon(116)], [0.86, talon(94)], [1, talon(118)]], 'allonger-d': sphinx }) }, // two small kicks towards the seat
  'pompe-cobra': { ...base, depart: cobraBas, phases: { pousser: cobraHaut, descendre: cobraBas } },
  cobra: { ...base, depart: pose, phases: { monter: cobra, tenir: cobra, descendre: pose } },
};
