import durees from '../personnage/durees.json';
import animes from '../personnage/liste.json';
import liste from './donnees/exercices.json';
import reglages from './donnees/reglages.json';
import type { Etape, Exercice, Famille, Position } from './types';

export const TOUS = liste as unknown as Exercice[];
export const PAR_ID = new Map(TOUS.map((e) => [e.id, e]));
/** Sans ceux qui tiennent lieu des gestes au sol : ce qui se calcule sur la liste entière ne doit rien leur devoir, pour
 *  qu'ajouter un exercice debout ne change aucune séance de qui a un tapis. */
const DE_BASE = TOUS.filter((e) => !e.sansTapis);
export const REGLAGES = reglages;

/** Exercices de chaque lignée, du plus simple au plus difficile. */
export const LIGNEES = new Map<string, Exercice[]>();
for (const e of [...TOUS].sort((a, b) => a.rang - b.rang)) {
  LIGNEES.set(e.lignee, [...(LIGNEES.get(e.lignee) ?? []), e]);
}

/** Accessoires qui aident ou qui durcissent : un seul par séance. Ceux de confort (le coussin) restent à portée de main. */
export const ACCESSOIRES = reglages.materiel.filter((m) => !m.confort).map((m) => m.id);
export const deConfort = (m: string) => !ACCESSOIRES.includes(m);

/** Ce que l’on fait des accessoires en arrivant à une étape. Une seule règle, pour la voix, l’écran et le temps laissé :
 *  poser ce qui ne sert plus, garder ce qui ne quitte pas sa place, prendre le reste (la phrase est dans la fiche). */
export function accessoiresDe(etape: Tenue, avant?: Tenue): { poser: string[]; prendre: string[]; garder: string[] } {
  const ici = etape.avec ?? [];
  const deja = avant?.avec ?? [];
  const garder = ici.filter((m) => deja.includes(m) && reste(m, avant!.ex, etape.ex));
  return {
    poser: deja.filter((m) => !ici.includes(m)),
    prendre: ici.filter((m) => !garder.includes(m)),
    garder: avant?.ex === etape.ex ? [] : garder, // rien à dire d’un côté à l’autre
  };
}
type Tenue = Pick<Etape, 'ex' | 'avec'>;
/** Ce qui se porte pareil reste en place. Ce qui est dans les mains se pose dès qu’il faut s’en servir pour changer de position ;
 *  ce qui n’en occupe qu’une change de main avec le côté. */
function reste(m: string, de: string, vers: string): boolean {
  const [a, b] = [PAR_ID.get(de), PAR_ID.get(vers)];
  const phrase = b?.accessoires?.[m];
  if (!a || !phrase || a.accessoires?.[m] !== phrase) return false;
  return !/\bmains?\b/.test(phrase) || (a.position === b.position && !(de === vers && /\bla main\b/.test(phrase)));
}

/** Le corps de la séance, par opposition à l'éveil, aux étirements et au retour au calme. */
export const COEUR: Famille[] = ['centre', 'bas', 'haut', 'dos', 'cardio'];

/** Les grands thèmes : ils rangent les exercices, colorent l'app et rythment le programme. Une seule liste pour tout. */
export interface Theme {
  id: string;
  nom: string;
  court: string;
  /** Groupes d'exercices du thème. Force et Pilates n'en ont pas : ils traversent tout le corps. */
  groupes?: Record<string, string>;
  /** Grande zone du corps, présente dans toute séance complète. */
  zone?: boolean;
  /** Quand ce thème oriente une séance : multiplie les parts de la recette ; `autres` pour les parties non nommées. */
  parts?: Record<string, number>;
  autres?: number;
  places?: Record<string, number>;
  styles?: Recette['styles'];
  mouvements?: Record<string, number>;
  etire?: string[];
}
export const THEMES = reglages.themes as unknown as Theme[];
export const PAR_THEME = new Map(THEMES.map((t) => [t.id, t]));
const THEME_DU_GROUPE = new Map(THEMES.flatMap((t) => Object.keys(t.groupes ?? {}).map((g) => [g, t.id] as const)));
export const themeDuGroupe = (groupe: string) => THEME_DU_GROUPE.get(groupe) ?? '';

/** Un exercice de cardio, partout dans l'app : ceux que la liste range sous Cardio, et eux seuls. */
export const estCardio = (e: Exercice) => themeDuGroupe(e.groupe) === 'cardio';
/** Partie du corps que travaille un exercice : son groupe dans la liste ; le cardio, avec ou sans saut, n'en fait qu'une. */
export const partDe = (e: Exercice) => (estCardio(e) ? 'cardio' : e.groupe);

/** Muscles que chaque partie travaille d'abord, d'après ses exercices sans accessoire. */
export const MUSCLES: Record<string, string[]> = {};
for (const e of DE_BASE) {
  if (!COEUR.includes(e.famille) || estCardio(e) || e.materiel.length) continue;
  const l = (MUSCLES[partDe(e)] ??= []);
  for (const m of e.muscles.principaux) if (!l.includes(m)) l.push(m);
}

export interface Recette {
  eveil: number;
  retour: number;
  effort: number[];
  /** Dose de cardio, en part du temps de l'échauffement et du corps de séance, dans les types de séance qui en veulent. */
  cardio?: number;
  /** Part de chaque partie du corps, en proportion. Ce qui n'est pas nommé n'est jamais proposé. */
  parts: Record<string, number>;
  /** Ce que la séance touche au moins une fois, même courte et quel que soit le thème : les grandes zones des thèmes (jambes,
   *  haut du corps, abdos), ou les parties groupées ici. */
  complete?: boolean | string[][];
  /** Ordre propre à cette recette, sinon `places` de reglages.json : 0 au début du corps de séance, 1 à la fin. */
  places?: Record<string, number>;
  /** Entre deux exercices d'une même partie, préférence pour celui qui fait monter le souffle. */
  souffle?: number;
  styles?: Partial<Record<Exercice['style'], number>>;
  /** Gestes que ce thème préfère (positif) ou évite (négatif), selon le champ `mouvement` des fiches. */
  mouvements?: Record<string, number>;
  /** Lignées présentes à chaque séance, si rien ne les écarte ; et celles que cette recette ne propose pas. */
  toujours?: string[];
  jamais?: string[];
  /** Part de la séance donnée à la respiration de la fin. Sans elle, la dose de la fiche. */
  respirer?: number;
  /** Accessoires qui n'ont rien à faire dans une telle séance. */
  sans?: string[];
  /** Muscles que les étirements de la fin favorisent. */
  etire?: string[];
  /** Combien d'exercices peuvent revenir une seconde fois quand une partie n'a plus rien de neuf. */
  reprises?: number;
}
/** Comment une routine alterne d'un jour à l'autre. */
export interface Rythme {
  /** Recette des jours légers. */
  doux: string;
  /** Jours exigeants de suite, en plus de ceux du niveau. */
  enPlus: number;
  /** Thèmes à tour de rôle, quand le type de séance n'en a pas un à lui. */
  tour?: string[];
}

/** Un type de séance : tout ce qui le définit tient dans sa ligne de reglages.json. */
export interface Accent {
  id: string;
  nom: string;
  detail?: string;
  /** Peut être la routine de tous les jours. */
  profil?: boolean;
  /** Son thème fixe ; sans lui, celui du jour dans le `tour` de son rythme. */
  theme?: string;
  recette: string;
  /** Sans rythme, chaque séance se suffit : pas de jour léger. Deux types au même rythme suivent le même programme. */
  rythme?: string;
  /** Contient du cardio, à l'échauffement et à la dose de la recette. Sans lui : aucun, nulle part. */
  cardio?: boolean;
}
export const ACCENTS = reglages.accents as Accent[];
const PAR_ACCENT = new Map(ACCENTS.map((a) => [a.id, a]));
/** Le type de séance d'un identifiant enregistré. Absent ou inconnu : le premier de la liste, la routine par défaut. */
export const accentDe = (id?: string): Accent => PAR_ACCENT.get(id ?? '') ?? ACCENTS[0]!;
export const rythmeDe = (a: Accent) => (reglages.rythmes as Record<string, Rythme | undefined>)[a.rythme ?? ''];

export const niveauDe = (n: number | undefined) => borner(Math.round(n ?? 0), -1, 2);
/** Ce que change le niveau choisi : doses, effort visé, jours exigeants de suite. */
export const NIVEAU = (n: number | undefined) => reglages.niveaux.find((x) => x.id === niveauDe(n))!;
export const RECETTES = reglages.recettes as unknown as Record<string, Recette>;

/** Durée d'un cycle, ou d'une respiration pour une tenue. */
export function dureeCycle(e: Exercice): number {
  const souffle = e.phases[0]?.respiration;
  return e.mode === 'tenue' && souffle ? souffle[0] + souffle[1] : e.phases.reduce((t, p) => t + p.s, 0);
}

/** Une minute de cardio travaille moins un muscle qu'une vraie série de renforcement : elle compte pour moitié. */
export const partMuscle = (e: Exercice) => (estCardio(e) ? 0.5 : 1);

export const jourNumero = (jour: string) => Math.round(Date.parse(`${jour}T00:00:00Z`) / 86_400_000);
export const borner = (x: number, min: number, max: number) => Math.min(max, Math.max(min, x));

/** Générateur pseudo-aléatoire reproductible (mulberry32). */
export function hasard(graine: number): () => number {
  let a = graine >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function empreinte(texte: string): number {
  let h = 2166136261;
  for (const c of texte) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}

const rangs = new Map(animes.map((id, i) => [id, i]));
/** Secondes que le personnage veut pour passer d’un exercice à l’autre, ou du côté droit au gauche du même (`personnage/durees.json`). */
const voulues = (de: string, vers: string): number | undefined => (durees as Record<string, number[]>)[de]?.[rangs.get(vers) ?? -1];

/** Secondes entre deux positions, au plus court : de quoi ordonner une séance sans se relever pour rien. */
export const PASSAGE = (() => {
  const p = Object.keys(reglages.positions) as Position[];
  const d = Object.fromEntries(p.map((a) => [a, Object.fromEntries(p.map((b) => [b, a === b ? 0 : 99]))])) as Record<Position, Record<Position, number>>;
  for (const a of DE_BASE) for (const b of DE_BASE) d[a.position][b.position] = Math.min(d[a.position][b.position], voulues(a.id, b.id) ?? 99);
  return d;
})();

/** Les mêmes, depuis l’accueil si rien ne précède. Une fiche sans mouvement n’a pas de durée : sa position en donne une idée. */
export const enPlace = (de: Exercice | null, vers: Exercice): number =>
  voulues(de?.id ?? 'accueil', vers.id) ?? PASSAGE[de?.position ?? 'tailleur'][vers.position] + 3;
