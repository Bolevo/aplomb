import { alterner, type Cle, type Mouvement } from '../mouvement';
import { type Bras, type Jambe, miroir, type PoseDef, varier as v } from '../pose';
import { AU_CIEL, DEBOUT, HANCHES, LE_LONG, MAINS_JOINTES, PIED_PLAT } from './bases';

const debout: Pick<Mouvement, 'position'> = { position: 'debout' };
/** Feet planted: ankle (forward, outward), toes turned out. */
const pieds = (a: number, d: number, ouv = 0): Jambe => ({ cheville: [a, null, d], ...PIED_PLAT, ouv });
const PENDU: Bras = { lev: 0, plan: 0, coude: 3, paume: -10 };
const DEVANT: Bras = { lev: 90, plan: 6, coude: 3, paume: -30, poing: 0.08 };
const CROIX: Bras = { lev: 88, plan: 88, coude: 4, paume: 0, poing: 0.06 };

const roule = (k: number): PoseDef => v(DEBOUT, { en: [-0.1 * k, 0.832 - 0.045 * k, 0], jambes: pieds(0, 0.1) });
const plie1 = v(roule(0.15), { pel: 4, buste: 34, tete: 62, bras: { ...PENDU, lev: 34 } });
const plie2 = v(roule(0.6), { pel: 34, buste: 92, tete: 122, bras: { ...PENDU, lev: 92 } });
const plie3 = v(roule(1), { pel: 70, buste: 128, tete: 158, bras: { ...PENDU, lev: 134, coude: 22 } });

const face = v(DEBOUT, { en: [0, 0.828, 0], jambes: pieds(0, 0.13), bras: { ...CROIX, coude: 16 } });
const tourne = v(face, { lacet: 14, rot: 40, trot: 6, jambeG: { balle: [0.13, null, 0.13], pied: 24, solOrteils: 0, ouv: -14, versGenou: [1, 0, -0.25] } });

const haltHaut: Bras = { main: [0.03, 0.56, 0.17], sur: 'buste', versCoude: [0.25, -0.3, 1], doigts: [0, 1, 0], versPaume: [1, 0, 0], oriente: 'buste', poing: 1 };
const haltBas: Bras = { main: [0.13, 0.09, 0.24], sur: 'buste', versCoude: [0, -1, 0.6], doigts: [0, 1, 0], versPaume: [1, 0, 0], oriente: 'buste', poing: 1 };

const penche = (pel: number, a: number, h: number): PoseDef => v(DEBOUT, { en: [a, h, 0], pel, buste: pel, tete: pel - 12, jambes: pieds(0, 0.1) });
const poids: Mouvement['accessoires'] = [{ quoi: 'poids', mains: 'deux' }];

// squats
const largeur = pieds(0, 0.17, 15);
/** Folded over, right leg straight and left knee bent: the right hip goes up. */
const jambeTendue: PoseDef = {
  en: [-0.12, 0.79, 0], pel: 98, roul: 14, buste: 150, tete: 168, jambes: pieds(0, 0.1),
  bras: { main: [0.2, 0.15, 0.14], versCoude: [-0.62, 0.09, 0.78], doigts: [0.25, -0.93, -0.25], versPaume: [-0.96, -0.21, -0.18], poing: 0.12 },
};
const squatHaut = v(DEBOUT, { en: [0, 0.822, 0], jambes: largeur });
const squatBas = v(squatHaut, { en: [-0.25, 0.44, 0], pel: 40, buste: 33, tete: 14, bras: { ...DEVANT, lev: 120 } });
const sumoHaut = v(DEBOUT, { cap: 90, en: [0, 0.752, 0], jambes: pieds(0, 0.4, 42), bras: MAINS_JOINTES });
const sumoBas = v(sumoHaut, { en: [-0.07, 0.5, 0], pel: 12, buste: 6, tete: 2 });
const cosaque = v(DEBOUT, { cap: 90, en: [0, 0.66, 0], pel: 4, jambes: pieds(0, 0.52, 18), bras: DEVANT });
const cosaqueBas = v(cosaque, { en: [-0.14, 0.36, 0.27], pel: 34, buste: 24, tete: 6, bras: { ...DEVANT, lev: 112 }, jambeD: { ...pieds(0, 0.5, 30), versGenou: [1, 0.4, 0.6] }, jambeG: { cheville: [0, null, 0.52], pied: -52, ouv: 48, versGenou: [0.3, 1, 0.2] } });
const elan = v(squatBas, { en: [-0.2, 0.5, 0], pel: 44, buste: 42, bras: { lev: -42, plan: 0, coude: 6, paume: 0, ecart: 24 } });
const enAir = v(squatHaut, { en: [0, 0.985, 0], tete: -6, bras: { ...AU_CIEL, plan: 10 }, jambes: { cheville: [-0.02, 0.205, 0.12], pied: 48, solOrteils: 40 } });
const pose = v(squatHaut, { en: [-0.04, 0.8, 0], pel: 10, buste: 10, tete: 0, bras: { lev: 138, plan: 14, coude: 12, paume: 0 }, jambes: { cheville: [-0.02, 0.13, 0.17], pied: 32, solOrteils: 0, ouv: 12 } });
const recu = v(squatBas, { en: [-0.17, 0.58, 0], pel: 34, buste: 30, bras: { ...DEVANT, lev: 70, coude: 20 } });

// lunges: the front foot is the left one when the right leg steps back
const mains: PoseDef = v(DEBOUT, { en: [0, 0.832, 0], bras: HANCHES, jambes: pieds(0, 0.09) });
const arriere = (a: number): Jambe => ({ balle: [a, null, 0.09], pied: 62, solOrteils: 0, versGenou: [0.35, -1, 0] });
const fente = v(mains, { en: [-0.32, 0.462, 0], pel: 6, buste: 6, tete: 2, jambeD: arriere(-0.68) });
const passe = v(mains, { en: [-0.12, 0.7, -0.03], pel: 8, buste: 7, jambeD: { balle: [-0.34, 0.12, 0.09], pied: 45, solOrteils: 25, versGenou: [1, 0, 0] } });
const appui = v(mains, { en: [-0.2, 0.655, -0.01], pel: 9, buste: 9, tete: 4, jambeD: { ...arriere(-0.68), pied: 50, versGenou: [1, -0.4, 0] } }); // the foot is down before the knee goes down
const grande = v(DEBOUT, { en: [0.02, 0.655, 0], pel: 4, buste: 3, bras: HANCHES, jambeD: pieds(0.36, 0.09), jambeG: { ...arriere(-0.36), versGenou: [1, -0.6, 0] } });
const surUne = v(DEBOUT, { en: [0, 0.832, 0.045], jambeD: pieds(0, 0.09) });
const course = (devant: 'G' | 'D'): PoseDef => { const a: Bras = { lev: 48, plan: 4, coude: 88, paume: 0, poing: 0.6, ecart: 14 }, r: Bras = { lev: -34, plan: 0, coude: 82, paume: 0, poing: 0.6, ecart: 14 }; return devant === 'G' ? { brasG: a, brasD: r } : { brasG: r, brasD: a }; };

const patin = v(DEBOUT, { cap: 90, en: [-0.12, 0.7, 0], pel: 30, buste: 32, tete: 12, bras: { lev: 38, plan: 20, coude: 40, ecart: 18 }, jambes: pieds(0, 0.12) });
const patinD = v(patin, { en: [-0.16, 0.58, 0.32], pel: 44, buste: 44, incl: -6, rot: 10, tete: 16, jambeD: pieds(0, 0.34, 6), jambeG: { cheville: [-0.42, 0.16, -0.46], pied: 62, versGenou: [0.7, -1, -0.2] }, brasG: { lev: 92, plan: -8, coude: 18, ecart: 6 }, brasD: { lev: -50, plan: -4, coude: 14, ecart: 16 } });

// on one leg
const arbre = v(surUne, { bras: MAINS_JOINTES, jambeG: { cheville: [-0.02, -0.17, 0.1], sur: 'tibia2', versGenou: [0.35, 0, 1], pied: 70, tranche: 84 } });
const avion = v(surUne, { en: [-0.06, 0.8, 0.05], pel: 86, buste: 84, tete: 70, bras: { ...CROIX, paume: 80 }, jambeG: { lev: 0, genou: 3, pointe: 6 } });
// a wide step to the side, the hips back
const joints = v(DEBOUT, { cap: 90, en: [0, 0.832, 0], bras: MAINS_JOINTES, jambes: pieds(0, 0.055) });
const pasCote = v(joints, { en: [-0.06, 0.8, 0.06], pel: 8, buste: 8, jambeD: { cheville: [0, 0.13, 0.42], pied: 8, ouv: 6, versGenou: [1, 0, 0.2] } });
const pose2 = v(joints, { en: [-0.1, 0.7, 0.38], pel: 22, buste: 20, tete: 8, jambeD: { ...pieds(0, 0.74, 14), versGenou: [1, 0.3, 0.35] } });
const fenteCote = v(joints, { en: [-0.2, 0.5, 0.57], pel: 42, buste: 38, tete: 16, jambeG: { ...pieds(0, 0.055, 14), tranche: -12 }, jambeD: { ...pieds(0, 0.74, 14), versGenou: [1, 0.3, 0.35] } });

// arms straight behind, small beats up
const derriere = (lev: number): PoseDef => v(penche(30, -0.09, 0.815), { bras: { lev, plan: 0, coude: 2, paume: -86, poing: 0.05, ecart: 10 } });
// the band comes down in front of the face, to the top of the chest
const TIENT: Bras = { main: [0.03, 0.6, 0.26], sur: 'buste', versCoude: [0.1, -0.4, 1], doigts: [0, 1, 0], versPaume: [1, 0, 0], oriente: 'buste', poing: 0.95 };
const bande = (main: Bras['main'], versCoude: Bras['versCoude'], buste = 0): PoseDef => v(DEBOUT, { buste, bras: { ...TIENT, main, versCoude } });
const bandeHaut = bande([0.03, 0.6, 0.26], [0.1, -0.4, 1]), bandeMi = bande([0.24, 0.38, 0.38], [-0.1, -0.8, 0.8], -1), bandeBas = v(bande([0.18, 0.07, 0.42], [-0.35, -1, 0.35], -3), { bras: { epaule: [-4, -10] } });

const cercle: Cle[] = Array.from({ length: 8 }, (_, i) => { const a = ((i + 1) / 8) * 2 * Math.PI; return [(i + 1) / 8, v(DEBOUT, { bras: { ...CROIX, lev: 88 + 13 * (1 - Math.cos(a)) / 2 * 1.6, plan: 88 - 12 * Math.sin(a) } })]; });

export const DEBOUTS: Record<string, Mouvement> = {
  'respiration-debout': {
    ...debout, tour: 78, souffle: 'ample', depart: DEBOUT, phases: {
      monter: [[0.5, v(DEBOUT, { bras: { ...CROIX, paume: 20 } })], [1, v(DEBOUT, { buste: -3, tete: -5, bras: { ...AU_CIEL, plan: 88, rot: 90, paume: 85 } })]],
      descendre: [[0.5, v(DEBOUT, { bras: { ...CROIX, paume: 20 } })], [1, DEBOUT]],
    },
  },
  'enroulement-debout': { ...debout, tour: 14, depart: roule(0), phases: { enrouler: [[0.28, plie1], [0.62, plie2], [1, plie3]], relacher: v(plie3, { buste: 132, tete: 166, bras: { ...PENDU, lev: 137, coude: 28 } }), derouler: [[0.4, plie2], [0.74, plie1], [1, roule(0)]] } },
  'cercles-epaules': {
    ...debout, tour: 42, depart: v(DEBOUT, { bras: PENDU }), phases: {
      monter: [[0.5, v(DEBOUT, { bras: { ...DEVANT, paume: 0 } })], [1, v(DEBOUT, { bras: { ...AU_CIEL, plan: 0, coude: 2 } })]],
      descendre: [[0.14, v(DEBOUT, { buste: -3, bras: { ...AU_CIEL, lev: 160, plan: 88, coude: 2, paume: 60 } })], [0.52, v(DEBOUT, { buste: -5, bras: { ...CROIX, lev: 88, plan: 116, paume: 40 } })], [1, v(DEBOUT, { bras: PENDU })]],
    },
  },
  'rotation-buste': { ...debout, tour: 74, depart: face, phases: alterner({ 'tourner-d': tourne, 'revenir-d': face }) },
  'genoux-hauts': { ...debout, tour: 16, depart: v(DEBOUT, { en: [0, 0.832, 0], jambes: pieds(0, 0.09) }), phases: alterner({ 'monter-d': v(DEBOUT, { en: [0, 0.832, -0.045], pel: -3, buste: 0, jambeG: pieds(0, 0.09), jambeD: { lev: 88, genou: 92, pointe: -4 }, brasG: { lev: 78, plan: 2, coude: 62, paume: 0, ecart: 8 }, brasD: { lev: -22, plan: 0, coude: 30, ecart: 14 } }), 'poser-d': v(DEBOUT, { en: [0, 0.832, 0], jambes: pieds(0, 0.09) }) }) },
  squat: { ...debout, tour: 42, depart: squatHaut, phases: { descendre: squatBas, remonter: squatHaut } },
  'squat-pause': { ...debout, tour: 42, depart: squatHaut, phases: { descendre: squatBas, tenir: squatBas, remonter: squatHaut } },
  'squat-sumo': { ...debout, tour: -8, depart: sumoHaut, phases: { descendre: sumoBas, remonter: sumoHaut } },
  'squat-cosaque': { ...debout, tour: -6, depart: cosaque, phases: alterner({ 'descendre-d': cosaqueBas, 'remonter-d': cosaque }) },
  'squat-saute': { ...debout, tour: 42, enlAir: true, depart: squatHaut, phases: { descendre: elan, sauter: [[0.2, v(elan, { en: [-0.13, 0.62, 0], pel: 30, buste: 28, bras: { lev: 10, plan: 5, coude: 20, ecart: 24 } })], [0.62, v(enAir, { en: [0, 0.88, 0], bras: { lev: 130, plan: 8, coude: 10, paume: 0 }, jambes: { cheville: [-0.03, 0.14, 0.15], pied: 42, solOrteils: 0 } })], [1, enAir]], freiner: [[0.35, pose], [1, recu]] } },
  'fente-arriere': { ...debout, tour: 14, depart: mains, phases: alterner({ 'descendre-d': [[0.27, passe], [0.52, appui], [1, fente]], 'remonter-d': [[0.42, appui], [0.7, passe], [1, mains]] }) },
  'fente-statique': { ...debout, tour: 14, depart: grande, phases: { descendre: v(grande, { en: [0.03, 0.468, 0], jambeG: { ...arriere(-0.36), pied: 66 } }), remonter: grande } },
  'fente-genou': {
    ...debout, tour: 16, depart: v(surUne, { ...course('G'), jambeG: { balle: [0.08, 0.04, 0.09], pied: 18, versGenou: [1, 0, 0] } }), phases: {
      descendre: [[0.4, v(surUne, { en: [-0.07, 0.78, 0.04], pel: 8, buste: 8, ...course('G'), jambeG: { balle: [-0.24, 0.1, 0.09], pied: 45, solOrteils: 20, versGenou: [1, 0, 0] } })], [0.72, v(surUne, { en: [-0.2, 0.655, 0.01], pel: 11, buste: 11, ...course('G'), jambeG: { ...arriere(-0.68), pied: 50, versGenou: [1, -0.4, 0] } })], [1, v(surUne, { en: [-0.32, 0.468, 0], pel: 10, buste: 9, ...course('G'), jambeG: arriere(-0.68) })]],
      monter: [[0.36, v(surUne, { en: [-0.17, 0.655, 0.02], pel: 12, buste: 11, brasG: LE_LONG, brasD: LE_LONG, jambeG: { ...arriere(-0.68), pied: 52, versGenou: [1, -0.4, 0] } })], [0.62, v(surUne, { en: [-0.05, 0.78, 0.04], pel: 6, buste: 5, brasG: LE_LONG, brasD: LE_LONG, jambeG: { balle: [-0.26, 0.19, 0.09], pied: 52, solOrteils: 40, versGenou: [1, 0, 0] } })], [1, v(surUne, { pel: -3, buste: 1, ...course('D'), jambeG: { lev: 90, genou: 95, pointe: -4 } })]],
    },
  },
  elephant: { ...debout, tour: 18, depart: miroir(jambeTendue), phases: alterner({ 'tendre-d': jambeTendue }) },
  patineuse: { ...debout, tour: -10, depart: patin, phases: alterner({ 'glisser-d': patinD, 'revenir-d': patin }) },
  chaise: { ...debout, tour: 16, depart: v(DEBOUT, { en: [-0.27, 0.5, 0], pel: 42, buste: 36, tete: 30, bras: { ...AU_CIEL, lev: 172, plan: 20 }, jambes: pieds(0, 0.075) }), phases: { tenir: v(DEBOUT, { en: [-0.27, 0.5, 0], pel: 42, buste: 36, tete: 30, bras: { ...AU_CIEL, lev: 172, plan: 20 }, jambes: pieds(0, 0.075) }) } },
  arbre: { ...debout, tour: 78, depart: arbre, phases: { tenir: arbre } },
  avion: { ...debout, tour: 40, depart: avion, phases: { tenir: avion } },
  'fente-laterale': { ...debout, tour: -6, depart: joints, phases: alterner({ 'descendre-d': [[0.24, pasCote], [0.48, pose2], [1, fenteCote]], 'revenir-d': [[0.42, pose2], [0.7, pasCote], [1, joints]] }) },
  charniere: { ...debout, tour: 14, depart: v(penche(0, 0, 0.832), { bras: HANCHES }), phases: { pencher: v(penche(72, -0.2, 0.785), { bras: HANCHES }), remonter: v(penche(0, 0, 0.832), { bras: HANCHES }) } },
  'charniere-une-jambe': {
    ...debout, tour: 14, depart: v(surUne, { jambeG: { balle: [0.06, 0.04, 0.08], pied: 14, versGenou: [1, 0, 0] } }), phases: {
      pencher: v(surUne, { en: [-0.05, 0.815, 0.05], pel: 86, buste: 85, tete: 76, bras: { ...PENDU, lev: 85 }, jambeG: { lev: 0, genou: 4, pointe: 0 } }),
      remonter: v(surUne, { jambeG: { balle: [0.06, 0.04, 0.08], pied: 14, versGenou: [1, 0, 0] } }),
    },
  },
  'pointes-pieds': { ...debout, tour: 16, depart: v(DEBOUT, { ancre: 'balles', en: [0.1, null, 0], jambes: { lev: 0, genou: 1, pied: 0 } }), phases: { monter: v(DEBOUT, { ancre: 'balles', en: [0.1, null, 0], jambes: { lev: 0, genou: 1, pied: 46, solOrteils: 0 }, pel: 5, buste: 4, tete: 1 }), tenir: v(DEBOUT, { ancre: 'balles', en: [0.1, null, 0], jambes: { lev: 0, genou: 1, pied: 46, solOrteils: 0 }, pel: 5, buste: 4, tete: 1 }), descendre: v(DEBOUT, { ancre: 'balles', en: [0.1, null, 0], jambes: { lev: 0, genou: 1, pied: 0 } }) } },
  'pointe-une-jambe': (() => {
    const p = (pied: number) => v(DEBOUT, { pel: pied / 7, buste: pied / 9, tete: 1, ancre: 'balle', cote: 'D', en: [0.1, null, 0.045], jambeD: { lev: 0, genou: 1, pied, solOrteils: 0 }, jambeG: { lev: -8, genou: 52, pointe: 25 } });
    return { ...debout, tour: 16, depart: p(0), phases: { monter: p(46), descendre: p(0) } };
  })(),
  'cercles-bras': { ...debout, tour: 78, depart: cercle[7][1], phases: { tourner: { cles: cercle, lie: true } } },
  'elevation-laterale': { ...debout, tour: 78, accessoires: poids, depart: v(DEBOUT, { bras: { lev: 12, plan: 80, coude: 14, paume: 0, poing: 1 } }), phases: { lever: v(DEBOUT, { bras: { lev: 86, plan: 78, coude: 14, paume: 0, poing: 1 } }), descendre: v(DEBOUT, { bras: { lev: 12, plan: 80, coude: 14, paume: 0, poing: 1 } }) } },
  'presse-epaules': { ...debout, tour: 74, accessoires: poids, depart: v(DEBOUT, { bras: haltBas }), phases: { pousser: v(DEBOUT, { bras: haltHaut }), descendre: v(DEBOUT, { bras: haltBas }) } },
  biceps: { ...debout, tour: 40, accessoires: poids, depart: v(DEBOUT, { bras: { lev: 5, plan: 30, coude: 6, paume: 88, poing: 1 } }), phases: { plier: v(DEBOUT, { bras: { lev: 9, plan: 10, coude: 136, paume: 88, poing: 1 } }), descendre: v(DEBOUT, { bras: { lev: 5, plan: 30, coude: 6, paume: 88, poing: 1 } }) } },
  'triceps-penche': { ...debout, tour: 16, accessoires: poids, depart: v(penche(60, -0.17, 0.79), { bras: { lev: -8, plan: 0, coude: 92, paume: 0, poing: 1, ecart: 12 } }), phases: { tendre: v(penche(60, -0.17, 0.79), { bras: { lev: -12, plan: 0, coude: 4, paume: 0, poing: 1, ecart: 12 } }), plier: v(penche(60, -0.17, 0.79), { bras: { lev: -8, plan: 0, coude: 92, paume: 0, poing: 1, ecart: 12 } }) } },
  'rowing-penche': (() => {
    const bas = v(penche(60, -0.17, 0.79), { bras: { lev: 60, plan: 4, coude: 3, paume: 0, poing: 1 } }), mi = v(penche(60, -0.17, 0.79), { bras: { lev: 12, plan: 10, coude: 78, paume: 0, poing: 1, epaule: [0, -5] } }), haut = v(penche(60, -0.17, 0.79), { bras: { lev: -34, plan: -28, coude: 98, paume: 0, poing: 1, epaule: [0, -10] } });
    return { ...debout, tour: 16, accessoires: poids, depart: bas, phases: { tirer: [[0.5, mi], [1, haut]], tenir: haut, descendre: [[0.5, mi], [1, bas]] } };
  })(),
  'ecarte-elastique': { ...debout, tour: 56, accessoires: [{ quoi: 'elastique', entre: ['mainG', 'mainD'] }], depart: v(DEBOUT, { bras: { ...DEVANT, plan: 12, coude: 6, paume: 0, poing: 0.9 } }), phases: { ecarter: v(DEBOUT, { buste: -2, bras: { ...CROIX, coude: 6, poing: 0.9, epaule: [0, -8] } }), revenir: v(DEBOUT, { bras: { ...DEVANT, plan: 12, coude: 6, paume: 0, poing: 0.9 } }) } },
  'battements-bras': { ...debout, tour: 16, depart: derriere(-6), phases: { pousser: { cles: [[1, derriere(-27)]], lie: true }, relacher: { cles: [[1, derriere(-6)]], lie: true } } },
  'tirage-haut': { ...debout, tour: 78, accessoires: [{ quoi: 'elastique', entre: ['mainG', 'mainD'] }], depart: bandeHaut, phases: { tirer: [[0.5, bandeMi], [1, bandeBas]], tenir: bandeBas, remonter: [[0.5, bandeMi], [1, bandeHaut]] } },
  'biceps-elastique': (() => {
    const bas = v(DEBOUT, { en: [0, 0.832, 0], jambes: pieds(0, 0.12), bras: { lev: 5, plan: 30, coude: 6, paume: 88, poing: 1 } }), haut = v(bas, { bras: { lev: 9, plan: 10, coude: 132, paume: 88, poing: 1 } });
    return { ...debout, tour: 40, accessoires: [{ quoi: 'elastique', entre: ['mainG', 'pieds', 'mainD'] }], depart: bas, phases: { plier: haut, descendre: bas } };
  })(),
  'squat-profond': (() => {
    const p = v(DEBOUT, { en: [-0.2, 0.215, 0], pel: 34, buste: 22, tete: 6, jambes: { ...pieds(0, 0.2, 28), versGenou: [1, 0.4, 0.62] }, bras: { main: [0.24, -0.02, 0.025], sur: 'buste', versCoude: [0, -1, 1], doigts: [0.2, 1, -0.05], versPaume: [0, 0, -1], poing: 0.05 } });
    return { ...debout, tour: 48, depart: p, phases: { tenir: p } };
  })(),
};
