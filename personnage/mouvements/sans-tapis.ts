// What stands in for the floor exercises when there is no mat: only the feet and the hands touch the ground.
import { alterner, type Cle, type Mouvement } from '../mouvement';
import { type Bras, type Jambe, type PoseDef, varier as v } from '../pose';
import { AU_CIEL, DEBOUT, HANCHES, LE_LONG, MAINS_JOINTES, MAIN_PLATE, NUQUE, PIED_PLAT } from './bases';
import { MARCHE } from './quatre-pattes';

const debout: Pick<Mouvement, 'position'> = { position: 'debout' };
const pied = (a: number, d: number, ouv = 0): Jambe => ({ cheville: [a, null, d], ...PIED_PLAT, ouv });
const CROIX: Bras = { lev: 88, plan: 88, coude: 4, paume: 0, poing: 0.06 };
const tenue = (tour: number, p: PoseDef, plus: Partial<Mouvement> = {}): Mouvement => ({ ...debout, tour, depart: p, phases: { tenir: p }, ...plus });

const deux = v(DEBOUT, { en: [0, 0.832, 0], jambes: pied(0, 0.09) });
/** All the weight on the right leg, or on the left one. */
const surD = v(DEBOUT, { en: [0, 0.832, 0.045], jambeD: pied(0, 0.09) }), surG = v(DEBOUT, { en: [0, 0.832, -0.045], jambeG: pied(0, 0.09) });

// the centre
const nuque = v(deux, { bras: NUQUE }), nuqueG = v(surG, { bras: NUQUE });
const croise = v(nuqueG, { pel: -4, buste: 22, haut: 0.4, rot: 34, tete: 28, jambeD: { lev: 98, plan: -6, genou: 100, pointe: 5 } });
const deCote = v(nuqueG, { en: [0, 0.83, -0.085], incl: 24, tincl: 4, jambeD: { lev: 84, plan: 60, genou: 100, rot: 60, pointe: 20 } });
const ciel = v(deux, { bras: AU_CIEL });
const tirage = v(surG, { pel: -8, buste: 28, tete: 40, jambeD: { lev: 94, genou: 96, pointe: 5 }, bras: { lev: 48, plan: 6, coude: 26, paume: 0, ecart: 16, poing: 0.5 } });
const surCuisse: Bras = { main: [0.085, -0.24, 0.02], sur: 'cuisse', versCoude: [-0.3, 0.5, 1], doigts: [0.15, -1, -0.1], versPaume: [-1, -0.1, 0], poing: 0.05 };
const presse = v(surD, { jambeG: { lev: 92, genou: 95, pointe: 0 }, brasG: surCuisse, brasD: { ...surCuisse, sur: 'cuisse2' } });
const croix = v(deux, { bras: CROIX });
const mainPied = v(surG, { pel: 4, buste: 24, rot: 24, tete: 14, trot: -8, bras: CROIX, jambeD: { lev: 88, genou: 2, pointe: 0 }, brasG: { lev: 74, plan: -16, coude: 3, paume: 0, poing: 0.06 } });
const lame = (a: number, h: number, d: number): Bras => ({ main: [a, h, d], sur: 'buste', versCoude: [-0.2, -0.6, 1], paume: 0, poing: 0.35 });
const hache = (a: number, h: number, d = 0): { brasD: Bras; brasG: Bras } => ({ brasD: lame(a, h, 0.025 + d), brasG: lame(a, h, 0.025 - d) });
const bois = v(DEBOUT, { cap: 90, en: [0, 0.79, 0], jambes: pied(0, 0.26, 16) });
const boisHaut = v(bois, { lacet: 14, rot: 38, incl: 6, buste: -2, trot: 4, tete: -10, ...hache(0.14, 0.5, 0.04) });
const boisMi = v(bois, { en: [-0.05, 0.74, 0], pel: 6, buste: 10, tete: 8, ...hache(0.42, 0.06) });
const boisBas = v(bois, { en: [-0.14, 0.63, 0], lacet: -10, pel: 22, buste: 32, rot: -34, tete: 34, ...hache(0.3, -0.26, -0.06) });
/** Said by its angles: from a place given for the hands, the arms would cross on their way down. */
const JOINTES_HAUT: Bras = { lev: 164, plan: 54, coude: 58, rot: 26, doigts: [0, 1, -0.1], versPaume: [0, 0, -1], oriente: 'buste', poing: 0.1 };
const fleche = v(deux, { bras: JOINTES_HAUT });
const oiseau = v(surD, { jambeG: { lev: 88, genou: 94, pointe: 5 }, brasD: { lev: 56, plan: 4, coude: 76, paume: 0, poing: 0.4 }, brasG: { lev: -16, plan: 0, coude: 26, ecart: 12 } });
const oiseauLoin = v(surD, { en: [-0.06, 0.812, 0.05], pel: 62, buste: 62, tete: 50, jambeG: { lev: 0, genou: 3, pointe: 4 }, brasD: { lev: 172, plan: 6, coude: 4, paume: 0, poing: 0.06 }, brasG: { lev: 10, plan: 80, coude: 8, paume: 0 } });

// from standing to the plank
/** One step of the hands, the hips high: the knees stay well clear of the floor. */
const pas = (g: number, d: number, k: number, up?: 'G' | 'D'): PoseDef => v(MARCHE.pas(g, d, k, up), { en: [-0.72 + 0.95 * k, 0.72 - 0.32 * k - 0.02 * Math.sin(Math.PI * k), 0] });
const planche = v(pas(0.8, 0.8, 1), { en: [0.255, 0.4, 0], pel: 71, buste: 71, tete: 73 });
const avancer: Cle[] = [[0.12, pas(-0.03, -0.22, 0.12, 'G')], [0.24, pas(0.14, -0.22, 0.26)], [0.36, pas(0.14, 0.12, 0.4, 'D')], [0.48, pas(0.14, 0.46, 0.55)], [0.6, pas(0.47, 0.46, 0.72, 'G')], [0.72, pas(0.8, 0.46, 0.92)], [0.86, v(planche, { brasD: { ...pas(0, 0.63, 0, 'D').brasD, main: [0.63, 0.1, 0.18] } })], [1, planche]];
const reculer: Cle[] = [...avancer.slice(0, -1).reverse().map(([u, p]): Cle => [1 - u, p]), [1, MARCHE.pas(-0.22, -0.22, 0)]];
const EPAULE: Bras = { main: [0.146, 0.05, -0.08], sur: 'buste', versCoude: [0.6, -0.8, 0.8], doigts: [-0.35, 0.35, -1], versPaume: [-1, -0.1, 0.2], poing: 0.15 };
/** The left hand first comes down from the shoulder. */
const reposer = (l: Cle[]): Cle[] => [[0.2, planche], ...l.map(([u, p]): Cle => [0.2 + 0.8 * u, p])];
const depuis = (milieu: Mouvement['phases'], retour = reculer): Mouvement => ({ ...debout, tour: 16, depart: MARCHE.debout, phases: { descendre: MARCHE.descendre, avancer, ...milieu, reculer: retour, derouler: MARCHE.derouler } });
const pompeBas = v(planche, { en: [0.3, 0.2, 0], pel: 86, buste: 86, tete: 82, bras: { main: [0.8, null, 0.17], versCoude: [-0.8, 0.25, 0.75], ...MAIN_PLATE }, jambes: { balle: [-0.5, null, 0.1], pied: 82, solOrteils: 0, versGenou: [1, 0, 0] } });

// arms
const paumes = (a: number, h: number, versCoude: Bras['versCoude']): PoseDef => v(deux, { bras: { ...MAINS_JOINTES, main: [a, h, 0.02], versCoude } });
const cactus = (h: number, d: number, a = -0.02): PoseDef => v(deux, { bras: { main: [a, h, d], sur: 'buste', versCoude: [-0.1, -1, 0.35], doigts: [0, 1, 0], versPaume: [1, 0, 0], oriente: 'buste', poing: 0.08 } });
const penche = v(DEBOUT, { en: [-0.17, 0.79, 0], pel: 60, buste: 60, tete: 50, jambes: pied(0, 0.1), bras: { lev: 60, plan: 4, coude: 3, paume: 0, poing: 0.1 } });
const envol = v(penche, { bras: { ...CROIX, coude: 8, epaule: [0, -8] } });
const enV = v(penche, { tete: 54, bras: { lev: 158, plan: 40, coude: 3, paume: 0, poing: 0.08 } });

// one leg at work, the hands on the hips
const appui = v(surD, { bras: HANCHES });
const arriere = v(appui, { en: [-0.05, 0.825, 0.05], pel: 20, buste: 20, tete: 10 });

// stretches
const talonFesse = v(surD, { pel: -2, buste: 0, jambeG: { lev: -4, plan: 0, genou: 146, pointe: 30 }, brasG: { main: [0.024, -0.031, 0.052], sur: 'pied', versCoude: [-0.6, 0.3, 0.8], paume: -30, poing: 0.6 }, brasD: { lev: 62, plan: 80, coude: 10, paume: 0 } });
const posee: Bras = { main: [0.085, -0.22, 0.03], sur: 'cuisse', versCoude: [-0.6, 0.3, 1], doigts: [0.1, -1, -0.25], versPaume: [-1, -0.1, 0], poing: 0.08 };
const surGenouG = { brasG: posee, brasD: { main: [0.11, -0.2, 0.05], sur: 'cuisse2', versCoude: [-0.6, 0.3, 1], paume: -70, poing: 0.08 } as Bras };

export const SANS_TAPIS: Record<string, Mouvement> = {
  'croise-debout': { ...debout, tour: 80, depart: nuque, phases: alterner({ 'croiser-d': croise, 'tenir-d': croise, 'deplier-d': nuque }) },
  'cote-debout': { ...debout, tour: 78, depart: nuque, phases: alterner({ 'monter-d': deCote, 'reposer-d': nuque }) },
  'tirage-genou': { ...debout, tour: 24, depart: ciel, phases: alterner({ 'tirer-d': tirage, 'grandir-d': ciel }) },
  'genou-mains': tenue(24, presse),
  'main-pied': { ...debout, tour: 28, depart: croix, phases: alterner({ 'lever-d': mainPied, 'reposer-d': croix }) },
  bucheron: { ...debout, tour: -20, depart: boisHaut, phases: { descendre: [[0.5, boisMi], [1, boisBas]], remonter: [[0.5, boisMi], [1, boisHaut]] } },
  'flexion-cote': { ...debout, tour: 78, depart: fleche, phases: alterner({ 'pencher-d': v(fleche, { en: [0, 0.83, -0.03], incl: 26, tincl: 2 }), 'revenir-d': fleche }) },
  'oiseau-debout': { ...debout, tour: 18, depart: oiseau, phases: { allonger: oiseauLoin, tenir: oiseauLoin, ramener: oiseau } },
  'planche-debout': depuis({ tenir: planche }),
  'planche-debout-epaules': depuis({ toucher: v(planche, { brasD: EPAULE }), changer: [[0.45, planche], [1, v(planche, { brasG: EPAULE })]] }, reposer(reculer)),
  'pompe-debout': depuis({ flechir: pompeBas, pousser: planche, 'flechir-encore': pompeBas, 'pousser-encore': planche }),
  'paumes-pressees': { ...debout, tour: 48, depart: paumes(0.18, 0.04, [-0.1, -0.1, 1]), phases: { pousser: paumes(0.41, 0.05, [-0.2, -0.4, 1]), ramener: paumes(0.18, 0.04, [-0.1, -0.1, 1]) } },
  'ange-debout': { ...debout, tour: 78, depart: cactus(0.31, 0.38), phases: { monter: cactus(0.5, 0.28), tirer: cactus(0.13, 0.32, 0.02) } },
  'envol-penche': { ...debout, tour: 40, depart: penche, phases: { ouvrir: envol, tenir: envol, descendre: penche } },
  'bras-v': { ...debout, tour: 24, depart: penche, phases: { lever: enV, tenir: enV, descendre: penche } },
  'jambe-arriere': { ...debout, tour: 16, depart: v(arriere, { jambeG: { lev: 12, genou: 4, pointe: 14 } }), phases: { lever: v(arriere, { jambeG: { lev: -16, genou: 3, pointe: 10 } }), descendre: v(arriere, { jambeG: { lev: 12, genou: 4, pointe: 14 } }) } },
  'jambe-ecartee': { ...debout, tour: 78, depart: v(appui, { jambeG: { lev: 7, plan: 90, genou: 4, pointe: -4 } }), phases: { lever: v(appui, { en: [0, 0.832, 0.06], incl: 3, jambeG: { lev: 34, plan: 92, genou: 2, pointe: -6 } }), descendre: v(appui, { jambeG: { lev: 7, plan: 90, genou: 4, pointe: -4 } }) } },
  'quadriceps-debout': tenue(14, talonFesse),
  'mollet-debout': tenue(14, v(DEBOUT, { en: [0.03, 0.665, 0], pel: 20, buste: 26, tete: 14, jambeG: pied(0.3, 0.09), jambeD: { ...pied(-0.43, 0.09), versGenou: [1, 0, 0] }, ...surGenouG })),
  'fente-haute': tenue(16, v(DEBOUT, { en: [0.02, 0.61, 0], pel: 8, buste: -4, tete: -6, jambeG: pied(0.34, 0.09), jambeD: { balle: [-0.56, null, 0.09], pied: 58, solOrteils: 0, versGenou: [0.6, -1, 0] }, bras: { ...AU_CIEL, plan: 14 } })),
  'talon-devant': tenue(14, v(DEBOUT, { en: [-0.22, 0.7, 0], pel: 48, buste: 54, tete: 42, jambeG: pied(-0.1, 0.09), jambeD: { cheville: [0.22, null, 0.09], pied: -28, versGenou: [1, 1, 0] }, ...surGenouG })),
  'grand-v': tenue(-8, v(DEBOUT, { cap: 90, en: [-0.12, 0.735, 0], pel: 104, buste: 128, tete: 156, jambes: pied(0, 0.44, 12), bras: { main: [0.41, null, 0.16], versCoude: [-0.6, 0.2, 1], ...MAIN_PLATE } })),
  'demi-lune': tenue(80, v(deux, { en: [0, 0.83, 0.03], incl: -28, tincl: -4, brasG: HANCHES, brasD: { main: [0.03, 0.535, 0.01], sur: 'buste', versCoude: [0, 0.3, 1], paume: 0, poing: 0.08 } })),
  'poitrine-debout': tenue(-40, v(deux, { pel: 2, buste: -8, tete: -6, bras: { main: [-0.24, 0.0, 0.02], sur: 'bassin', versCoude: [-0.6, 0.2, 1], paume: 0, poing: 0.6, epaule: [-4, -12] } })),
  'bras-croise': tenue(74, v(deux, { brasD: { main: [0.19, 0.08, -0.24], sur: 'buste', versCoude: [0.6, -0.5, 0.4], paume: 0, poing: 0.1 }, brasG: { main: [0.27, 0.05, 0.03], sur: 'buste', versCoude: [0.2, -1, 0.7], paume: 0, poing: 0.4 } })),
  'coude-ciel': tenue(78, v(deux, { brasD: { main: [-0.15, 0.14, 0.03], sur: 'buste', versCoude: [0.1, 1, 0.4], paume: 0, poing: 0.1 }, brasG: { main: [-0.08, 0.375, -0.06], sur: 'buste', versCoude: [1.1, 0.3, 0.7], paume: 0, poing: 0.55 } })),
  'chaise-croisee': tenue(40, v(DEBOUT, { en: [-0.24, 0.62, -0.04], pel: 42, buste: 44, tete: 26, jambeG: pied(0, 0.07), jambeD: { cheville: [0.075, -0.3, -0.05], sur: 'cuisse2', versGenou: [0.35, -0.2, 1], pointe: -10 }, bras: MAINS_JOINTES })),
  'nuque-debout': tenue(78, v(deux, { tincl: 30, brasG: { ...LE_LONG, epaule: [-6, 0] }, brasD: { main: [0.0, 0.235, -0.01], sur: 'tete', versCoude: [0.1, 0.5, 1], doigts: [0, -1, -0.62], versPaume: [0, -0.62, 1], poing: 0.1 } })),
  'dos-arrondi': tenue(22, v(deux, { en: [-0.03, 0.825, 0], pel: -8, buste: 26, haut: 0.6, tete: 48, bras: { main: [0.4, 0.1, 0.02], sur: 'buste', versCoude: [0, -0.4, 1], paume: 0, poing: 0.6 } })),
  'souffle-debout': (() => { const p = v(deux, { en: [-0.01, 0.826, 0], bras: { main: [0.2, 0.14, 0.05], sur: 'bassin', versCoude: [-0.3, -0.2, 1], doigts: [0.1, -0.2, -1], versPaume: [-1, 0, 0], poing: 0.1 } }); return { ...debout, tour: 70, souffle: 'ample' as const, depart: p, phases: { inspirer: p, souffler: p } }; })(),
};
