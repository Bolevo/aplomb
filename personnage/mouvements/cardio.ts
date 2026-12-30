import { alterner, type Cle, type Mouvement, type PhaseDef } from '../mouvement';
import { type Bras, type Jambe, miroir, type PoseDef, varier as v } from '../pose';
import type { V3 } from '../maths';
import { AVANT_BRAS, DEBOUT, LE_LONG, MAIN_PLATE } from './bases';

// Movements in rhythm: phases of half a second that flow into one another. A limb is said the same
// way (a place) all along, so that nothing stops on the way; a foot has landed before it carries.
const debout: Pick<Mouvement, 'position'> = { position: 'debout' };
const lie = (...cles: Cle[]): PhaseDef => ({ cles, lie: true });
const R = Math.PI / 180, GENOU: V3 = [1, 0.2, 0.12];

/** A foot on the floor, by its ankle when flat: the heel up by `pied` degrees, the toes out by `ouv`. */
const sol = (a: number, d: number, pied = 0, ouv = 0, versGenou: V3 = [1, 0.2, 0.12 + ouv / 60]): Jambe => ({ balle: [a + 0.13, null, d], pied, solOrteils: 0, ouv, versGenou });
/** A foot in the air, by its ball. */
const air = (a: number, h: number, d: number, pied = 20, versGenou = GENOU): Jambe => ({ balle: [a, h, d], pied, solOrteils: pied * 0.8, versGenou });
/** The same, by the angles of the leg: thigh `lev` from the vertical, knee bent by `genou`; `h`, `a`: where its hip is, `d` where the foot is. */
function leve(lev: number, genou: number, pied: number, h = 0.832, a = 0, d = 0.09, versGenou = GENOU): Jambe {
  const s = (genou - lev) * R, p = pied * R; // the shin leans back by s; from the ankle to the ball of a flat foot: 13 cm forward, 5 down
  return air(a + 0.363 * Math.sin(lev * R) - 0.402 * Math.sin(s) + 0.13 * Math.cos(p) - 0.05 * Math.sin(p), h - 0.363 * Math.cos(lev * R) - 0.402 * Math.cos(s) - 0.13 * Math.sin(p) - 0.05 * Math.cos(p), d, pied, versGenou);
}

// ---- walking on the spot
/** Arms of a walker, the left one forward; `k`: how far they swing. */
const balance = (k: number, coude = 88): PoseDef => ({ brasG: { lev: 46 * k, plan: 2, coude, paume: 0, poing: 0.5, ecart: 10 }, brasD: { lev: -36 * k, plan: 0, coude: coude - 8 * k, paume: 0, poing: 0.5, ecart: 12 } });
const marcheHaut = v(DEBOUT, { en: [0, 0.834, -0.035], lacet: -4, pel: 1, buste: 3, rot: 7, trot: -3, ...balance(0.8), jambeG: sol(-0.02, 0.08), jambeD: leve(56, 78, 14, 0.834) });
// half way: the left foot lands on its ball, the right heel leaves
const marcheBas = v(DEBOUT, { en: [0.005, 0.815, 0], pel: 3, buste: 4, ...balance(0, 86), jambeG: sol(-0.02, 0.08, 16), jambeD: sol(0, 0.08, 20) });

// ---- steps to the side, facing the viewer across the mat
const joints = v(DEBOUT, { cap: 90, en: [0, 0.832, 0], bras: { ...LE_LONG, plan: 86 }, jambes: sol(0, 0.055) });
const CIEL: Bras = { lev: 152, plan: 86, coude: 8, paume: 0, poing: 0.06 };
const pasOuvert = v(joints, { en: [-0.01, 0.775, 0.2], pel: 4, buste: 2, tete: -2, incl: -2, bras: CIEL, jambeD: sol(0, 0.5, 0, 14) });
const ouvre = (a: number, d: number, h: number, lev: number, pied: number, en = d / 3): PoseDef => v(joints, { en: [0, 0.832 - 0.05 * en * 4, en], bras: { ...CIEL, lev, coude: 12 }, jambeD: air(0.13 + a, h, d, pied) });

// ---- heels to the seat, swaying from one leg to the other
const large = v(DEBOUT, { cap: 90, en: [-0.03, 0.75, 0], pel: 6, buste: 6, tete: 1, bras: { lev: 86, plan: 4, coude: 6, paume: -20, poing: 0.35 }, jambes: sol(0, 0.25, 0, 10) });
const talonD = v(large, { en: [-0.03, 0.77, -0.205], pel: 9, buste: 7, incl: -3, bras: { lev: -40, plan: 14, coude: 112, paume: 0, poing: 0.6, epaule: [0, -10] }, jambeD: leve(2, 106, 116, 0.77, -0.03, 0.0) });

// ---- boxing: the fists by their place, so that a punch goes straight
const garde = (a: number, h: number): Bras => ({ main: [a + 0.235, h + 0.055, 0.095], versCoude: [-0.15, -1, 0.32], doigts: [0.12, 1, -0.22], versPaume: [-0.35, 0, -1], poing: 1 });
const direct = (a: number, h: number): Bras => ({ main: [a + 0.54, h + 0.0, 0.015], versCoude: [0, -1, 0.7], doigts: [1, 0.12, 0], versPaume: [0, -0.55, -1], poing: 1 });
const enGarde = v(DEBOUT, { en: [-0.02, 0.795, 0], lacet: -6, pel: 5, buste: 6, tete: 5, trot: 6, bras: garde(0.02, 1.24), jambeG: sol(0.14, 0.11, 0, 0), jambeD: sol(-0.24, 0.13, 18, 14) });
const directD = v(enGarde, { en: [0.015, 0.79, -0.01], lacet: -26, rot: -20, pel: 7, buste: 9, trot: 36, brasD: direct(0.07, 1.225), jambeD: sol(-0.24, 0.13, 38, -26) });
const directG = v(enGarde, { en: [-0.01, 0.79, 0], lacet: 6, rot: 20, buste: 8, trot: -20, brasG: direct(0.07, 1.225), jambeD: sol(-0.24, 0.13, 20, 12) });
const face = v(enGarde, { en: [-0.02, 0.79, 0], lacet: 0, trot: 0, jambes: sol(-0.01, 0.17, 0, 10) });
const faceG = v(face, { en: [0, 0.785, 0.01], lacet: 10, rot: 20, buste: 8, trot: -26, brasG: direct(0.07, 1.22), jambeG: sol(-0.01, 0.17, 14, -4) });
const faceD = v(face, { en: [0.005, 0.785, -0.01], lacet: -14, rot: -24, buste: 9, trot: 32, brasD: direct(0.07, 1.22), jambeD: sol(-0.01, 0.17, 28, -18) });
const esquive = v(face, { en: [-0.2, 0.535, 0], pel: 38, buste: 32, tete: 10, bras: garde(0.05, 0.93) });

// ---- elbow to knee, standing
const TEMPES: Bras = { main: [0.02, 0.055, 0.125], sur: 'tete', versCoude: [0.2, 0.05, 1], doigts: [-0.5, 0.45, -0.55], versPaume: [0.15, 0, -1], poing: 0.15 };
const ouvertHaut = v(DEBOUT, { en: [0, 0.832, 0], bras: TEMPES, jambes: sol(-0.01, 0.1) });
const croiseD = v(ouvertHaut, { en: [-0.03, 0.825, -0.05], lacet: 8, pel: -14, buste: 34, rot: 38, incl: 8, tete: 38, trot: 4, brasG: { ...TEMPES, versCoude: [1, -0.75, 0.2] }, brasD: { ...TEMPES, versCoude: [-0.1, 0, 1] }, jambeG: sol(-0.01, 0.1), jambeD: leve(118, 116, 30, 0.825, -0.03, 0.03, [1, 0.6, -0.15]) });

// ---- squat, then up on the toes with the arms to the sky
const bas = (a: number, h: number, d: number): Bras => ({ main: [a, h, d], versCoude: [-0.4, 0.2, 1], doigts: [0.35, -1, 0], versPaume: [-0.3, 0, -1], poing: 0.1 });
const HAUT: Bras = { main: [0.03, 1.74, 0.13], versCoude: [0.6, 0, 1], doigts: [0, 1, -0.05], versPaume: [0.2, 0, -1], poing: 0.06 };
const devant = (a: number, h: number, d = 0.17): Bras => ({ main: [a, h, d], versCoude: [-0.2, -0.7, 0.8], doigts: [1, 0.1, 0], versPaume: [0, -0.4, -1], poing: 0.1 });
const accroupi = v(DEBOUT, { en: [-0.25, 0.45, 0], pel: 44, buste: 44, tete: 20, bras: bas(0.12, 0.3, 0.07), jambes: sol(-0.02, 0.2, 0, 16) });
const etire = v(DEBOUT, { en: [0.035, 0.905, 0], pel: 1, buste: -2, tete: -6, bras: { ...HAUT, main: [0.05, 1.86, 0.14] }, jambes: sol(-0.02, 0.2, 40, 14) });

// ---- burpees: the hands stay where they are, the feet go and come back
const MAINS: Bras = { main: [0.42, null, 0.17], versCoude: [-1, 0, 0.5], ...MAIN_PLATE }, PIEDS = -0.06, RECUL = -1.01;
const pose = (en: PoseDef['en'], pel: number, buste: number, tete: number, brasX: Bras, x: PoseDef = {}): PoseDef => v(DEBOUT, { en, pel, buste, tete, bras: brasX, jambes: sol(PIEDS, 0.1), ...x });
const boule = pose([-0.185, 0.487, 0], 68, 93, 82, MAINS, { jambes: sol(PIEDS, 0.11, 46, 6, [1, 0.3, 0.35]) });
const leveCiel = pose([0, 0.832, 0], 0, -2, -5, { ...HAUT, main: [-0.02, 1.785, 0.14] }, { en: [-0.05, 0.832, 0] });
const plonge = pose([-0.2, 0.6, 0], 52, 64, 56, devant(0.34, 0.5), { jambes: sol(PIEDS, 0.105, 14, 6, [1, 0.3, 0.3]) });
/** A foot of the plank. */
const tendu = (d = 0.09, a = RECUL): Jambe => ({ balle: [a + 0.13, null, d], pied: 82, solOrteils: 0, versGenou: [0.35, -1, 0] });
const planche: PoseDef = { en: [-0.12, 0.398, 0], pel: 71, buste: 72, tete: 74, bras: MAINS, jambes: tendu() };
const unPied = v(boule, { en: [-0.155, 0.445, 0.015], pel: 74, buste: 80, tete: 78, jambeD: tendu(), jambeG: sol(PIEDS, 0.11, 50, 4, [1, 0.3, 0.3]) }); // the left foot still under the body
const passeD = v(boule, { en: [-0.175, 0.475, -0.02], pel: 73, buste: 88, jambeG: sol(PIEDS, 0.11, 48, 4, [1, 0.3, 0.3]), jambeD: air(-0.42, 0.12, 0.1, 70, [1, -0.4, 0.2]) });
const passeG = v(planche, { en: [-0.13, 0.425, 0.02], pel: 75, buste: 76, jambeG: air(-0.42, 0.12, 0.1, 70, [1, -0.4, 0.2]) });

// ---- plank, a foot to the side
const pl: PoseDef = { en: [-0.04, 0.398, 0], pel: 71, buste: 71, tete: 73, bras: { ...MAINS, main: [0.5, null, 0.17] }, jambes: tendu(0.05, -0.93) };
const ecart = v(pl, { jambeD: { ...tendu(0.36, -0.9), ouv: 8 } }), enRoute = v(pl, { en: [-0.04, 0.4, -0.008], jambeD: { balle: [-0.78, 0.065, 0.2], pied: 80, solOrteils: 40, versGenou: [0.35, -1, 0] } });

// ---- running on the spot: pushed by one foot, received by the other, both in the air between the two
/** Arms of a runner; `k` from -1 (the right one forward) to 1 (the left one). */
const course = (k: number): PoseDef => { const b = (x: number): Bras => ({ lev: 6 + 42 * x, plan: 2, coude: 92, paume: 0, poing: 0.6, ecart: 8 }); return { brasG: b(k), brasD: b(-k) }; };
const courir = (h: number, d: number, k: number, jambeG: Jambe, jambeD: Jambe): PoseDef => v(DEBOUT, { en: [0, h, d], lacet: -4 * k, rot: 8 * k, trot: -4 * k, pel: 3, buste: 4, tete: 2, ...course(k), jambeG, jambeD });
const coureur: Cle[] = [
  [0.28, courir(0.845, 0.022, -0.5, leve(52, 74, 20, 0.845, 0, 0.085), sol(-0.03, 0.08, 40))],
  [0.5, courir(0.872, 0, 0, air(0.12, 0.085, 0.085, 28), air(0.1, 0.06, 0.085, 46))],
  [0.72, courir(0.846, -0.022, 0.5, sol(-0.03, 0.08, 26), leve(56, 84, 30, 0.846, 0, 0.085))],
  [1, courir(0.822, -0.035, 1, sol(-0.03, 0.08, 16), leve(86, 98, 16, 0.822, 0, 0.085))],
];

// ---- star jumps
const etoile = (h: number, d: number, pied: number, lev: number, vol = 0): PoseDef => v(joints, { en: [-0.01, h, 0], pel: 4, buste: 3, bras: { ...CIEL, lev, coude: 10 }, jambes: vol ? air(0.13, vol, d, pied) : sol(0, d, pied, d * 30) });
const etoileFermee = etoile(0.802, 0.065, 0, 10);

// ---- burpees with a push-up, and with jumps
const LARGE: Bras = { ...MAINS, main: [0.42, null, 0.2] }, OUVERT: Bras = { ...LARGE, versCoude: [-0.8, 0.25, 0.75] };
const b = (p: PoseDef): PoseDef => v(p, { bras: LARGE });
const plancheL = b(planche), pompeBas = v(planche, { en: [-0.08, 0.203, 0], pel: 86, buste: 86, tete: 82, bras: OUVERT }), bouleL = b(boule);
const envol = v(bouleL, { en: [-0.155, 0.535, 0], pel: 88, buste: 97, tete: 82, jambes: air(-0.52, 0.2, 0.1, 86, [1, -0.5, 0.2]) }); // both feet thrown back, or brought back
const enLair = pose([-0.03, 0.975, 0], 0, -3, -6, { ...HAUT, main: [0.0, 1.925, 0.13] }, { jambes: air(PIEDS + 0.1, 0.1, 0.09, 56) });
const appel = pose([-0.06, 0.875, 0], 6, 6, 0, devant(0.4, 1.4), { jambes: sol(PIEDS, 0.1, 40) });
const receptionne = pose([-0.05, 0.85, 0], 3, 2, 0, devant(0.24, 1.66, 0.15), { jambes: sol(PIEDS, 0.1, 26) });
const debutDebout = pose([-0.05, 0.822, 0], 2, 2, 0, { main: [0.0, 0.83, 0.25], versCoude: [-0.8, 0, 0.7], doigts: [0.15, -1, 0], versPaume: [0, 0, -1], poing: 0.15 });

// ---- skater's jumps, across the mat
const glisse = (en: PoseDef['en'], pel: number, jambeG: Jambe, jambeD: Jambe, g: number, x: PoseDef = {}): PoseDef => v(DEBOUT, { cap: 90, en, pel, buste: pel, tete: pel * 0.35, jambeG, jambeD, brasG: { lev: 22 + 66 * g, plan: 6 - 14 * g, coude: 34 - 16 * g, paume: 0, ecart: 14 - 8 * g }, brasD: { lev: 10 - 58 * g, plan: 6 - 14 * g, coude: 30 - 14 * g, paume: 0, ecart: 14 }, ...x });
const DERRIERE: V3 = [0.7, -1, -0.2];
const patinBas = glisse([-0.16, 0.57, 0.33], 42, air(-0.4, 0.05, -0.42, 62, DERRIERE), sol(0, 0.36, 0, 6), 1, { incl: -6, rot: 10 });
const patinVol = glisse([-0.08, 0.83, 0], 24, air(-0.02, 0.1, 0.4, 48), air(0.12, 0.09, 0.36, 24), 0, { incl: -3 });

// ---- lunges that change legs in the air; the left foot in front first
const arriere = (pied: number): Jambe => ({ balle: [-0.4, null, 0.09], pied, solOrteils: 0, versGenou: [0.5, -1, 0] });
const fente = (h: number, front: number, back: number, k: number): PoseDef => v(DEBOUT, { en: [0.02, h, 0], pel: 5, buste: 5, tete: 2, ...course(-k), jambeG: sol(0.33, 0.09, front), jambeD: arriere(back) });
const fenteBas = fente(0.47, 0, 68, 1), fenteVol = v(DEBOUT, { en: [0.01, 0.94, 0], pel: 3, buste: 3, tete: 0, ...course(0), jambeG: air(0.12, 0.17, 0.09, 40), jambeD: air(0.06, 0.13, 0.09, 58) });

// ---- fast climber: the feet change places
const G = 0.09, court = (h: number, jambeG: Jambe, jambeD: Jambe, x: PoseDef = {}): PoseDef => v(pl, { en: [-0.04, h, 0], jambeG, jambeD, ...x });
const pousse = (k: number, h: number): Jambe => leve(-68 + 126 * k, 4 + 136 * Math.sin(Math.PI / 2 * Math.min(1, k * 1.15)), 84 + 46 * k, h, -0.04, G, [1, -1 + 1.4 * k, 0.12]);
const surOrteils = (pied = 82): Jambe => ({ ...tendu(G, -0.91), pied });
const grimpeD = court(0.402, surOrteils(), pousse(1, 0.402), { buste: 77, tete: 78, pel: 73 });

// ---- one leg
const surD = v(DEBOUT, { en: [0, 0.832, 0.05], bras: LE_LONG, jambeD: sol(-0.02, 0.09), jambeG: leve(2, 72, 72, 0.832, 0, 0.08) });
const uneJambe = (a: number, h: number, pel: number, buste: number, lev: number, jambeG: Jambe, d = 0.05): PoseDef => v(surD, { en: [a, h, d], pel, buste, tete: buste * 0.45, bras: { lev, plan: 6, coude: 5, paume: -20, poing: 0.08 }, jambeG });

// ---- archer's push-up, the hands wide
const archer = v(pl, { en: undefined, ancre: 'balles', bras: { ...MAINS, main: [0.47, null, 0.36], doigts: [1, 0, 0.4], versCoude: [-0.6, 0.2, 0.8] }, jambes: { lev: 3, plan: 90, genou: 0, pied: 82, solOrteils: 0 } });
const archerHaut: PoseDef = { ...archer, en: [-0.8, null, 0], pel: 74, buste: 74, tete: 76 };
const archerD = v(archerHaut, { lacet: 9, pel: 85, buste: 85, tete: 82, brasG: { ...archer.bras, versCoude: [-0.3, 0.7, 0.4] }, brasD: { ...archer.bras, versCoude: [-0.8, 0.3, 0.6] } });

// ---- from the forearms to the hands, one after the other
const COUDE: Bras = { ...AVANT_BRAS, main: [0.71, null, 0.12] }, MAIN: Bras = { ...MAINS, main: [0.5, null, 0.17] }, PLI: Bras = { ...MAIN, versCoude: [-1, 0.25, 0.6] };
const surCoudes: PoseDef = { ancre: 'balles', en: [-0.8, null, 0], pel: 82, buste: 82, tete: 83, bras: COUDE, jambes: { lev: 2, plan: 90, genou: 0, pied: 82, solOrteils: 0 } };
const surMains = v(surCoudes, { pel: 71, buste: 71, tete: 73, bras: MAIN });
const mixte = v(surCoudes, { pel: 78, buste: 76, rot: 13, trot: -8, tete: 78, brasD: PLI }); // the right hand is down, the left forearm still
const leveMain = (a: number): Bras => ({ ...PLI, main: [a, 0.085, 0.15], plat: 0, versCoude: [-0.8, 0.1, 0.9] });

// ---- plank, an arm and the other leg lifted
const plLarge = v(pl, { jambes: tendu(0.17, -0.92) });
const oiseau = v(plLarge, { en: [-0.045, 0.4, -0.012], tete: 80, brasD: { main: [0.86, 0.5, 0.16], versCoude: [0, -0.4, 1], doigts: [1, 0.05, 0], versPaume: [0, 0, -1], plat: 0, poing: 0.06 }, jambeG: leve(-86, 2, 112, 0.4, -0.045, 0.14, [0.1, -1, 0.1]) });

export const CARDIO: Record<string, Mouvement> = {
  'marche-active': { ...debout, tour: 34, depart: v(DEBOUT, { ...balance(0, 88), jambes: sol(-0.01, 0.08) }), phases: alterner({ 'pas-d': lie([0.5, marcheBas], [1, marcheHaut]) }) },
  'pas-ouverts': {
    ...debout, tour: -8, depart: joints, phases: alterner({
      'ouvrir-d': lie([0.4, ouvre(0, 0.27, 0.09, 78, 12)], [0.76, v(pasOuvert, { en: [0, 0.8, 0.15], bras: { ...CIEL, lev: 138 }, jambeD: sol(0, 0.5, 12, 12) })], [1, pasOuvert]),
      'fermer-d': lie([0.24, v(pasOuvert, { en: [0, 0.8, 0.13], bras: { ...CIEL, lev: 134 }, jambeD: sol(0, 0.5, 18, 12) })], [0.6, ouvre(0, 0.24, 0.08, 62, 22)], [0.9, v(joints, { bras: { ...CIEL, lev: 14 }, jambeD: sol(0, 0.055, 8) })], [1, joints]),
    }),
  },
  'talons-fesses': {
    ...debout, tour: -44, depart: large, phases: alterner({
      // the thigh stays down, the shin swings: the foot goes round, not straight
      'talon-d': lie([0.2, v(large, { en: [-0.03, 0.765, 0.155], bras: { lev: 26, plan: 8, coude: 62, paume: -10, poing: 0.45 }, jambeG: leve(4, 58, 52, 0.765, -0.03, 0.12) })], [0.42, v(large, { en: [-0.03, 0.752, 0.04], jambeG: sol(0, 0.25, 12, 10) })], [0.6, v(large, { en: [-0.03, 0.75, -0.08], bras: { lev: 78, plan: 5, coude: 16, paume: -14, poing: 0.4 }, jambeD: sol(0, 0.25, 24, 8) })], [0.8, v(large, { en: [-0.03, 0.765, -0.155], bras: { lev: 26, plan: 8, coude: 62, paume: -10, poing: 0.45 }, jambeD: leve(4, 58, 62, 0.765, -0.03, 0.1) })], [1, talonD]),
    }),
  },
  directs: { ...debout, tour: 34, depart: enGarde, phases: { 'direct-d': lie([0.42, enGarde], [0.9, directD], [1, directD]), 'direct-g': lie([0.42, enGarde], [0.9, directG], [1, directG]) } },
  'directs-esquive': {
    ...debout, tour: 36, depart: face, phases: {
      'direct-un': lie([0.3, face], [0.86, faceG], [1, faceG]), 'direct-deux': lie([0.42, face], [0.9, faceD], [1, faceD]),
      esquiver: lie([0.3, v(face, { en: [-0.05, 0.75, 0], pel: 14, buste: 14, bras: garde(0.03, 1.19) })], [0.9, esquive], [1, esquive]), remonter: lie([0.85, face], [1, face]),
    },
  },
  'coude-genou-debout': {
    ...debout, tour: 56, depart: ouvertHaut, phases: alterner({
      'croiser-d': lie([0.3, v(ouvertHaut, { en: [-0.005, 0.826, -0.04], pel: 1, buste: 5, rot: 6, jambeG: sol(-0.01, 0.1), jambeD: sol(-0.01, 0.1, 30) })], [0.9, croiseD], [1, croiseD]),
      'deplier-d': lie([0.72, v(ouvertHaut, { en: [0, 0.824, -0.015], jambeG: sol(-0.01, 0.1), jambeD: sol(-0.01, 0.1, 14) })], [1, ouvertHaut]),
    }),
  },
  'squat-bras-ciel': {
    ...debout, tour: 40, depart: v(DEBOUT, { en: [-0.02, 0.822, 0], bras: { main: [0.02, 0.8, 0.25], versCoude: [-0.6, 0, 1], doigts: [0.1, -1, 0], versPaume: [0, 0, -1] }, jambes: sol(-0.02, 0.2, 0, 15) }), phases: {
      descendre: lie([0.3, v(etire, { en: [-0.02, 0.8, 0], pel: 9, buste: 9, tete: 2, bras: devant(0.46, 1.46), jambes: sol(-0.02, 0.2, 0, 15) })], [0.62, v(accroupi, { en: [-0.17, 0.6, 0], pel: 34, buste: 34, tete: 14, bras: devant(0.44, 0.86, 0.13) })], [1, accroupi]),
      monter: lie([0.4, v(accroupi, { en: [-0.14, 0.64, 0], pel: 30, buste: 30, tete: 10, bras: devant(0.46, 0.9, 0.13) })], [0.7, v(etire, { en: [0, 0.835, 0], pel: 5, buste: 3, tete: 0, bras: devant(0.42, 1.56), jambes: sol(-0.02, 0.2, 8, 15) })], [1, etire]),
    },
  },
  'burpee-marche': {
    ...debout, tour: 14, depart: v(DEBOUT, { en: [-0.05, 0.832, 0], jambes: sol(PIEDS, 0.1) }), phases: {
      poser: lie([0.3, pose([-0.08, 0.79, 0], 12, 16, 10, devant(0.4, 1.38))], [0.66, plonge], [1, boule]),
      reculer: lie([0.12, v(boule, { en: [-0.182, 0.485, -0.015], pel: 70 })], [0.28, passeD], [0.46, unPied], [0.58, v(unPied, { en: [-0.145, 0.435, 0.02], pel: 74, buste: 78 })], [0.75, passeG], [0.92, planche], [1, planche]),
      avancer: lie([0.1, v(planche, { en: [-0.125, 0.405, 0.012], pel: 73 })], [0.27, v(planche, { en: [-0.13, 0.43, -0.02], pel: 75, buste: 76, jambeD: air(-0.42, 0.12, 0.1, 70, [1, -0.4, 0.2]) })], [0.45, v(unPied, { en: [-0.145, 0.435, -0.015], jambeG: tendu(), jambeD: sol(PIEDS, 0.11, 50, 4, [1, 0.3, 0.3]) })], [0.58, v(unPied, { en: [-0.155, 0.445, -0.02], pel: 73, jambeG: tendu(), jambeD: sol(PIEDS, 0.11, 48, 4, [1, 0.3, 0.3]) })], [0.76, v(boule, { en: [-0.175, 0.475, 0.02], pel: 72, buste: 88, jambeD: sol(PIEDS, 0.11, 47, 4, [1, 0.3, 0.3]), jambeG: air(-0.42, 0.12, 0.1, 70, [1, -0.4, 0.2]) })], [0.93, boule], [1, boule]),
      relever: lie([0.36, v(plonge, { en: [-0.19, 0.6, 0], bras: devant(0.36, 0.55) })], [0.7, pose([-0.08, 0.8, 0], 12, 12, 6, devant(0.38, 1.46))], [1, leveCiel]),
    },
  },
  'planche-ecarts': { position: 'quatre-pattes', tour: -36, oeil: 19, depart: pl, phases: alterner({ 'ecarter-d': lie([0.46, enRoute], [0.86, ecart], [1, ecart]), 'ramener-d': lie([0.12, ecart], [0.52, enRoute], [0.9, pl], [1, pl]) }) },
  'course-sur-place': { ...debout, tour: 34, enlAir: true, depart: v(DEBOUT, { ...course(0), jambes: sol(-0.03, 0.08, 10) }), phases: alterner({ 'pas-d': lie(...coureur) }) },
  'sauts-etoile': {
    ...debout, tour: -8, enlAir: true, depart: joints, phases: {
      ouvrir: lie([0.16, etoile(0.812, 0.065, 14, 24)], [0.48, etoile(0.89, 0.28, 34, 92, 0.075)], [0.76, etoile(0.775, 0.43, 16, 140)], [1, etoile(0.725, 0.43, 4, 158)]),
      fermer: lie([0.18, etoile(0.765, 0.43, 20, 138)], [0.5, etoile(0.89, 0.24, 36, 78, 0.075)], [0.78, etoile(0.835, 0.065, 18, 24)], [1, etoileFermee]),
    },
  },
  'burpee-pompe': {
    ...debout, tour: 14, depart: debutDebout, phases: {
      poser: lie([0.3, pose([-0.08, 0.79, 0], 12, 16, 10, devant(0.4, 1.38))], [0.66, plonge], [1, bouleL]),
      reculer: lie([0.24, b(passeD)], [0.45, b(unPied)], [0.7, b(passeG)], [0.92, plancheL], [1, plancheL]),
      descendre: pompeBas, pousser: plancheL,
      avancer: lie([0.26, v(plancheL, { en: [-0.13, 0.43, -0.02], pel: 75, buste: 76, jambeD: air(-0.42, 0.12, 0.1, 70, [1, -0.4, 0.2]) })], [0.48, v(bouleL, { en: [-0.15, 0.44, -0.015], pel: 74, buste: 80, jambeG: tendu(), jambeD: sol(PIEDS, 0.11, 50, 4, [1, 0.3, 0.3]) })], [0.74, v(bouleL, { en: [-0.175, 0.475, 0.02], pel: 72, buste: 88, jambeD: sol(PIEDS, 0.11, 47, 4, [1, 0.3, 0.3]), jambeG: air(-0.42, 0.12, 0.1, 70, [1, -0.4, 0.2]) })], [0.95, bouleL], [1, bouleL]),
      relever: lie([0.36, v(plonge, { en: [-0.19, 0.6, 0], bras: devant(0.36, 0.55) })], [0.7, pose([-0.08, 0.8, 0], 12, 12, 6, devant(0.38, 1.46))], [1, leveCiel]),
    },
  },
  burpee: {
    ...debout, tour: 14, enlAir: true, depart: debutDebout, phases: {
      poser: lie([0.4, v(plonge, { en: [-0.16, 0.66, 0], pel: 44, buste: 52, tete: 44, bras: devant(0.3, 0.66) })], [0.86, bouleL], [1, v(bouleL, { en: [-0.18, 0.48, 0] })]),
      reculer: lie([0.42, envol], [0.8, v(plancheL, { en: [-0.12, 0.41, 0] })], [1, plancheL]),
      descendre: pompeBas, pousser: plancheL,
      avancer: lie([0.16, v(plancheL, { en: [-0.115, 0.385, 0], pel: 72 })], [0.55, envol], [0.9, bouleL], [1, bouleL]),
      sauter: lie([0.4, v(plonge, { en: [-0.17, 0.63, 0], pel: 40, buste: 46, tete: 30, bras: devant(0.26, 0.68, 0.2) })], [0.7, appel], [1, enLair]),
      amortir: lie([0.2, receptionne], [0.44, pose([-0.13, 0.7, 0], 24, 24, 10, devant(0.36, 1.0, 0.18))], [1, debutDebout]),
    },
  },
  'patineur-saute': {
    ...debout, tour: -10, enlAir: true, depart: miroir(patinBas), phases: alterner({
      'sauter-d': lie([0.3, glisse([-0.14, 0.64, -0.24], 36, sol(0, 0.36, 10, 6), air(-0.16, 0.08, -0.12, 44, [1, -0.2, 0.1]), -0.6, { incl: 3, rot: -5 })], [0.62, glisse([-0.1, 0.79, -0.08], 28, sol(0, 0.36, 44, 6), air(0.06, 0.12, 0.2, 26), -0.15)], [1, patinVol]),
      'amortir-d': lie([0.3, glisse([-0.1, 0.74, 0.17], 28, air(-0.16, 0.13, 0.16, 56, [1, -0.3, 0]), sol(0, 0.36, 12, 6), 0.4, { incl: -4, rot: 4 })], [0.85, patinBas], [1, patinBas]),
    }),
  },
  'fente-sautee': {
    ...debout, tour: 14, enlAir: true, depart: fenteBas, phases: alterner({
      'sauter-d': lie([0.28, fente(0.6, 4, 60, 0.8)], [0.52, fente(0.78, 34, 72, 0.4)], [1, fenteVol]),
      'amortir-d': lie([0.34, miroir(fente(0.755, 14, 60, 0.4))], [0.62, miroir(fente(0.58, 0, 60, 0.8))], [1, miroir(fenteBas)]),
    }),
  },
  'grimpeur-rapide': {
    position: 'quatre-pattes', tour: 12, enlAir: true, depart: court(0.398, surOrteils(), surOrteils()), phases: alterner({
      // one leg passes after the other: the knees never come down together
      'courir-d': lie([0.22, court(0.432, pousse(0.66, 0.432), surOrteils(86), { buste: 77, tete: 77, pel: 75 })], [0.42, court(0.445, pousse(0.2, 0.445), surOrteils(94), { buste: 76, tete: 76, pel: 76 })], [0.58, court(0.44, surOrteils(86), pousse(0.36, 0.44), { buste: 76, tete: 76, pel: 76 })], [0.78, court(0.425, surOrteils(82), pousse(0.8, 0.425), { buste: 77, tete: 77, pel: 75 })], [1, grimpeD]),
    }),
  },
  'squat-patineur': {
    ...debout, tour: 14, depart: surD, phases: {
      descendre: [[0.5, uneJambe(-0.2, 0.63, 36, 37, 84, leve(-4, 80, 86, 0.63, -0.2, 0.08))], [1, uneJambe(-0.27, 0.415, 50, 50, 130, leve(-22, 84, 118, 0.415, -0.27, 0.07))]],
      monter: [[0.5, uneJambe(-0.18, 0.64, 34, 34, 78, leve(-2, 80, 86, 0.64, -0.18, 0.08))], [1, surD]],
    },
  },
  'squat-pistolet': (() => {
    const p = (lev: number, a: number, h: number, pel: number, buste: number, pied: number, bras: number) => uneJambe(a, h, pel, buste, bras, leve(lev, 2, pied, h, a, 0.08));
    const haut = p(24, -0.01, 0.832, 0, 2, -14, 86), mi = p(46, -0.17, 0.62, 28, 32, -34, 118), creux = p(70, -0.25, 0.4, 40, 42, -52, 130), fond = p(86, -0.19, 0.225, 34, 36, -62, 124);
    return { ...debout, tour: 14, depart: haut, phases: { descendre: [[0.36, mi], [0.7, creux], [1, fond]], monter: [[0.3, creux], [0.62, mi], [1, haut]] } };
  })(),
  'pompe-archer': { position: 'quatre-pattes', tour: 62, oeil: 13, depart: archerHaut, phases: alterner({ 'descendre-d': archerD, 'pousser-d': archerHaut }) },
  'planche-montante': {
    position: 'quatre-pattes', tour: 36, depart: surCoudes, phases: alterner({
      'monter-d': [[0.24, v(surCoudes, { pel: 81, rot: 9, trot: -5, brasD: leveMain(0.58) })], [0.42, mixte], [0.7, v(surMains, { pel: 73.5, rot: 4, brasD: MAIN, brasG: leveMain(0.58) })], [1, surMains]],
      'descendre-d': [[0.28, v(surMains, { pel: 75, buste: 74, rot: -6, brasG: PLI, brasD: { ...COUDE, main: [0.62, 0.085, 0.13] } })], [0.48, miroir(mixte)], [0.76, v(surCoudes, { pel: 81, rot: -8, trot: 5, brasG: { ...COUDE, main: [0.62, 0.085, 0.13] } })], [1, surCoudes]],
    }),
  },
  'planche-oiseau': { position: 'quatre-pattes', tour: 34, depart: plLarge, phases: alterner({ 'lever-d': oiseau, 'poser-d': plLarge }) },
};
