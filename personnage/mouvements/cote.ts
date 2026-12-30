import type { Cle, Mouvement } from '../mouvement';
import { type Bras, type Jambe, miroir, type PoseDef, varier as v } from '../pose';
import { COTE, HANCHES } from './bases';

// Written lying on the left side, facing the viewer. « dessous » : the text names the leg or arm
// underneath, on the right: the pose is mirrored and the mat turned round.
const base: Pick<Mouvement, 'position' | 'tour'> = { position: 'cote', tour: 0 };
const dessous: Pick<Mouvement, 'position' | 'tour'> = { position: 'cote', tour: 180 };
const m = miroir;

/** Forearm on the floor, body in one line, rising towards the head. */
const APPUI: Bras = { main: [0.5, null, -0.16], versCoude: [-0.4, -1, 0.3], doigts: [0.75, 0, -0.7], versPaume: [0, -1, 0], plat: 1, poing: 0 };
const CIEL: Bras = { lev: 90, plan: 90, coude: 2, paume: 90, poing: 0.06 };
// One foot on the other: the angles of the top leg are those that lay it there. They were fitted, like those that keep both feet still while the body turns.
const lateral: PoseDef = { ancre: 'chevilles', en: [-0.8, null, -0.02], pel: 77, roul: 90, buste: 77, tete: 78, brasG: APPUI, brasD: CIEL, jambeG: { lev: 0, plan: 180, genou: 0, pointe: 0 }, jambeD: { lev: 6.8, plan: -86.5, genou: 0, rot: -10, pointe: -2 } };
const etoile = v(lateral, { ancre: 'cheville', cote: 'G', en: [-0.8, null, 0], jambeD: { lev: 40, plan: 92, genou: 0, pointe: -4 } });
const lateralGenoux: PoseDef = { ancre: 'genoux', en: [-0.42, null, 0], pel: 71, roul: 90, buste: 71, tete: 73, brasG: { ...APPUI, main: [0.45, null, -0.16] }, brasD: HANCHES, jambeG: { lev: 10, plan: -8, genou: 90, pointe: 20 }, jambeD: { lev: 14.6, plan: -41.8, genou: 94.2, rot: 2.9, pointe: 18 } };
const enfile = v(lateral, { pel: 77, buste: 87, tete: 88, roul: 66, rot: -38, trot: -6, jambeG: { lev: -1.3, plan: 174.8, genou: 0, rot: -24.3, pointe: 1.3 }, jambeD: { lev: 7.2, plan: -98.9, genou: 0, rot: 13.5, pointe: -6.4 }, brasD: { main: [0.18, 0.15, -0.16], versCoude: [0.6, 0.2, 1], doigts: [-0.4, 0, -1], versPaume: [0, 1, 0], poing: 0.06 } });

const sortie = v(lateral, { roul: 80, rot: -14, buste: 80, jambeG: { lev: -0.5, plan: 185.7, genou: 0, rot: -10.1, pointe: 0.5 }, jambeD: { lev: 7, plan: -92.4, genou: 0, pointe: -3.9 }, brasD: { main: [0.44, 0.26, 0.3], versCoude: [0.2, 0.54, 0.82], doigts: [-0.1, -0.99, 0.09], versPaume: [-0.87, 0.04, -0.49], poing: 0.08 } });

// the clam: the top foot stays on the other one and only rolls a little, the knee opens
const ferme = v(COTE, { jambeD: { lev: 46.8, plan: -20.4, genou: 87.6, rot: -3.7, pied: 15.3, ouv: 142.1, tranche: -83.6 } });
const entrouvert = v(COTE, { jambeD: { lev: 40.6, plan: 7.7, genou: 87.2, rot: 24.2, pied: 8.2, ouv: 143, tranche: -75 } });
const ouvert = v(COTE, { jambeD: { lev: 35.5, plan: 43.4, genou: 87.2, rot: 52.8, pied: 0.8, ouv: 145.1, tranche: -65.6 } });

const droite: Jambe = { lev: 2, plan: -20, genou: 0, pointe: -8 };
const allonge = v(COTE, { jambeG: { lev: 34, genou: 70, pointe: 15 }, jambeD: droite });
const cercle = (a: number): PoseDef => v(allonge, { jambeD: { lev: 14 + 12 * (1 - Math.cos(a)) / 2, plan: 90 - 62 * Math.sin(a), genou: 0, pointe: 10 } });
const tour: Cle[] = Array.from({ length: 8 }, (_, i): Cle => [(i + 1) / 8, cercle(((i + 1) / 8) * 2 * Math.PI)]);
const interieur = v(COTE, { jambeD: { cheville: [-0.28, null, 0.12], versGenou: [-0.28, 0.94, 0.19], pied: 0, ouv: 155, tranche: 10 }, jambeG: { lev: 4, genou: 2, pointe: -8 } });

export const COTES: Record<string, Mouvement> = {
  'lateral-genoux': { ...dessous, depart: m(lateralGenoux), phases: { tenir: m(lateralGenoux) } },
  lateral: { ...dessous, depart: m(lateral), phases: { tenir: m(lateral) } },
  'lateral-etoile': { ...dessous, depart: m(etoile), phases: { tenir: m(etoile) } },
  'lateral-rotation': { ...dessous, depart: m(lateral), phases: { tourner: [[0.5, m(sortie)], [1, m(enfile)]], ouvrir: [[0.42, m(sortie)], [1, m(lateral)]] } },
  coquillage: { ...base, depart: ferme, phases: { ouvrir: [[0.5, entrouvert], [1, ouvert]], refermer: [[0.5, entrouvert], [1, ferme]] } },
  'jambe-cote': { ...base, depart: allonge, phases: { lever: v(allonge, { jambeD: { lev: 34, plan: 100, genou: 0, rot: -8, pointe: -8 } }), descendre: v(allonge, { jambeD: { lev: 4, plan: 90, genou: 0, pointe: -8 } }) } },
  'cercles-jambe': { ...base, depart: tour[7][1], phases: { tourner: { cles: tour, lie: true } } },
  'interieur-cuisse': { ...dessous, depart: m(interieur), phases: { lever: m(v(interieur, { jambeG: { lev: 14, plan: -72, genou: 2, pointe: -8 } })), descendre: m(v(interieur, { jambeG: { lev: 4, plan: -60, genou: 2, pointe: -8 } })) } },
  'quadriceps-cote': (() => {
    const p = v(COTE, { jambeG: { lev: 20, genou: 40, pointe: 15 }, rot: 16, trot: -10, jambeD: { lev: -12, plan: 0, genou: 146, pointe: 30 }, brasD: { main: [0.03, 0.3, -0.22], versCoude: [0, 1, 0.1], doigts: [-0.7, -0.35, -0.6], versPaume: [-0.4, -0.3, -1], poing: 0.45 } });
    return { ...base, tour: 170, oeil: 18, depart: p, phases: { tenir: p } }; // from behind: that is where the hand holds the foot
  })(),
};
