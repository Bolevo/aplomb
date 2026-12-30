import { alterner, type Cle, type Mouvement } from '../mouvement';
import { type Bras, type Jambe, type PoseDef, varier as v } from '../pose';
import { DOS, NUQUE, PIED_PLAT, TABLE } from './bases';

const base: Pick<Mouvement, 'position' | 'tour'> = { position: 'dos', tour: 16 };
const tenue = (p: PoseDef, tour = 16, plus: Partial<Mouvement> = {}): Mouvement => ({ ...base, tour, depart: p, phases: { tenir: p }, ...plus });
/** Both legs straight, raised by so many degrees from the floor. */
const tendues = (deg: number): Jambe => ({ lev: deg, genou: 2, pointe: 30 });
/** A long leg on the floor, its heel down: the angle follows the tilt of the pelvis. */
const auSol = (lev: number, pointe = 15): Jambe => ({ lev, genou: 6, pointe });
const CIEL: Bras = { lev: 90, plan: 0, coude: 2, paume: 0, poing: 0.08 };
const DERRIERE: Bras = { lev: 170, plan: 12, coude: 3, paume: 0, poing: 0.06 };
const CROIX_SOL: Bras = { main: [-0.31, null, 0.6], versCoude: [-1, 0.2, 0], doigts: [0.05, 0, 1], versPaume: [0, -1, 0], plat: 1, poing: 0.03 };
/** Head and shoulders off the floor: the upper back curls, the loins and the tips of the shoulder blades stay down. */
const releve = (p: PoseDef): PoseDef => v(p, { pel: -102, haut: 1, buste: -44, tete: -18 });

const neutre = v(DOS, { pel: -84, buste: -94, tete: -85 }), plaque = v(DOS, { pel: -101, buste: -90, tete: -84 });
const large: Jambe = { cheville: [0.52, null, 0.27], versGenou: [0.3, 1, 0.05], ...PIED_PLAT };
const essuie = v(DOS, { bras: CROIX_SOL, jambes: large });
const essuieD = v(essuie, { roul: 24, rot: -24, trot: -14, jambeD: { cheville: [0.52, null, 0.27], versGenou: [0.35, 0.28, 1], pied: 0, tranche: 58, ouv: 18 }, jambeG: { cheville: [0.52, null, 0.27], versGenou: [0.35, 0.55, -1], pied: 0, tranche: -38 } });

const talon = v(TABLE, { jambeD: { lev: 38.5, genou: 90, pointe: -6 } });
const insecte = v(TABLE, { bras: CIEL });

const cent = (jambes: Jambe, k: number): PoseDef => v(releve(TABLE), { jambes, bras: { lev: 48 + k * 5, plan: 6, coude: 0, paume: -86, poing: 0.05 } });
/** Five small beats of the arms in one breath. */
const battre = (jambes: Jambe): { cles: Cle[]; lie: boolean } => ({ lie: true, cles: Array.from({ length: 10 }, (_, i): Cle => [(i + 1) / 10, cent(jambes, i % 2 ? 1 : -1)]) });

const assisRond: PoseDef = { en: [0.1, null, 0], pel: -2, buste: 44, tete: 58, bras: { lev: 118, plan: 2, coude: 2, paume: 0, poing: 0.06 }, jambes: auSol(90.6) };
const etendu = v(DOS, { haut: 1, buste: -87, bras: DERRIERE, jambes: auSol(-6.8) });
// one vertebra after the other: the head, the upper back, the loins, then the pelvis
const enroule1 = v(releve(etendu), { bras: { ...CIEL, lev: 112 }, jambes: auSol(-12) }), enroule2 = v(etendu, { pel: -90, haut: 0.35, buste: -8, tete: 22, bras: { ...CIEL, lev: 100 }, jambes: auSol(0.9) }), enroule3 = v(etendu, { pel: -52, haut: 0, buste: 22, tete: 44, bras: { ...CIEL, lev: 100 }, jambes: auSol(40.3) });

const V45 = v(DOS, { haut: 1, buste: -87, bras: DERRIERE, jambes: tendues(38) }), enV = v(DOS, { pel: -48, haut: 0, buste: -40, tete: -26, bras: { lev: 66, plan: 2, coude: 0, paume: 0, poing: 0.05 }, jambes: { lev: 88, genou: 2, pointe: 25 } });

/** Right knee held to the chest, left leg out. */
const POITRINE: Jambe = { lev: 118, genou: 128, pointe: 25 };
const tient = (d: number): Bras => ({ main: [0.066, -d, 0.046], sur: 'tibia', versCoude: [-0.2, -0.47, 0.87], doigts: [-0.19, -0.55, -0.82], versPaume: [-0.98, 0.18, 0.12], poing: 0.3 });
const simple = v(releve(TABLE), { jambeD: POITRINE, jambeG: tendues(30), brasD: { ...tient(0.22), doigts: [-0.18, -0.85, -0.49], versPaume: [-0.97, 0.23, -0.05] }, brasG: { ...tient(0.1), sur: 'tibia2', main: [0.066, -0.12, 0.03], doigts: [-0.21, -0.26, -0.94], versPaume: [-0.98, 0.02, 0.22] } });
const entreDeux = (l: number, g: number, a: number): PoseDef => v(releve(TABLE), { jambes: { lev: l, genou: g, pointe: 25 }, bras: { lev: a, plan: 4, coude: 18, paume: 0, poing: 0.15, ecart: 16 } });
const ciseau = v(releve(TABLE), { jambeD: { lev: 102, genou: 4, pointe: 25 }, jambeG: tendues(-5), brasD: { main: [-0.074, -0.045, 0.045], sur: 'tibia', versCoude: [0.03, -0.43, 0.9], doigts: [-0.34, 0.26, -0.9], versPaume: [0.93, 0.26, -0.27], poing: 0.35 }, brasG: { main: [-0.076, 0.033, 0.045], sur: 'tibia2', versCoude: [0, -0.38, 0.93], doigts: [-0.28, 0.24, -0.93], versPaume: [0.96, 0.12, -0.26], poing: 0.35 } });
const boule = v(releve(TABLE), { jambes: POITRINE, bras: tient(0.16) }), loin = v(releve(TABLE), { jambes: tendues(30), bras: { ...DERRIERE, lev: 158 } });

const criss = v(releve(TABLE), { bras: NUQUE, jambes: { lev: 78, genou: 90, pointe: 20 } }), crissD = v(criss, { rot: 34, buste: -42, jambeD: { lev: 100, genou: 98, pointe: 20 }, jambeG: tendues(28) });

const roule = v(TABLE, { ancre: 'epaules', en: [-0.335, null, 0] });
const verticales = v(DOS, { jambes: { lev: 83, genou: 2, pointe: 15 } });

/** Hands flat beside the hips: they do not move while the hips do. */
const AU_SOL: Bras = { main: [0.05, null, 0.24], versCoude: [-0.3, 0.2, 1], doigts: [1, 0, 0.05], versPaume: [0, -1, 0], plat: 1, poing: 0.03 };
const pontHaut = v(DOS, { ancre: 'epaules', en: [-0.335, null, 0], pel: -121, buste: -108, tete: -90, bras: AU_SOL }), pontBas = v(DOS, { ancre: 'epaules', en: [-0.335, null, 0], bras: AU_SOL });
// on one leg the heel is nearer to the hips: the buttocks work as much, the back of the thigh less, and it does not cramp
const uneJambe = (p: PoseDef): PoseDef => v(p, { jambeG: { lev: 0, genou: 2, pointe: 15 }, jambeD: { cheville: [0.42, null, 0.1], versGenou: [0.3, 1, 0], ...PIED_PLAT } });
// the heels far from the hips, the toes up: the back of the thighs works
const talonsLoin = v(pontBas, { jambes: { cheville: [0.79, null, 0.1], versGenou: [0.3, 1, 0], pied: -46 } }), pontLoin = v(talonsLoin, { pel: -106, buste: -102, tete: -88 });
const pas = (g: number, d: number, pel: number, up?: 'G' | 'D'): PoseDef => v(pontHaut, { pel, buste: pel + 12, jambeG: { cheville: [g, up === 'G' ? 0.11 : null, 0.1], pied: -24, versGenou: [0.3, 1, 0] }, jambeD: { cheville: [d, up === 'D' ? 0.11 : null, 0.1], pied: -24, versGenou: [0.3, 1, 0] } });
const pasLoin: Cle[] = [[0.12, pas(0.6, 0.52, -121, 'G')], [0.25, pas(0.67, 0.52, -119)], [0.37, pas(0.67, 0.61, -117, 'D')], [0.5, pas(0.67, 0.7, -114)], [0.62, pas(0.76, 0.7, -111, 'G')], [0.75, pas(0.83, 0.7, -108)], [0.87, pas(0.83, 0.78, -106, 'D')], [1, pas(0.83, 0.83, -105)]];

/** The pelvis on the floor, the upper back carried by the cushion: it stays on it all along. */
const surCoussin = v(DOS, { en: [0.1, 0.077, 0], pel: -69, buste: -78, tete: -64, bras: NUQUE });

const RELACHE: Bras = { main: [0.14, -0.27, -0.01], sur: 'buste', versCoude: [0, -0.5, 1], doigts: [0.1, 0, -1], versPaume: [-1, 0, 0], poing: 0.15 };
const repos = v(DOS, { brasD: RELACHE, brasG: { ...RELACHE, main: [0.135, -0.02, 0.0] }, jambes: { lev: -6.6, plan: 0, genou: 6, rot: 22, pointe: 32 } });

export const DOS_: Record<string, Mouvement> = {
  'bascule-bassin': { ...base, depart: neutre, phases: { basculer: plaque, relacher: neutre } },
  'essuie-glaces': { ...base, tour: 58, oeil: 22, depart: essuie, phases: alterner({ 'basculer-d': essuieD, 'revenir-d': essuie }) },
  'insecte-talons': { ...base, depart: TABLE, phases: alterner({ 'descendre-d': talon, 'remonter-d': TABLE }) },
  insecte: { ...base, depart: insecte, phases: alterner({ 'tendre-d': v(insecte, { brasG: DERRIERE, jambeD: tendues(2) }), 'revenir-d': insecte }) },
  'insecte-double': { ...base, depart: insecte, phases: { tendre: v(insecte, { bras: DERRIERE, jambes: tendues(23) }), revenir: insecte } },
  'cent-genoux': { ...base, depart: cent({ lev: 78, genou: 90, pointe: 25 }, 1), phases: { inspirer: battre({ lev: 78, genou: 90, pointe: 25 }), souffler: battre({ lev: 78, genou: 90, pointe: 25 }) } },
  cent: { ...base, depart: cent(tendues(33), 1), phases: { inspirer: battre(tendues(33)), souffler: battre(tendues(33)) } },
  'bateau-creux': tenue(v(DOS, { pel: -103, haut: 1, buste: -56, tete: -34, bras: { ...DERRIERE, lev: 168 }, jambes: tendues(9) })),
  'demi-enroulement': { ...base, depart: v(DOS, { haut: 1, buste: -87, bras: NUQUE }), phases: { enrouler: v(releve(DOS), { bras: NUQUE }), tenir: v(releve(DOS), { bras: NUQUE }), descendre: v(DOS, { haut: 1, buste: -87, bras: NUQUE }) } },
  'enroulement-complet': { ...base, depart: etendu, phases: { enrouler: [[0.32, enroule1], [0.6, enroule2], [0.8, enroule3], [1, assisRond]], tenir: assisRond, derouler: [[0.2, enroule3], [0.42, enroule2], [0.7, enroule1], [1, etendu]] } },
  'equilibre-v': { ...base, depart: V45, phases: { enrouler: [[0.42, v(releve(V45), { bras: { ...CIEL, lev: 104 } })], [1, enV]], tenir: v(enV, { buste: -44, tete: -34 }), derouler: [[0.6, v(releve(V45), { bras: { ...CIEL, lev: 84 } })], [1, V45]] } },
  'jambe-simple': { ...base, depart: { ...simple, jambeD: simple.jambeG, jambeG: simple.jambeD, brasD: simple.brasG, brasG: simple.brasD }, phases: alterner({ 'changer-d': [[0.5, entreDeux(72, 86, 75)], [1, simple]] }) },
  ciseaux: { ...base, depart: { ...ciseau, jambeD: ciseau.jambeG, jambeG: ciseau.jambeD, brasD: ciseau.brasG, brasG: ciseau.brasD }, phases: alterner({ 'changer-d': [[0.5, entreDeux(48, 4, 60)], [1, ciseau]] }) },
  'double-jambe': { ...base, depart: boule, phases: { tendre: [[0.5, v(loin, { bras: { ...CIEL, lev: 88 }, jambes: { lev: 62, genou: 50, pointe: 25 } })], [1, loin]], revenir: [[0.5, v(loin, { bras: { lev: 88, plan: 86, coude: 6, paume: 0, poing: 0.06 }, jambes: { lev: 62, genou: 50, pointe: 25 } })], [1, boule]] } },
  'criss-cross': { ...base, tour: 34, depart: criss, phases: alterner({ 'tourner-d': crissD, 'revenir-d': criss }) },
  'releve-bassin': { ...base, depart: roule, phases: { enrouler: v(roule, { pel: -142, buste: -100, tete: -84, jambes: { lev: 104, genou: 96, pointe: 20 } }), descendre: roule } },
  'abaisse-jambes': { ...base, depart: verticales, phases: { descendre: v(verticales, { pel: -100, jambes: tendues(25) }), remonter: verticales } },
  pont: { ...base, depart: pontBas, phases: { monter: pontHaut, tenir: pontHaut, descendre: [[0.5, v(pontHaut, { pel: -110, buste: -96, tete: -86 })], [1, pontBas]] } },
  'pont-long': { ...base, depart: talonsLoin, phases: { monter: pontLoin, tenir: pontLoin, descendre: [[0.5, v(pontLoin, { pel: -98, buste: -93, tete: -86 })], [1, talonsLoin]] } },
  'pont-marche': { ...base, depart: pontHaut, phases: alterner({ 'lever-d': v(pontHaut, { jambeD: { lev: 60, genou: 92, pointe: 10 } }), 'poser-d': pontHaut }) },
  'pont-une-jambe': { ...base, depart: uneJambe(v(pontBas, { pel: -96, buste: -92 })), phases: { monter: uneJambe(pontHaut), tenir: uneJambe(pontHaut), descendre: uneJambe(v(pontBas, { pel: -96, buste: -92 })) } },
  'pont-pas': { ...base, depart: pas(0.52, 0.52, -122), phases: { avancer: pasLoin, reculer: [...pasLoin.slice(0, -1).reverse().map(([u, p]): Cle => [1 - u, p]), [1, pas(0.52, 0.52, -122)]] } },
  'figure-quatre': tenue(v(DOS, { pel: -101, buste: -87, tete: -82, jambeG: { lev: 119, genou: 88, pointe: 0 }, jambeD: { cheville: [0.075, -0.3, -0.05], sur: 'cuisse2', versGenou: [0.35, -0.2, 1], pointe: -10 }, brasG: { main: [-0.115, -0.2, 0.06], sur: 'cuisse', versCoude: [-0.51, 0.17, 0.85], doigts: [-0.26, -0.41, -0.87], versPaume: [0.96, -0.21, -0.18], poing: 0.3 }, brasD: { main: [-0.09, -0.09, 0.038], sur: 'cuisse2', versCoude: [-0.1, 0.19, 0.98], doigts: [-0.07, -0.27, -0.96], versPaume: [1, 0, -0.07], poing: 0.3 } }), 146),
  'torsion-dos': tenue(v(DOS, { roul: -52, rot: 50, trot: 44, bras: CROIX_SOL, jambeG: auSol(-11.5, 20), jambeD: { lev: 81, plan: -14, genou: 88, pointe: 15 } }), 58, { oeil: 22 }),
  'ischios-dos': tenue(v(DOS, { pel: -99, buste: -87, tete: -80, jambeG: auSol(-8.7, 8), jambeD: { lev: 112, genou: 3, pointe: -6 }, brasD: { main: [-0.075, -0.197, 0.06], sur: 'cuisse', versCoude: [0, 0, 1], doigts: [-0.2, 0.05, -0.98], versPaume: [0.98, -0.04, -0.2], poing: 0.3 }, brasG: { main: [-0.085, -0.15, 0.058], sur: 'cuisse2', versCoude: [0, 0, 1], doigts: [-0.09, 0.18, -0.98], versPaume: [1, 0, -0.1], poing: 0.3 } })),
  'poitrine-coussin': tenue(v(DOS, { en: [0.1, 0.1, 0], pel: -80, buste: -72, tete: -80, bras: { main: [-0.38, null, 0.53], versCoude: [1, -0.6, 0], doigts: [-0.15, 0, 1], versPaume: [0, 1, 0], poing: 0.2 } }), 30, { accessoires: [{ quoi: 'coussin', en: [-0.42, 0.075, 0], long: 0.75, rayon: 0.06, sens: 'long' }] }),
  'dos-coussin': { ...base, depart: surCoussin, phases: { ouvrir: v(surCoussin, { pel: -68, haut: 0.5, buste: -94, tete: -92 }), refermer: v(surCoussin, { pel: -75, haut: 1, buste: -57, tete: -34 }) }, accessoires: [{ quoi: 'coussin', en: [-0.22, 0.06, 0], long: 0.6, rayon: 0.06, sens: 'travers' }] },
  'genoux-poitrine': tenue(v(DOS, { pel: -104, buste: -86, tete: -84, jambes: { lev: 124, plan: 10, genou: 132, pointe: 20 }, bras: { ...tient(0.14), main: [0.075, -0.14, 0.01] } })),
  'bebe-heureux': tenue(v(DOS, { pel: -112, buste: -88, tete: -86, jambes: { lev: 144, plan: 38, genou: 78, rot: 38, pointe: -8 }, bras: { main: [0.02, -0.3, 0.055], sur: 'tibia', versCoude: [-0.14, 0.21, 0.97], doigts: [0.18, -0.97, 0.14], versPaume: [-0.06, -0.15, -0.99], poing: 0.45 } }), 40),
  'respiration-allongee': { ...base, tour: 24, oeil: 14, souffle: 'ample', yeux: 'clos', depart: repos, phases: { inspirer: repos, souffler: repos } },
};
