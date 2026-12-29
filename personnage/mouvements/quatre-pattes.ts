import { alterner, type Cle, type Mouvement } from '../mouvement';
import { type Bras, type Jambe, type PoseDef, varier as v } from '../pose';
import { AU_CIEL, AVANT_BRAS, CORPS_TENDU, DESSUS_DU_PIED, MAIN_PLATE, PIED_PLAT, PLANCHE_COUDES, PLANCHE_HAUTE, QUATRE_PATTES as QP, SUR_ORTEILS } from './bases';

const base: Pick<Mouvement, 'position' | 'tour'> = { position: 'quatre-pattes', tour: 16 };
/** Hand flat on the floor: forward, outward; the elbow points back unless told otherwise. */
const sol = (a: number, d: number, versCoude: Bras['versCoude'] = [-1, 0, 0.6]): Bras => ({ main: [a, null, d], versCoude, ...MAIN_PLATE });

const vache = v(QP, { pel: 102, buste: 68, tete: 40, jambes: { lev: 103, genou: 91, ...DESSUS_DU_PIED } }), chat = v(QP, { pel: 60, buste: 96, tete: 134, jambes: { lev: 63, genou: 93, ...DESSUS_DU_PIED }, bras: { ...sol(0.23, 0.16), epaule: [0, 10] } });

// fire hydrant and circle
const genouLeve = v(QP, { ancre: 'genou', cote: 'G', en: [-0.2, null, 0.09], jambeD: { lev: 88, plan: 72, genou: 90, rot: 72, pointe: 20 } });
const genouMonte = v(genouLeve, { jambeD: { lev: 98, plan: 24, genou: 112, rot: 24, pointe: 40 } }); // on the way up, the foot stays off the floor
const genouArriere = v(genouLeve, { jambeD: { lev: 14, plan: 78, genou: 90, rot: 38, pointe: 20 } });
const genouSous = v(genouLeve, { jambeD: { lev: 104, plan: 0, genou: 112, rot: 0, pointe: 60 } });

// thread the needle
const filOuvert = v(QP, { rot: 48, trot: 34, tete: 84, brasD: { lev: 92, plan: 96, coude: 4, paume: 0, poing: 0.06 } });
const filFerme = v(QP, { pel: 88, buste: 104, rot: -40, tete: 110, trot: -30, tincl: 8, jambes: { lev: 86, genou: 88, ...DESSUS_DU_PIED }, brasG: sol(0.3, 0.17, [-0.7, 0.2, 1]), brasD: { main: [0.24, 0.05, -0.36], versCoude: [0.2, 0, 1], doigts: [0.15, 0, -1], versPaume: [0, 1, 0], poing: 0.05 } });

// long lunge with rotation
const longue: PoseDef = { en: [-0.1, 0.36, 0], pel: 60, buste: 70, tete: 58, brasG: sol(0.4, 0.13, [-1, 0.2, 0.4]), brasD: sol(0.39, 0.08, [-1, 0.2, 0.2]), jambeD: { cheville: [0.36, null, 0.25], ...PIED_PLAT, versGenou: [1, 1, 0.4] }, jambeG: { balle: [-0.84, null, 0.09], ...SUR_ORTEILS, pied: 70, versGenou: [0.3, -1, 0] } };

/** The hand goes round the front of the knee, between the floor and the sky. */
const devantGenou = v(longue, { rot: 18, trot: 10, brasD: { main: [0.55, 0.36, 0.05], versCoude: [-0.4, -0.4, -0.1], paume: -45 } });
/** Then forward, wide: the arm goes to the sky and comes back without touching the leg. */
const parAvant = v(longue, { rot: 36, trot: 20, brasD: { main: [0.54, 0.68, 0.36], versCoude: [-0.6, -0.2, 0.5], paume: -15, poing: 0.08 } });
const longueOuverte = v(longue, { rot: 58, trot: 34, buste: 72, brasD: { lev: 92, plan: 92, coude: 3, paume: 0, poing: 0.06 } });

// planks
/** On the knees: shins and top of the feet lie on the floor, whatever the lean. */
const surGenoux = (pel: number, a = -0.42): PoseDef => ({ ancre: 'genoux', en: [a, null, 0], pel, buste: pel, tete: pel, jambes: { lev: 0, genou: 84.5 - pel, ...DESSUS_DU_PIED } });
const plancheLarge = v(PLANCHE_HAUTE, { jambes: { lev: 6, plan: 90, genou: 0, ...SUR_ORTEILS } });
const EPAULE: Bras = { main: [0.12, 0.05, -0.09], sur: 'buste', versCoude: [0.6, -0.8, 0.8], doigts: [-0.35, 0.35, -1], versPaume: [-1, -0.1, 0.2], poing: 0.15 };
const ours = v(QP, { ancre: 'balles', en: [-0.52, null, 0], pel: 88, buste: 86, tete: 86, jambes: { lev: 88, genou: 98, ...SUR_ORTEILS, pied: 88 }, bras: sol(0.31, 0.16) });
const genouPoitrine = v(PLANCHE_HAUTE, { ancre: 'balle', cote: 'G', en: [-0.8, null, 0.09], pel: 71, buste: 82, tete: 82, jambeD: { lev: 116, genou: 132, pointe: 40 } });
const enRoute = v(genouPoitrine, { buste: 76, tete: 78, jambeD: { lev: 48, genou: 92, pointe: 40 } });

// push-ups
const L: Bras['versCoude'] = [-0.8, 0.25, 0.75], S: Bras['versCoude'] = [-1, 0.2, 0.1];
const pompeH = v(PLANCHE_HAUTE, { pel: 72.5, buste: 72.5, bras: sol(0.48, 0.23, L) }), pompeB = v(pompeH, { pel: 86, buste: 86, tete: 82 });
const serreeH = v(PLANCHE_HAUTE, { bras: sol(0.47, 0.15, S) }), serreeB = v(serreeH, { pel: 85.5, buste: 85.5, tete: 82 });
const genouxH = v(surGenoux(64), { bras: sol(0.33, 0.22, L) }), genouxB = v(surGenoux(83), { bras: sol(0.33, 0.22, L) });
const poseGenoux = v(pompeB, { ancre: 'balles', pel: 82, buste: 88, tete: 82, jambes: { lev: 12, genou: 30, ...SUR_ORTEILS, pied: 74 } });

// inverted V: hands and feet stay where they are in the plank
const chien = (tete = 132): PoseDef => ({ en: [-0.25, 0.6, 0], pel: 114, buste: 125, tete, bras: sol(0.42, 0.17, [-0.2, 0.2, 1]), jambes: { balle: [-0.79, null, 0.09], pied: 44, solOrteils: 0, versGenou: [1, 0, 0.1] } });
const planchePieds = v(PLANCHE_HAUTE, { pel: 72, buste: 72, bras: sol(0.42, 0.17) });

// the dolphin: the same on the forearms, then the face goes over the hands
const dauphin: PoseDef = { en: [-0.028, 0.649, 0], pel: 129, buste: 138, tete: 104, bras: { main: [0.66, null, 0.15], versCoude: [-0.3, -1, 0.1], doigts: [1, 0, 0], versPaume: [0, -1, 0], plat: 1, poing: 0 }, jambes: { balle: [-0.56, null, 0.09], pied: 46, solOrteils: 0, versGenou: [1, 0, 0.1] } };
const dauphinBas = v(dauphin, { en: [0.183, 0.339, 0], pel: 101, buste: 104, tete: 84, jambes: { balle: [-0.56, null, 0.09], pied: 74, solOrteils: 0, versGenou: [0.3, -1, 0] } });
const dauphinMi = v(dauphin, { en: [0.106, 0.505, 0], pel: 114, buste: 123, tete: 92, jambes: { balle: [-0.56, null, 0.09], pied: 60, solOrteils: 0, versGenou: [0.65, -0.5, 0] } }); // the hips go round the feet: the legs stay straight

// the diving push-up: from the inverted V, the chest passes near the floor, then opens
const plongeV = v(chien(), { bras: sol(0.38, 0.19, [-0.3, 0.2, 1]) });
const plonge = v(plongeV, { en: [-0.028, 0.272, 0], pel: 97, buste: 99, tete: 84, bras: sol(0.38, 0.19, [-1, 0.5, 0.25]), jambes: { balle: [-0.79, null, 0.09], pied: 74, solOrteils: 0, versGenou: [0.3, -1, 0] } });
const ouvre = v(plonge, { en: [-0.01, 0.18, 0], pel: 74, buste: 24, tete: 6, bras: sol(0.38, 0.19, [-1, 0.2, 0.3]) });
const plongeMi = v(plonge, { en: [-0.1, 0.455, 0], pel: 108, buste: 115, tete: 108, jambes: { balle: [-0.79, null, 0.09], pied: 60, solOrteils: 0, versGenou: [0.65, -0.5, 0] } });
const reculeMi = v(plongeMi, { en: [-0.1, 0.465, 0], pel: 88, buste: 90, tete: 90, bras: sol(0.38, 0.19, [-0.6, 0.2, 0.7]) });

// hip openers
const fenteBasse: PoseDef = { en: [0.0, 0.34, 0], pel: 4, buste: -8, tete: -14, bras: { ...AU_CIEL, plan: 20 }, jambeD: { cheville: [0.36, null, 0.09], ...PIED_PLAT, versGenou: [1, 0.4, 0.05] }, jambeG: { cheville: [-0.62, null, 0.09], ...DESSUS_DU_PIED, versGenou: [0.6, -1, 0] } };
/** Hips over the knees, shoulders over the elbows. */
const coudesSol = v(QP, { ancre: 'genoux', en: [-0.2, null, 0], pel: 103, buste: 103, tete: 96, jambes: { lev: 104, genou: 91, ...DESSUS_DU_PIED }, bras: { main: [0.42, null, 0.14], versCoude: [-0.3, -1, 0.1], doigts: [1, 0, 0], versPaume: [0, -1, 0], poing: 0.05, plat: 1 } });

// walking the hands from the feet to the plank and back
const pieds: Jambe = { cheville: [-0.62, null, 0.1], ...PIED_PLAT };
const plie = v({ jambes: pieds }, { en: [-0.76, 0.74, 0], pel: 84, buste: 128, tete: 150, bras: sol(-0.22, 0.17) });
const debout: PoseDef = { en: [-0.62, 0.832, 0], jambes: pieds, bras: { lev: 7, plan: 70, coude: 10, paume: -10 } };
const demi: PoseDef = { en: [-0.72, 0.8, 0], pel: 34, buste: 88, tete: 116, jambes: pieds, bras: { lev: 90, plan: 0, coude: 3, paume: -10 } };
const orteils: Jambe = { balle: [-0.5, null, 0.1], ...SUR_ORTEILS, versGenou: [1, 0, 0] };
const marche = (g: number, d: number, k: number, up?: 'G' | 'D'): PoseDef => ({
  en: [-0.72 + 0.93 * k, 0.72 - 0.33 * k - 0.05 * Math.sin(Math.PI * k), 0], pel: 88 - 15 * k, buste: 124 - 50 * k, tete: 136 - 60 * k, jambes: { ...orteils, pied: 20 + 60 * k },
  brasG: { ...sol(g, 0.17), ...(up === 'G' ? { main: [g, 0.1, 0.18] } : {}) }, brasD: { ...sol(d, 0.17), ...(up === 'D' ? { main: [d, 0.1, 0.18] } : {}) },
});
const aller: Cle[] = [[0.12, marche(-0.02, -0.22, 0.12, 'G')], [0.24, marche(0.14, -0.22, 0.26)], [0.36, marche(0.14, 0.1, 0.4, 'D')], [0.48, marche(0.14, 0.42, 0.55)], [0.6, marche(0.45, 0.42, 0.7, 'G')], [0.72, marche(0.7, 0.42, 0.84)], [0.86, marche(0.7, 0.58, 0.95, 'D')], [1, marche(0.7, 0.7, 1)]];
const retour: Cle[] = [...aller.slice(0, -1).reverse().map(([u, p]): Cle => [1 - u, p]), [1, marche(-0.22, -0.22, 0)]];

/** The same walk, for the exercises that hold the plank at the end of it. */
export const MARCHE = { debout, descendre: [[0.45, demi], [0.85, plie], [1, marche(-0.22, -0.22, 0)]] as Cle[], derouler: [[0.45, demi], [1, debout]] as Cle[], pas: marche };

const tenue = (p: PoseDef, tour = 16, plus: Partial<Mouvement> = {}): Mouvement => ({ ...base, tour, depart: p, phases: { tenir: p }, ...plus });

export const QUATRE: Record<string, Mouvement> = {
  'marche-mains': { ...base, position: 'debout', depart: debout, phases: { descendre: MARCHE.descendre, avancer: aller, reculer: retour, derouler: MARCHE.derouler } },
  'chat-vache': { ...base, depart: QP, phases: { creuser: vache, arrondir: chat } },
  'cercles-hanche': { ...base, tour: 40, depart: v(QP, { ancre: 'genou', cote: 'G', en: [-0.2, null, 0.09] }), phases: { monter: { cles: [[0.3, genouMonte], [1, genouLeve]], lie: true }, tourner: { cles: [[1, genouArriere]], lie: true }, revenir: genouSous } },
  'fil-aiguille': { ...base, tour: 62, depart: v(QP, { brasD: { ...sol(0.23, 0.16), main: [0.23, 0.08, 0.16] } }), phases: { ouvrir: [[0.35, v(QP, { rot: 10, brasD: { main: [0.24, 0.2, 0.2], versCoude: [-1, 0, 0.6], doigts: [0.8, -0.6, 0.3], versPaume: [-0.4, -1, -0.4] } })], [1, filOuvert]], refermer: [[0.62, v(QP, { rot: -4, brasD: { main: [0.24, 0.17, 0.08], versCoude: [-0.6, 0.2, 1], doigts: [0.3, -0.4, -1], versPaume: [0, 0.8, -0.4] } })], [1, filFerme]] } },
  'fente-rotation': { ...base, tour: 38, depart: longue, phases: { descendre: v(longue, { en: [-0.1, 0.32, 0], buste: 84, tete: 74, brasD: { main: [0.32, null, 0.04], versCoude: [-0.3, -1, -0.15], doigts: [0.5, 0, -1], versPaume: [0, -1, 0], plat: 1, poing: 0 } }), ouvrir: [[0.32, devantGenou], [0.6, parAvant], [1, longueOuverte]], revenir: [[0.38, parAvant], [0.76, devantGenou], [1, longue]] } },
  'planche-genoux': tenue(v(surGenoux(73), { bras: { ...AVANT_BRAS, main: [0.56, null, 0.1] } })),
  planche: tenue(PLANCHE_COUDES),
  'planche-epaules': { ...base, tour: 36, depart: plancheLarge, phases: alterner({ 'toucher-d': v(plancheLarge, { brasD: EPAULE }), 'poser-d': plancheLarge }) },
  'planche-longue': tenue(v(PLANCHE_COUDES, { pel: 82, buste: 86, tete: 88, bras: { ...AVANT_BRAS, main: [0.8, null, 0.1], versCoude: [-0.6, -1, 0.1] } })),
  'oiseau-chien': { ...base, depart: QP, phases: alterner((() => {
    const loin = v(QP, { ancre: 'genou', cote: 'G', en: [-0.2, null, 0.09], tete: 84, jambeD: { lev: -4, genou: 2, pointe: 20 }, brasG: { lev: 172, plan: 6, coude: 3, paume: 0, poing: 0.06 } });
    return { 'tendre-d': loin, 'tenir-d': loin, 'revenir-d': QP };
  })()) },
  ours: tenue(ours),
  'ours-epaules': { ...base, tour: 36, depart: ours, phases: alterner({ 'toucher-d': v(ours, { brasD: EPAULE }), 'poser-d': ours }) },
  grimpeur: { ...base, depart: PLANCHE_HAUTE, phases: alterner({ 'monter-d': [[0.42, enRoute], [1, genouPoitrine]], 'revenir-d': [[0.58, enRoute], [1, PLANCHE_HAUTE]] }) },
  'talon-ciel': { ...base, depart: coudesSol, phases: { pousser: v(coudesSol, { ancre: 'genou', cote: 'G', en: [-0.2, null, 0.09], jambeD: { lev: 1, genou: 90, pointe: -8 } }), descendre: v(coudesSol, { ancre: 'genou', cote: 'G', en: [-0.2, null, 0.09], jambeD: { lev: 129, genou: 120, pointe: 50 } }) } }, // back under the hip, without touching the floor
  'pompe-scapulaire': { ...base, depart: PLANCHE_HAUTE, phases: { serrer: v(PLANCHE_HAUTE, { pel: 73.5, buste: 73, bras: { ...sol(0.5, 0.17), epaule: [0, -16] } }), pousser: v(PLANCHE_HAUTE, { pel: 70, buste: 73, bras: { ...sol(0.5, 0.17), epaule: [0, 16] } }) } },
  'pompe-genoux': { ...base, depart: genouxH, phases: { descendre: genouxB, pousser: genouxH } },
  'pompe-descente': { ...base, depart: pompeH, phases: { descendre: pompeB, poser: poseGenoux, pousser: [[0.6, v(pompeH, { pel: 70, buste: 73, tete: 74, jambes: { lev: 12, genou: 30, ...SUR_ORTEILS, pied: 80 } })], [1, pompeH]] } },
  pompe: { ...base, depart: pompeH, phases: { descendre: pompeB, pousser: pompeH } },
  'pompe-serree': { ...base, depart: serreeH, phases: { descendre: serreeB, pousser: serreeH } },
  'pompe-v': { ...base, depart: chien(), phases: { descendre: v(chien(), { en: [-0.215, 0.6, 0], pel: 120, buste: 132, tete: 122, bras: sol(0.42, 0.2, [-0.5, 0.3, 0.8]) }), pousser: chien() } },
  'pompe-plongee': { ...base, depart: plongeV, phases: { plonger: { cles: [[0.5, plongeMi], [1, plonge]], lie: true }, redresser: { cles: [[1, ouvre]], lie: true }, reculer: [[0.5, reculeMi], [1, plongeV]] } },
  'chien-planche': { ...base, depart: chien(), phases: { avancer: planchePieds, reculer: chien() } },
  dauphin: { ...base, depart: dauphin, phases: { avancer: [[0.5, dauphinMi], [1, dauphinBas]], repousser: [[0.5, dauphinMi], [1, dauphin]] } },
  'chien-tete-bas': tenue(v(chien(136), { en: [-0.2, 0.7, 0], pel: 124, buste: 134, jambes: { balle: [-0.5, null, 0.09], pied: 12, solOrteils: 0, versGenou: [1, 0, 0.1] } })),
  enfant: tenue({ en: [-0.42, 0.2, 0], pel: 84, buste: 94, tete: 97, bras: { ...sol(0.46, 0.17, [-0.2, 0.2, 1]), epaule: [10, 0] }, jambes: { cheville: [-0.46, null, 0.07], ...DESSUS_DU_PIED, ouv: 30, versGenou: [1, -0.1, 0.55] } }),
  chiot: tenue({ ancre: 'genoux', en: [-0.32, null, 0], pel: 108, buste: 118, tete: 104, bras: sol(0.53, 0.17, [-0.2, 0.2, 1]), jambes: { lev: 108, genou: 90, ...DESSUS_DU_PIED } }),
  'fente-basse': tenue(fenteBasse),
  'fente-quadriceps': tenue(v(fenteBasse, { en: [-0.02, 0.383, 0], pel: 6, buste: -4, tete: 0, rot: -14, brasD: { main: [0.02, 0.09, 0.02], sur: 'tibia', versCoude: [-0.6, 0, 1], doigts: [1, -0.4, 0], versPaume: [-0.4, -1, 0], poing: 0.25 }, jambeG: { lev: 17.4, plan: 176.7, genou: 151.7, rot: -2.5, pied: 228 }, brasG: { main: [0.024, -0.031, 0.052], sur: 'pied', versCoude: [-0.41, 0.27, 0.87], doigts: [-0.32, -0.29, -0.9], versPaume: [0.54, -0.84, 0.07], oriente: 'pied', poing: 0.5 } })),
  'demi-ecart': tenue({ en: [-0.2, 0.413, 0], pel: 56, buste: 82, tete: 72, bras: { main: [0.28, 0.15, 0.17], versCoude: [-1, 0.1, 0.5], doigts: [0.5, -1, 0], versPaume: [-1, -0.5, 0], poing: 0.08 }, jambeG: { cheville: [-0.6, null, 0.09], ...DESSUS_DU_PIED, versGenou: [0.6, -1, 0] }, jambeD: { cheville: [0.46, null, 0.09], pied: -58, versGenou: [0.2, 1, 0] } }),
  pigeon: { ...tenue({ en: [-0.12, 0.165, 0], pel: 46, buste: 66, tete: 70, bras: { main: [0.55, null, 0.2], versCoude: [-0.3, -1, 0.7], doigts: [1, 0, -0.1], versPaume: [0, -1, 0], plat: 1, poing: 0 }, jambeD: { cheville: [0.14, null, -0.16], pied: 14, ouv: -57, tranche: 104, versGenou: [0.45, 0, 0.89] }, jambeG: { cheville: [-0.88, null, 0.09], ...DESSUS_DU_PIED, versGenou: [0, -1, 0] } }, 44), oeil: 14 }, // the shin on the floor shows between the arms
  grenouille: { ...tenue({ ancre: 'genoux', en: [-0.1, null, 0], pel: 82, buste: 76, tete: 78, bras: { main: [0.5, null, 0.12], versCoude: [-0.4, -1, 0.2], doigts: [1, 0, 0], versPaume: [0, -1, 0], plat: 1, poing: 0 }, jambes: { lev: 84, plan: 66, genou: 88, rot: 64, pied: 10, ouv: 90, tranche: -90, solOrteils: 6 } }, 66), oeil: 21 }, // from above and almost in front: the knees are seen wide apart
};
void CORPS_TENDU;
