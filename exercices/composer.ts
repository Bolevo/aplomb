// Composition d'une séance : quoi, dans quel ordre, combien de temps.
// Les réglages qu'on peut vouloir changer (volumes visés, recettes…) sont dans donnees/reglages.json.
import {
  ACCENTS, accentDe, ACCESSOIRES, accessoiresDe, borner, COEUR, deConfort, dureeCycle, empreinte, enPlace, estCardio, hasard, jourNumero, LIGNEES, MUSCLES, NIVEAU, niveauDe, PAR_ID, PAR_THEME, partDe, partMuscle, PASSAGE,
  RECETTES, REGLAGES, themeDuGroupe, TOUS, type Accent, type Recette,
} from './commun';
import { orienter, pourUneFois, prevu, reperes } from './programme';
import { auDela, type Bilan, decouverte, degreDe, degreDuJour, limite, lire, palierDe, rangDe } from './progression';
import type { Demande, Etape, Exercice, Phase, Position, Seance } from './types';

type Bloc = Etape['bloc'];

/** Un exercice dans la séance, ses deux côtés compris. */
interface Groupe {
  e: Exercice;
  bloc: Bloc;
  palier: number;
  cycles: number;
  avec: string[];
  allege?: boolean;
  /** La personne a demandé cette variante, plus simple ou plus dure. */
  choisi?: boolean;
  /** Nombre de cycles voulu, quand ce n'est pas celui de la fiche. */
  voulu?: number;
  /** Déjà fait assez souvent pour que la voix n'en dise plus que le nom. */
  connu?: boolean;
  /** Où il vient d'habitude dans le corps de séance, de 0 à 1. */
  place?: number;
  /** Fait partie du temps fort : deux ou trois efforts enchaînés sur la même zone. */
  fort?: boolean;
  /** Le dernier du corps de séance : un geste de contrôle, plus doux, avant les étirements. */
  final?: boolean;
  /** Moments déjà commencés ou à ne pas déplacer : on garde les étapes telles quelles. */
  fige?: Etape[];
}

interface Contexte {
  d: Demande;
  bilan: Bilan;
  alea: () => number;
  accessoire: string | null;
  jour: number;
  /** Durée visée, en secondes. */
  cible: number;
  recette: Recette;
  /** Le type de séance contient du cardio, et la personne n'a pas tout écarté. */
  cardio: boolean;
  /** Demandée pour une fois, hors du programme de la routine. */
  uneFois: boolean;
  /** Lignées que le thème du jour fait revenir, le temps d'un cycle. */
  reperes: Set<string>;
  /** Grande zone du corps à l'honneur, si le thème du jour en est une. */
  zone?: string;
  /** Multiplie les doses, selon le niveau. */
  dose: number;
}

const PREP_MOYENNE = 9;

// ───────────── Choisir la bonne variante d'une lignée

/** Un accessoire élargit le choix ; l'absence de tapis le restreint : seuls les pieds et les mains touchent le sol. Ce qui
 *  tient alors lieu des gestes au sol ne vient que là, et ne pèse sur rien quand il y a un tapis. */
const surPlace = (d: Demande, e: Exercice) => (d.tapis === false ? (e.sansTapis ?? e.position === 'debout') : !e.sansTapis);

/** Ce qui est écarté l'est partout : à l'échauffement, dans le corps de séance, et pour qui remplace ou durcit un exercice. */
const possible = (c: Contexte, e: Exercice) =>
  !c.d.exclus.includes(e.id) && surPlace(c.d, e) &&
  (c.cardio || !estCardio(e)) &&
  !e.sollicite.some((z) => c.d.menager?.includes(z)) &&
  e.materiel.every((m) => c.d.materiel.includes(m)) &&
  // Un seul accessoire à manipuler par séance.
  e.materiel.every((m) => deConfort(m) || m === c.accessoire);

interface Variante { e: Exercice; palier: number; allege?: boolean }

/** `pour` : parmi quelles variantes. Le squat sauté est du cardio, le squat avec pause du travail des cuisses : une lignée
 *  offre à chaque partie du corps la variante qui lui revient. */
function varianteDuJour(c: Contexte, lignee: string, pour: (e: Exercice) => boolean = () => true): Variante | null {
  const max = limite(c.bilan, lignee);
  const permises = LIGNEES.get(lignee)!.filter((e) => e.rang <= max && possible(c, e));
  const degre = degreDuJour(c.bilan, lignee);
  const rang = rangDe(degre);
  // Plus dur que ce qui est gagné, seulement si tout ce qui est plus simple a été écarté.
  const exos = permises.filter((x) => x.rang <= Math.max(rang, permises[0]!.rang) && pour(x));
  const e = exos.at(-1);
  if (!e) return null;
  if (!c.bilan.lignees.has(lignee) && decouverte(e, c.bilan.niveau) > c.bilan.seances) return null;
  const palier = e.rang === rang ? palierDe(degre) : e.rang < rang ? 3 : 1;
  // Jour doux : le même geste, dans une version plus tranquille qui ne compte pas dans la progression.
  const permis = c.recette.effort[1]!;
  if (COEUR.includes(e.famille) && e.effort > permis) {
    const calme = exos.filter((x) => x.rang < e.rang && x.effort <= permis).at(-1);
    if (calme) return { e: calme, palier: 2, allege: true };
  }
  return { e, palier };
}

/** Le geste qui réchauffe : du cardio dans les séances qui en ont ; sinon un geste vif, debout, d'éveil ou d'une partie qui va travailler. */
const rechauffe = (c: Contexte, e: Exercice, cardio: boolean) =>
  cardio ? estCardio(e)
    : e.position === 'debout' && horsCardio(e) && e.effort >= 2 && e.mode === 'cycles' && !e.materiel.length && (e.famille === 'eveil' || (COEUR.includes(e.famille) && (c.recette.parts[partDe(e)] ?? 0) > 0));

/** Il se fait dans sa version la plus simple, même quand on en est bien plus loin, et ne compte pas dans la progression. */
const varianteSimple = (cardio: boolean) => (c: Contexte, lignee: string): Variante | null => {
  const e = varianteDuJour(c, lignee, (x) => rechauffe(c, x, cardio)) && LIGNEES.get(lignee)!.find((x) => possible(c, x) && rechauffe(c, x, cardio));
  return e ? { e, palier: 2, allege: true } : null;
};

const connu = (d: Demande, ex: string) => d.historique.filter((s) => s.etapes.some((x) => x.ex === ex && x.fait > 0.5)).length >= REGLAGES.voix.connu;

/** Combien de cycles donner à un exercice. Après une séance exigeante, chaque étirement tient une demi-minute environ,
 *  à tous les niveaux : mieux vaut en faire deux ou trois sur ce qui a travaillé qu'un seul très long, réservé aux jours doux. */
function cyclesPrevus(c: Contexte, e: Exercice, palier: number, bloc: Bloc): number {
  if (bloc === 'eveil') return e.doses[Math.min(2, palier) - 1]!; // les progrès n'allongent pas l'échauffement
  if (c.recette.retour < 0.35) {
    if (e.famille === 'souplesse') return e.doses[0];
    if (e.famille === 'calme') return e.doses[Math.min(2, palier) - 1]!;
  }
  // Un niveau plus haut allonge ce qui demande un effort, pas ce qui est facile.
  let n = e.doses[palier - 1]! * (e.effort >= 3 ? c.dose : Math.min(1, c.dose));
  // Quand il n'y a pas plus dur à proposer, on progresse encore : la série s'allonge peu à peu, sans devenir interminable.
  const degre = degreDuJour(c.bilan, e.lignee);
  const plus = palier === 3 && rangDe(degre) === e.rang ? auDela(degre) : 0;
  n *= 1 + REGLAGES.progression.auDela.part * plus;
  return COEUR.includes(e.famille) ? Math.min(n, serieMax(e)) : n;
}

/** La série la plus longue, en cycles : au-delà, mieux vaut une variante plus dure. Une tenue a sa limite ; ce qui bouge, la
 *  sienne, sauf quand la fiche demande davantage (le cent). */
function serieMax(e: Exercice): number {
  const { tenue, mouvement } = REGLAGES.serie;
  return Math.max(e.doses[2], Math.floor((e.mode === 'tenue' ? tenue : mouvement) / dureeCycle(e)));
}

function groupe(c: Contexte, { e, palier, allege }: Variante, bloc: Bloc): Groupe {
  const avec = [...e.materiel];
  // Accessoire facultatif : une façon de durcir, une fois le geste acquis. Celui de confort, lui, soulage.
  for (const m of e.option) {
    if (!c.d.materiel.includes(m) || avec.includes(m)) continue;
    if (deConfort(m) ? e.famille === 'calme' : m === c.accessoire && palier >= 2 && bloc === 'corps') avec.push(m);
  }
  return { e, bloc, palier, cycles: Math.max(1, Math.round(cyclesPrevus(c, e, palier, bloc))), avec, ...(allege ? { allege } : {}), ...(connu(c.d, e.id) ? { connu: true } : {}) };
}

const cotes = (g: Groupe) => (g.e.bilateral ? 2 : 1);
const effort = (g: Groupe) => (g.fige ? g.fige.reduce((t, x) => t + x.duree, 0) : g.cycles * dureeCycle(g.e) * cotes(g));
const temps = (g: Groupe) => effort(g) + PREP_MOYENNE + (cotes(g) - 1) * 6;

// ───────────── Notes : à quel point un exercice est utile aujourd'hui

interface Cumul { volume: Record<string, number>; etire: Record<string, number> }

function ajouterCumul(k: Cumul, g: Groupe) {
  const s = effort(g) / cotes(g);
  if (g.e.effort >= 2) {
    const series = Math.min(1.5, s / 35) * partMuscle(g.e);
    for (const m of g.e.muscles.principaux) k.volume[m] = (k.volume[m] ?? 0) + series;
    for (const m of g.e.muscles.secondaires) k.volume[m] = (k.volume[m] ?? 0) + series / 2;
  }
  for (const m of g.e.etire) k.etire[m] = (k.etire[m] ?? 0) + s;
}

const manque = (cible: number | undefined, fait: number) => (cible ? borner(1 - fait / cible, -0.5, 1) : 0);

/** De 0 (vu hier) à 1 (pas vu depuis longtemps). Garde de la variété sans changer tout chaque jour. */
function fraicheur(c: Contexte, e: Exercice): number {
  const j = c.bilan.dernierExercice.get(e.id);
  return j === undefined ? 0.8 : borner((c.jour - j) / 4, 0, 1);
}

function gout(c: Contexte, e: Exercice): number {
  const sauts = c.bilan.sauts.get(e.lignee) ?? 0;
  return (c.d.favoris.includes(e.id) ? 1.2 : 0) - Math.min(1.5, sauts * 0.4);
}

/** Ce qui fatigue à force de durer, sans que ce soit le but : l'appui sur les mains, et le dos creusé à plat ventre. */
const CHARGES = [(e: Exercice) => e.sollicite.includes('poignets'), (e: Exercice) => e.position === 'ventre'];

/** Un geste de force exigeant fait hier passe après les autres, sans être interdit ; le cardio, lui, tourne grâce à la
 *  fraîcheur. Une séance demandée pour une fois n'en tient pas compte. */
const lendemain = (c: Contexte, e: Exercice) =>
  !c.uneFois && !estCardio(e) && c.jour - (c.bilan.lignees.get(e.lignee)?.dernier ?? -99) <= 1 ? Math.max(0, e.effort - 3) : 0;

/** À l'intérieur d'une partie du corps : lequel de ses exercices aujourd'hui ?
 *  Les accessoires n'entrent pas dans la note : ils donnent plus de choix, ils ne pèsent pas dessus. */
function noteCoeur(c: Contexte, e: Exercice, k: Cumul, deja: Groupe[]): number {
  const v = REGLAGES.volume as Record<string, number>;
  const besoin = (m: string) => manque(v[m], (c.bilan.volume[m] ?? 0) + (k.volume[m] ?? 0));
  const moyenne = (l: string[]) => (l.length ? l.reduce((t, m) => t + besoin(m), 0) / l.length : 0);
  const fatigue = e.muscles.principaux.reduce((t, m) => t + Math.max(0, (c.bilan.recent[m] ?? 0) - 1), 0);
  const memeGeste = deja.filter((g) => g.e.mouvement === e.mouvement).length;
  const pese = Math.max(0, ...CHARGES.filter((x) => x(e)).map((x) => deja.filter((g) => x(g.e)).length - 1));
  const lieux = new Set(deja.map((g) => g.e.position));
  const nouveau = lieux.size > 0 && !lieux.has(e.position) ? 0.25 + 0.35 * Math.max(0, lieux.size - 2) : 0;
  // Le cardio se choisit pour le souffle et la variété, peu pour les muscles.
  const [muscle, varie] = estCardio(e) ? [0.3, 3] : [1, 1.1];
  // Un jour exigeant l'est à la mesure de la personne, ni trop simple, ni trop dur : l'effort qui ramène la moyenne du jour
  // à celui que vise son niveau. Après trois gestes modérés, c'est un geste soutenu qui manque.
  const { vise } = NIVEAU(c.d.niveau);
  const [min, max] = c.recette.effort as [number, number];
  const voulu = estCardio(e) ? vise : borner(vise + deja.reduce((t, g) => t + (g.bloc === 'corps' && !g.final ? vise - g.e.effort : 0), 0), min, max);
  const juste = max >= 4 ? -0.9 * Math.abs(e.effort - voulu) : 0;
  return (
    muscle * (2.2 * moyenne(e.muscles.principaux) + 0.8 * moyenne(e.muscles.secondaires)) + varie * fraicheur(c, e) + gout(c, e) - 0.25 * fatigue - 0.7 * memeGeste - 0.45 * pese - nouveau - lendemain(c, e) +
    (c.recette.styles?.[e.style] ?? 0) + (c.recette.mouvements?.[e.mouvement] ?? 0) + juste + (c.recette.souffle ?? 0) * (e.cardio ?? 0) + 1.2 * c.alea()
  );
}

function noteEtirement(c: Contexte, e: Exercice, k: Cumul, travailles: Set<string>, autour: Position[]): number {
  const v = REGLAGES.etirement as Record<string, number>;
  const besoins = e.etire.map((m) => manque(v[m], (c.bilan.etire[m] ?? 0) + (k.etire[m] ?? 0)));
  const besoin = besoins.length ? Math.max(...besoins) + besoins.reduce((t, x) => t + x, 0) / besoins.length : 0.3;
  const utile = e.etire.some((m) => travailles.has(m)) ? 1 : 0;
  const lieu = autour.length ? Math.min(...autour.map((p) => PASSAGE[p][e.position])) : 0;
  const theme = e.etire.some((m) => c.recette.etire?.includes(m)) ? 1.5 : 0;
  return 1.3 * besoin + utile + theme + 0.9 * fraicheur(c, e) + gout(c, e) - 0.14 * lieu + 0.7 * c.alea();
}

function noteEveil(c: Contexte, e: Exercice, deja: Groupe[], corps: Groupe[]): number {
  const zones = new Set(corps.flatMap((g) => [...g.e.muscles.principaux, ...g.e.muscles.secondaires]));
  const prepare = [...e.muscles.secondaires, ...e.muscles.principaux, ...e.etire].filter((m) => zones.has(m)).length;
  // Une fois au sol pour s'échauffer, on ne se relève pas pour un geste debout.
  const lieu = e.position === 'debout' && deja.length && !deja.some((g) => g.e.position === 'debout') ? 3
    : e.position === 'debout' || deja.some((g) => g.e.position === e.position) ? 0 : corps.some((g) => g.e.position === e.position) ? 0.4 : 0.8;
  const memeGeste = deja.some((g) => g.e.mouvement === e.mouvement) ? 1 : 0;
  // Un premier geste ample et facile ; ensuite, avant un jour exigeant, on se réchauffe en bougeant.
  const allant = !deja.length ? -0.8 * (e.effort - 1) - (e.effort > 2 ? 5 : 0) : c.recette.effort[1]! >= 4 ? 0.8 * (e.effort - 1) : 0;
  return 0.25 * prepare + fraicheur(c, e) + gout(c, e) + allant - lieu - memeGeste + 0.8 * c.alea();
}

// ───────────── Remplir un bloc

/** Tire le meilleur candidat, répète tant qu'il reste du temps. */
function remplir(c: Contexte, bloc: Bloc, budget: number, dedans: Groupe[], garder: (e: Exercice) => boolean,
  note: (e: Exercice, deja: Groupe[]) => number, max = 99, variante: (c: Contexte, lignee: string) => Variante | null = varianteDuJour): Groupe[] {
  const choisis: Groupe[] = [];
  let reste = budget;
  const pris = new Set(dedans.map((g) => g.e.lignee));
  while (choisis.length < max) {
    let meilleur: Groupe | null = null;
    let top = -Infinity;
    for (const lignee of LIGNEES.keys()) {
      if (pris.has(lignee)) continue;
      const v = variante(c, lignee);
      if (!v || !garder(v.e)) continue;
      const g = groupe(c, v, bloc);
      if (temps(g) > reste + 8) continue;
      const n = note(v.e, choisis);
      if (n > top) [top, meilleur] = [n, g];
    }
    if (!meilleur) break;
    choisis.push(meilleur);
    pris.add(meilleur.e.lignee);
    reste -= temps(meilleur);
  }
  return choisis;
}

/** Une série de plus de ce qui est déjà au programme. `fois` : combien au plus dans la séance. */
function reprendre(gs: Groupe[], bloc: Bloc, reste: number, fois = 4, garder: (e: Exercice) => boolean = () => true): Groupe | undefined {
  const compte = (g: Groupe) => gs.filter((x) => x.e.id === g.e.id).length;
  // Il faut de quoi glisser autre chose entre les deux séries sans changer de position.
  const entoure = (g: Groupe) => gs.filter((x) => x.bloc === bloc && x.e.position === g.e.position && x.e.id !== g.e.id).length >= compte(g);
  const possibles = gs.filter((g) => g.bloc === bloc && !g.fige && g.e.mouvement !== 'respiration' && garder(g.e) && compte(g) < fois && temps(g) <= reste + 8);
  const libres = possibles.some(entoure) || fois < 4 ? possibles.filter(entoure) : possibles;
  const g = libres.sort((a, b) => compte(a) - compte(b) || b.e.effort - a.e.effort)[0];
  return g && { ...g };
}

const horsCardio = (e: Exercice) => !estCardio(e);

const effortMoyen = (gs: Groupe[]) => gs.reduce((t, g) => t + g.e.effort, 0) / gs.length;
const parties = (c: Contexte) => Object.keys(c.recette.parts).filter((p) => c.recette.parts[p]! > 0);
const secondes = (gs: Groupe[], p: string) => gs.reduce((t, g) => t + (g.bloc === 'corps' && partDe(g.e) === p ? temps(g) : 0), 0);

/** Parmi les zones que cette séance promet de toucher toutes, celle de cette partie, s'il y en a une. */
const zonePromise = (c: Contexte, p: string): string | undefined => {
  const { complete } = c.recette;
  if (Array.isArray(complete)) return complete.find((zone) => zone.includes(p))?.[0];
  const theme = themeDuGroupe(p);
  return complete && PAR_THEME.get(theme)?.zone ? theme : undefined;
};
/** Est-ce que la zone de cette partie attend encore son exercice ? */
const attend = (c: Contexte, p: string, deja: Groupe[]) => {
  const zone = zonePromise(c, p);
  return !!zone && !deja.some((g) => g.bloc === 'corps' && zonePromise(c, partDe(g.e)) === zone);
};

const dureeEveil = (c: Contexte) => Math.max(35, c.cible * c.recette.eveil);
/** Secondes d'un geste de cardio, mise en place comprise. */
const GESTE = 50;

/** Combien de gestes de cardio le corps de séance attend encore, s'il lui reste `budget` secondes. Le cardio ne dispute pas sa
 *  place aux parties du corps, et ni le thème ni les goûts ne changent sa dose : celle de la recette, échauffement compris. */
function cardioDu(c: Contexte, budget: number, deja: Groupe[]): number {
  if (!c.cardio) return 0;
  const travail = deja.filter((g) => g.bloc !== 'retour');
  const total = (gs: Groupe[]) => gs.reduce((t, g) => t + temps(g), 0);
  // L'échauffement se compose après le corps : son geste de cardio est déjà compté.
  const [eveil, geste] = travail.some((g) => g.bloc === 'eveil') ? [0, 0] : [dureeEveil(c), GESTE];
  const dose = (c.recette.cardio ?? 0) * (budget + total(travail) + eveil);
  return Math.max(0, Math.round((dose - geste - total(travail.filter((g) => estCardio(g.e)))) / GESTE));
}

/** Ce que pèse une partie dans la recette, cardio compris. */
const poidsDe = (c: Contexte, p: string) => {
  const part = c.recette.cardio ?? 0;
  return p === 'cardio' ? (part / (1 - part)) * Object.values(c.recette.parts).reduce((t, x) => t + x, 0) : (c.recette.parts[p] ?? 0);
};

/** Dans quel ordre servir les parties du corps : la plus en retard sur sa part d'abord.
 *  La part vient du thème, corrigée par la semaine passée et par un peu de hasard. Les accessoires n'y changent rien. */
function priorites(c: Contexte, deja: Groupe[]): string[] {
  const v = REGLAGES.volume as Record<string, number>;
  const note = (p: string) => {
    const m = MUSCLES[p] ?? [];
    const besoin = m.length ? m.reduce((t, x) => t + manque(v[x], c.bilan.volume[x] ?? 0), 0) / m.length : 0.3;
    const recent = m.length ? m.reduce((t, x) => t + (c.bilan.recent[x] ?? 0), 0) / m.length : 0;
    const favoris = c.d.favoris.length ? TOUS.filter((e) => COEUR.includes(e.famille) && partDe(e) === p && surPlace(c.d, e)) : [];
    const aime = favoris.length ? favoris.filter((e) => c.d.favoris.includes(e.id)).length / favoris.length : 0;
    const part = c.recette.parts[p]! * borner(1 + 0.6 * besoin - 0.3 * recent, 0.4, 1.6) * (1 + 0.5 * aime);
    // Les zones qui attendent d'abord ; le thème prend ensuite le reste.
    return (part * (0.6 + 0.8 * c.alea())) / (secondes(deja, p) + 30) + (attend(c, p, deja) ? 100 : 0) * part;
  };
  return parties(c).map((p) => [p, note(p)] as const).sort((a, b) => b[1] - a[1]).map(([p]) => p);
}

/** Debout et les grands muscles d'abord, le centre ensuite ; une recette peut avoir son ordre à elle.
 *  Un peu de hasard, pour que l'ordre varie d'un jour à l'autre. */
const PLACES = REGLAGES.places as Record<string, number>;
const placePart = (c: Contexte, p: string) => c.recette.places?.[p] ?? PLACES[p] ?? 0.5;
const placeDe = (c: Contexte, e: Exercice) => placePart(c, partDe(e)) + 0.4 * (c.alea() - 0.5);

/** Un répertoire stable donne des repères, un peu de neuf garde l'envie : deux gestes inconnus par séance au plus.
 *  Ce qui tient lieu d'un geste au sol n'en est pas un : sans tapis, il faut bien remplacer d'un coup tout ce qui manque. */
const tropNeuf = (c: Contexte, e: Exercice, deja: Groupe[]) => {
  const { neufs, libres } = REGLAGES.progression.nouveaute;
  const neuf = (x: Exercice) => !x.sansTapis && !c.bilan.lignees.has(x.lignee);
  return !c.uneFois && c.bilan.seances >= libres && neuf(e) && deja.filter((g) => g.bloc === 'corps' && neuf(g.e)).length >= neufs;
};

function choisirCorps(c: Contexte, budget: number, dedans: Groupe[], max = 99): Groupe[] {
  const { recette } = c;
  const k: Cumul = { volume: {}, etire: {} };
  dedans.forEach((g) => ajouterCumul(k, g));
  const choisis: Groupe[] = [];
  const [min, haut] = recette.effort as [number, number];
  let reste = budget;
  let reprises = recette.reprises ?? 0;
  // Dans le corps de séance, le cardio fait nettement monter le souffle.
  const convient = (e: Exercice, p: string) => !recette.jamais?.includes(e.lignee) && COEUR.includes(e.famille) && partDe(e) === p && e.effort >= min && e.effort <= haut && (p !== 'cardio' || (e.cardio ?? 0) >= 2);
  /** Le meilleur exercice de cette partie du corps, s'il en reste un qui remplit la condition. */
  const servir = (p: string, tous: Groupe[], garder: (e: Exercice) => boolean, note = (e: Exercice) => noteCoeur(c, e, k, tous)) =>
    remplir(c, 'corps', reste, tous, (e) => convient(e, p) && garder(e), note, 1, (_, l) => varianteDuJour(c, l, (e) => partDe(e) === p))[0];
  const ajouter = (g: Groupe) => {
    choisis.push(g);
    ajouterCumul(k, g);
    reste -= temps(g);
  };
  // Un jour exigeant, on réserve d'abord de quoi finir en douceur, et de quoi commencer debout sans forcer quand les jambes
  // travaillent : sinon, il faudrait passer au sol en attendant d'avoir chaud, puis se relever.
  if (haut >= 4 && !dedans.length) {
    const doux = Math.max(min, Math.min(3, NIVEAU(c.d.niveau).vise));
    const reserver = (ps: string[], garder: (e: Exercice) => boolean, note: (e: Exercice) => number, plus: Partial<Groupe>) => {
      for (const p of ps) {
        const v = servir(p, choisis, (e) => garder(e) && !tropNeuf(c, e, choisis), note);
        if (!v) continue;
        // Ni l'un ni l'autre n'est là pour durer : la dose du deuxième palier au plus. Mais ce qui commence debout ne vient
        // guère qu'ici, et n'avancerait jamais : le troisième palier y est permis quand il mène à la variante suivante.
        const mene = !plus.final && rangDe(degreDuJour(c.bilan, v.e.lignee)) === v.e.rang && v.e.rang < limite(c.bilan, v.e.lignee);
        const g = { ...groupe(c, { ...v, palier: Math.min(mene ? 3 : 2, v.palier) }, 'corps'), ...plus };
        ajouter(g);
        return g;
      }
    };
    const ordre = priorites(c, []);
    reserver(ordre.filter((p) => placePart(c, p) >= REGLAGES.tempsFort.finir), (e) => e.effort <= doux, (e) => noteCoeur(c, e, k, []) - 0.5 * e.effort, { place: 1, final: true });
    const debout = ordre.filter((p) => placePart(c, p) < 0.5);
    let t = dureeEveil(c);
    for (let n = 0; recette.parts.cuisses && (!n || (n < 2 && attente(t, c.cible) < 1)); n++) {
      const g = reserver(debout, (e) => e.effort <= (n ? 4 : 3) && !vif(e) && e.position === 'debout', (e) => noteCoeur(c, e, k, choisis), { place: 0 });
      if (!g) break;
      t += temps(g);
    }
  }
  // Puis la dose de cardio. Un geste au moins se sent vraiment : aussi soutenu que l'effort que vise le niveau, jusqu'à 4.
  const soutenu = (e: Exercice) => (e.cardio ?? 0) >= 3 || e.effort >= Math.min(4, Math.round(NIVEAU(c.d.niveau).vise));
  while (choisis.length < max && cardioDu(c, reste, [...dedans, ...choisis])) {
    const tous = [...dedans, ...choisis];
    const senti = tous.some((x) => x.bloc === 'corps' && estCardio(x.e) && soutenu(x.e));
    let g: Groupe | undefined = senti ? undefined : servir('cardio', tous, (e) => soutenu(e) && !tropNeuf(c, e, tous));
    g ??= servir('cardio', tous, (e) => !tropNeuf(c, e, tous));
    if (!g && reprises > 0 && (g = reprendre(tous, 'corps', reste, 2, estCardio))) reprises--;
    g ??= servir('cardio', tous, () => true) ?? reprendre(tous, 'corps', reste, 4, estCardio);
    if (!g) break;
    ajouter({ ...g, place: placeDe(c, g.e) });
  }
  // Quelques lignées ne manquent jamais plus de tant de jours dans la routine.
  if (!dedans.length && !c.uneFois) for (const [lignee, jours] of Object.entries(REGLAGES.assidus)) {
    if (c.jour - (c.bilan.lignees.get(lignee)?.dernier ?? -99) < jours) continue;
    let g: Groupe | undefined;
    for (const p of parties(c)) g ??= servir(p, choisis, (e) => e.lignee === lignee);
    if (g) ajouter({ ...g, place: placeDe(c, g.e) });
  }
  // Les repères du thème ensuite, sans leur laisser plus de la moitié du temps, ni celui d'une zone qui attend.
  const enAttente = (gs: Groupe[]) => new Set(parties(c).filter((p) => attend(c, p, gs)).map((p) => zonePromise(c, p))).size;
  if (!dedans.length) for (const lignee of c.reperes) {
    if (reste < budget / 2) break;
    const [g] = remplir(c, 'corps', reste, choisis, (e) => e.lignee === lignee && !tropNeuf(c, e, choisis), () => 0, 1, (_, l) => varianteDuJour(c, l, horsCardio));
    if (!g || reste - temps(g) < 45 * enAttente([...choisis, g])) continue;
    ajouter({ ...g, place: placeDe(c, g.e) });
  }
  const enchaine = haut >= 4 && tempsFortPossible(c);
  while (choisis.length < max) {
    const tous = [...dedans, ...choisis];
    const ordre = priorites(c, tous);
    // Dans une séance longue, chaque repère a droit à une seconde série, une fois toutes les zones servies.
    let g = c.cible >= REGLAGES.progression.cycle.deuxSeries && !ordre.some((p) => attend(c, p, tous))
      ? reprendre(tous, 'corps', reste, 2, (e) => c.reperes.has(e.lignee)) : undefined;
    // Tant que rien ne peut faire un temps fort, on cherche de quoi enchaîner avec un effort déjà choisi.
    if (!g && enchaine && choisis.length > 1 && !ordre.some((p) => attend(c, p, tous)) && !tous.some((x) => x.fort)) {
      const duJour = (p: string) => themeDuGroupe(p) === c.zone;
      const trouve = trouverTempsFort(c, tous);
      const seuil = effortMoyen(tous.filter((x) => x.bloc === 'corps'));
      const appuis = tous.filter((x) => x.bloc === 'corps' && !x.final);
      const enchainer = (p: string, marge: number) =>
        servir(p, tous, (e) => !tropNeuf(c, e, tous) && appuis.some((x) => enchainables(x.e, e) && x.e.effort + e.effort >= 2 * (seuil - marge)));
      // Dans la zone du jour de préférence, ailleurs sinon.
      if (!trouve.some((x) => duJour(partDe(x.e)))) for (const p of ordre.filter(duJour)) g ??= enchainer(p, 0.3);
      if (!trouve.length) for (const p of ordre) g ??= enchainer(p, 0);
    }
    if (!g) for (const p of ordre) {
      g = servir(p, tous, (e) => !tropNeuf(c, e, tous));
      // Le thème n'a plus rien de neuf ici : mieux vaut un second tour que glisser vers autre chose.
      if (!g && reprises > 0 && (g = reprendre(tous, 'corps', reste, 2, (e) => partDe(e) === p))) reprises--;
      if (g) break;
    }
    g ??= reprendre(tous, 'corps', reste, 4, horsCardio);
    for (const p of ordre) g ??= servir(p, tous, () => true);
    g ??= reprendre(tous, 'corps', reste);
    if (!g && !tous.some((x) => x.bloc === 'corps')) [g] = remplir(c, 'corps', reste, tous, (e) => COEUR.includes(e.famille) && e.effort <= haut, (e) => noteCoeur(c, e, k, tous), 1);
    if (!g) break;
    ajouter({ ...g, place: placeDe(c, g.e) });
  }
  return choisis;
}

/** Une séance de calme respire longtemps : il faut plusieurs minutes de souffle lent pour en sentir l'effet. Au-delà de
 *  `souffle.max`, le temps va aux étirements qui précèdent. */
function souffler(c: Contexte, g: Groupe): Groupe {
  const cycles = Math.round(Math.min((c.recette.respirer ?? 0) * c.cible, REGLAGES.souffle.max) / dureeCycle(g.e));
  return cycles > g.cycles ? { ...g, cycles, voulu: cycles } : g;
}

function choisirRetour(c: Contexte, budget: number, dedans: Groupe[], doux: boolean): Groupe[] {
  const fin = remplir(c, 'retour', 90, dedans, (e) => e.famille === 'calme' && e.mouvement === 'respiration',
    (e) => fraicheur(c, e) + gout(c, e) + 0.6 * c.alea(), 1).map((g) => souffler(c, g));
  const travailles = new Set(dedans.filter((g) => g.bloc === 'corps').flatMap((g) => g.e.muscles.principaux));
  const k: Cumul = { volume: {}, etire: {} };
  dedans.forEach((g) => ajouterCumul(k, g));
  const etirements: Groupe[] = [];
  let reste = budget - fin.reduce((t, g) => t + temps(g), 0);
  // La séance finit au sol dès qu'elle y passe : on s'étire là où l'on est.
  const lieux = dedans.filter((g) => g.bloc === 'corps').map((g) => g.e.position);
  const sol = lieux.filter((p) => p !== 'debout');
  while (true) {
    const autour = etirements.length ? etirements.map((g) => g.e.position) : sol.length ? sol : lieux;
    const calme = doux || etirements.length > 0;
    const [g] = remplir(c, 'retour', reste, [...dedans, ...etirements, ...fin],
      (e) => e.famille === 'souplesse' || (calme && e.famille === 'calme' && e.mouvement !== 'respiration'),
      (e) => noteEtirement(c, e, k, travailles, autour) - (e.famille === 'calme' ? 0.5 : 0), 1);
    if (!g) {
      const encore = reprendre(etirements, 'retour', reste);
      if (!encore) break;
      etirements.push(encore);
      reste -= temps(encore);
      continue;
    }
    etirements.push(g);
    ajouterCumul(k, g);
    reste -= temps(g);
  }
  return [...etirements, ...fin];
}

/** Dans un temps fort, rien que des gestes déjà pratiqués, puisqu'on y met de l'intensité. Au tout début, ils sont tous nouveaux. */
const pratique = (c: Contexte, e: Exercice) => c.bilan.seances < 3 || c.bilan.lignees.has(e.lignee);

/** Rien à chercher si la personne n'a encore pratiqué aucun enchaînement parmi ce qui peut venir ici : sa première séance sans
 *  tapis, par exemple. */
function tempsFortPossible(c: Contexte): boolean {
  const l = [...LIGNEES.keys()].flatMap((x) => varianteDuJour(c, x)?.e ?? []).filter((e) => COEUR.includes(e.famille) && (estCardio(e) ? c.cardio : !!c.recette.parts[partDe(e)]) && pratique(c, e));
  return l.some((a, i) => l.some((b, j) => j > i && enchainables(a, b)));
}

/** Le temps fort : deux ou trois efforts de suite sur la même zone, sans changer de position. C'est lui que l'on sent. */
function trouverTempsFort(c: Contexte, gs: Groupe[]): Groupe[] {
  const { zones, longueur, prudent } = REGLAGES.tempsFort;
  const n = c.d.niveau === -1 || c.bilan.seances < prudent ? longueur - 1 : longueur;
  const corps = gs.filter((g) => g.bloc === 'corps');
  const moyen = effortMoyen(corps);
  let choix: Groupe[] = [];
  let top = -Infinity;
  for (const zone of zones) for (const lieu of new Set(corps.map((g) => g.e.position))) {
    const bons: Groupe[] = [];
    // La séance commence debout : il faut alors de quoi monter avant le temps fort.
    const max = lieu === 'debout' ? Math.min(n, corps.filter((g) => g.e.position === lieu).length - 1) : n;
    const possibles = corps.filter((g) => !g.fige && !g.final && zone.includes(partDe(g.e)) && g.e.position === lieu && g.e.effort >= 3 && pratique(c, g.e));
    for (const g of possibles.sort((a, b) => b.e.effort - a.e.effort)) {
      const poignets = bons.filter((x) => x.e.sollicite.includes('poignets')).length;
      if (bons.length < max && !bons.some((x) => x.e.id === g.e.id) && !(poignets >= 2 && g.e.sollicite.includes('poignets'))) bons.push(g);
    }
    // Il se détache du reste, ou il n'y en a pas. Dans la zone du jour, l'enchaînement suffit à le faire sentir.
    const auTheme = !!c.zone && themeDuGroupe(zone.at(-1)!) === c.zone;
    const seuil = auTheme ? moyen - 0.3 : moyen;
    while (bons.length > 2 && effortMoyen(bons) < seuil) bons.pop();
    if (bons.length < 2 || effortMoyen(bons) < seuil) continue;
    // La zone du jour d'abord.
    const part = Math.max(...zone.map((p) => poidsDe(c, p)));
    const style = bons.reduce((t, g) => t + (c.recette.styles?.[g.e.style] ?? 0), 0) / bons.length;
    const note = 0.5 * bons.reduce((t, g) => t + g.e.effort - 2.5, 0) + 1.5 * part + style + (auTheme ? 10 : 0) + 2 * c.alea();
    if (note > top) [top, choix] = [note, bons];
  }
  return choix;
}

function marquerTempsFort(c: Contexte, gs: Groupe[]): Groupe[] {
  if (c.recette.effort[1]! < 4 || gs.some((g) => g.fort)) return gs;
  const choix = trouverTempsFort(c, gs);
  return gs.map((g) => (choix.includes(g) ? { ...g, fort: true } : g));
}

/** Deux efforts qui peuvent s'enchaîner : même zone, même position. */
const enchainables = (a: Exercice, b: Exercice) =>
  a.effort >= 3 && b.effort >= 3 && a.position === b.position && REGLAGES.tempsFort.zones.some((z) => z.includes(partDe(a)) && z.includes(partDe(b)));

// ───────────── Ordonner : peu de changements de posture, effort en cloche, muscles alternés

/** Effort souhaité au fil du corps de séance (x de 0 à 1), par rapport à la moyenne du jour : il monte jusqu'au temps
 *  fort, puis redescend, car on se souvient mieux d'une séance qui finit en pente douce. */
const SOMMET = REGLAGES.tempsFort.place;
const courbe = (x: number) => (x < SOMMET ? -0.8 + (1.6 * x) / SOMMET : 0.8 - (1.8 * (x - SOMMET)) / (1 - SOMMET));

const vif = (e: Exercice) => e.effort >= 5 || e.sollicite.includes('impact');

/** L'effort permis dépend du temps écoulé. Le corps est chaud après `part` de la séance, `max` secondes au plus : pas de saut
 *  ni d'effort extrême avant. Un effort soutenu (4) attend la part `soutenu` de ce temps ; d'ici là, rien que du modéré.
 *  `froid` est le prix d'une minute d'avance : assez pour que tout autre ordre soit préféré, quand il en existe un. */
const CHAUFFE = REGLAGES.chauffe;
const attente = (passe: number, total: number) => passe / Math.min(CHAUFFE.max, CHAUFFE.part * total);

/** Ce que l'ordre regarde d'un exercice, préparé une fois : une longue séance essaie des dizaines de milliers d'ordres. */
interface Trait { g: Groupe; lieu: Position; outil: string; muscles: string[]; effort: number; charges: boolean[]; souffle: boolean; bloc: Bloc; id: string; place: number; fort: boolean; final: boolean; attend: number; temps: number }
const traits = new WeakMap<Groupe, Trait>();
function trait(g: Groupe): Trait {
  let t = traits.get(g);
  if (!t) {
    t = {
      g, lieu: g.e.position, outil: g.avec.filter((m) => !deConfort(m)).join(), muscles: g.e.muscles.principaux,
      effort: g.e.effort, charges: CHARGES.map((x) => x(g.e)), souffle: (g.e.cardio ?? 0) >= 2 && g.e.effort >= 4, bloc: g.bloc, id: g.e.id,
      place: g.fort ? SOMMET : (g.place ?? PLACES[partDe(g.e)] ?? 0.5), fort: !!g.fort, final: !!g.final,
      attend: vif(g.e) ? 1 : g.e.effort >= 4 ? CHAUFFE.soutenu : 0, temps: temps(g),
    };
    traits.set(g, t);
  }
  return t;
}

/** Ce qui ne dépend pas de l'ordre : combien d'exercices dans le corps de séance, leur effort moyen, et quand on est chaud. */
function ensemble(ts: Trait[]) {
  const corps = ts.filter((g) => g.bloc === 'corps');
  return {
    corps: corps.length,
    moyenne: corps.length ? corps.reduce((t, g) => t + g.effort, 0) / corps.length : 3,
    chaud: Math.min(CHAUFFE.max, CHAUFFE.part * ts.reduce((t, g) => t + g.temps, 0)),
  };
}

/** Rien n'y est jamais retiré : passé `max`, l'ordre est déjà perdu et le compte s'arrête là. */
function cout(ts: Trait[], { corps, moyenne, chaud }: ReturnType<typeof ensemble>, max = Infinity): number {
  let t = 0;
  let avant: Position = 'debout';
  let outil = '';
  const quittees: Position[] = [];
  let forts = 0;
  const suites = CHARGES.map(() => 0);
  let passe = 0;
  let ic = 0;
  for (let i = 0; i < ts.length && t < max; i++) {
    const g = ts[i]!;
    const prec = i > 0 ? ts[i - 1]! : null;
    if (g.lieu !== avant) {
      quittees.push(avant);
      t += 8 + 2 * PASSAGE[avant][g.lieu] + (quittees.includes(g.lieu) ? 12 : 0) + (g.lieu === 'debout' ? (g.bloc === 'corps' ? 110 : 20) : 0);
      avant = g.lieu;
    }
    if (g.outil !== outil) t += 30; // on sort l'accessoire une fois, et on le garde
    outil = g.outil;
    if (prec?.id === g.id) t += 60;
    if (g.bloc === 'corps') {
      const x = corps > 1 ? ic / (corps - 1) : 0.5;
      t += 1.5 * (g.effort - moyenne - courbe(x)) ** 2 + 12 * Math.abs(x - g.place);
      // Les premiers exercices prolongent l'échauffement.
      if (passe < g.attend * chaud) t += (CHAUFFE.froid * (g.attend * chaud - passe)) / 60;
      // Ni attaquer ni finir par le plus dur.
      if (ic === 0) t += 12 * Math.max(0, g.effort - Math.max(3, moyenne));
      if (g.final && ic < corps - 1) t += 40;
      if (ic >= corps - 2) t += 8 * Math.max(0, g.effort - moyenne + 0.4);
      if (g.fort && (ic === 0 || (ic === corps - 1))) t += 40; // ni tout au début, ni tout à la fin
      ic++;
      const enchaine = g.fort && !!prec?.fort;
      if (g.fort && !enchaine && forts++ > 0) t += 40; // le temps fort est d'un seul tenant
      if (enchaine) t += 2 * Math.max(0, prec!.effort - g.effort);
      else if (prec?.bloc === 'corps') {
        for (const m of g.muscles) if (prec.muscles.includes(m)) t += 6;
        if (g.souffle && prec.souffle) t += 5; // on reprend son souffle en changeant de travail
      }
    } else if (g.bloc === 'eveil') t += prec ? 3 * Math.max(0, prec.effort - g.effort) : 5 * g.effort + (g.effort > 2 ? 60 : 0); // on commence en douceur
    else if (prec?.bloc === 'retour') t += 2 * Math.max(0, g.effort - prec.effort);
    // Au-delà de deux minutes de suite sur les mains ou à plat ventre, chaque seconde compte.
    for (let x = 0; x < suites.length; x++) {
      const avantLui = suites[x]!;
      suites[x] = g.charges[x] ? avantLui + g.temps : 0;
      t += REGLAGES.suite.prix * Math.max(0, suites[x]! - Math.max(REGLAGES.suite.s, avantLui));
    }
    passe += g.temps;
  }
  return t;
}

/** Améliore l'ordre par petits déplacements (un bloc d'exercices voisins, déplacé ou retourné). */
function ordonner(gs: Groupe[]): Groupe[] {
  const rangBloc = { eveil: 0, corps: 1, retour: 2 };
  let ordre = gs.map(trait).sort((a, b) => rangBloc[a.bloc] - rangBloc[b.bloc]);
  const debut = ordre.findIndex(({ g }) => !g.fige);
  if (debut < 0) return ordre.map(({ g }) => g);
  const fin = ordre.at(-1)!.bloc === 'retour' ? ordre.length - 1 : ordre.length; // la respiration finale ne bouge pas
  const valable = (o: Trait[]) => o.every((g, i) => i === 0 || rangBloc[o[i - 1]!.bloc] <= rangBloc[g.bloc]);
  const tous = ensemble(ordre);
  let actuel = cout(ordre, tous);
  const tester = (i: number, l: number, j: number, envers: boolean) => {
    const bout = ordre.slice(i, i + l);
    const sans = [...ordre.slice(0, i), ...ordre.slice(i + l)];
    const o = [...sans.slice(0, j), ...(envers ? bout.reverse() : bout), ...sans.slice(j)];
    if (!valable(o)) return false;
    const n = cout(o, tous, actuel - 0.01);
    if (n >= actuel - 0.01) return false;
    [ordre, actuel] = [o, n];
    return true;
  };
  for (let passe = 0; passe < 6; passe++) {
    let mieux = false;
    for (let l = 1; l <= 3; l++) {
      for (let i = debut; i + l <= fin; i++) {
        const bloc = ordre[i]!.bloc;
        for (let j = debut; j <= fin - l; j++) {
          if (ordre[j]!.bloc !== bloc) continue;
          if (j !== i && tester(i, l, j, false)) mieux = true;
          else if (l > 1 && tester(i, l, j, true)) mieux = true;
        }
      }
    }
    if (!mieux) break;
  }
  return ordre.map(({ g }) => g);
}

// ───────────── Passer des groupes aux étapes

/** Durée d'une phrase dite, un peu large (mesuré sur les 578 premières : 0,4 s + 15 signes par seconde, à 0,3 s près). */
const parole = (t: string) => REGLAGES.voix.attaque + t.length / REGLAGES.voix.signesParSeconde;

/** Une seconde de plus que le geste du personnage : il part après le signal, et il est en place un peu avant l’effort. */
const gestes = (de: Exercice | null, vers: Exercice) => Math.ceil(enPlace(de, vers) + 1);

/** Ce qu’un groupe tient, et les secondes pour prendre ou poser des accessoires. */
const tenu = (g: Groupe) => ({ ex: g.e.id, avec: g.avec });
const manier = (ms: string[]) => ms.reduce((t, m) => t + REGLAGES.materiel.find((x) => x.id === m)!.s, 0);

/** Temps de placement : changer de posture, écouter la consigne, souffler un peu après un gros effort. */
function placement(g: Groupe, avant: Groupe | null): number {
  const { poser, prendre, garder } = accessoiresDe(tenu(g), avant ? tenu(avant) : undefined);
  const bouger = gestes(avant?.e ?? null, g.e) + manier([...poser, ...prendre]);
  // Le nom, les accessoires, la position les premières fois, le côté ; puis les trois notes du départ, que la voix ne couvre pas.
  const voix = parole(g.e.nom) + (g.connu ? 0 : parole(g.e.paroles.position)) + (g.e.bilateral ? 1.2 : 0) + REGLAGES.voix.depart
    + prendre.reduce((t, m) => t + parole(g.e.accessoires![m]!), 0) + (poser.length + garder.length) * REGLAGES.voix.accessoire
    + (g.bloc === 'retour' && avant && avant.bloc !== 'retour' ? REGLAGES.voix.transition : 0); // « On ralentit… »
  // Le temps fort s'enchaîne, puis on souffle.
  const repos = !avant || (avant.fort && g.fort) ? 0 : avant.fort ? 6 : avant.e.effort >= 4 ? 3 : 0;
  return Math.max(bouger, Math.round(voix)) + repos;
}

const changerCote = (g: Groupe) => Math.max(5, gestes(g.e, g.e) + manier(accessoiresDe(tenu(g), tenu(g)).prendre));

function phasesDe(e: Exercice, cycles: number): Phase[] {
  return e.mode === 'tenue' ? [{ ...e.phases[0]!, s: cycles * dureeCycle(e) }] : e.phases;
}

function etapesDe(g: Groupe, avant: Groupe | null): Etape[] {
  if (g.fige) return g.fige;
  const base = {
    ex: g.e.id, duree: g.cycles * dureeCycle(g.e), phases: phasesDe(g.e, g.cycles), bloc: g.bloc, niveau: g.palier,
    ...(g.avec.length ? { avec: g.avec } : {}),
    ...(g.allege ? { variante: 'allege' } : g.choisi ? { variante: 'choisi' } : {}), ...(g.fort ? { fort: true } : {}),
  };
  const prep = placement(g, avant);
  return g.e.bilateral ? [{ ...base, cote: 'D', prep }, { ...base, cote: 'G', prep: changerCote(g) }] : [{ ...base, prep }];
}

const etapes = (gs: Groupe[]) => gs.flatMap((g, i) => etapesDe(g, gs[i - 1] ?? null));
export const dureeTotale = (es: Etape[]) => es.reduce((t, x) => t + x.prep + x.duree, 0);

/** Ajoute ou retire des répétitions, un peu partout, jusqu'à tomber sur la durée demandée. */
function caler(c: Contexte, gs: Groupe[], cible: number): Groupe[] {
  const out = gs.map((g) => ({ ...g }));
  const prevu = (g: Groupe) => g.voulu ?? cyclesPrevus(c, g.e, g.palier, g.bloc);
  const bornes = (g: Groupe): [number, number] => {
    const n = prevu(g);
    const large = g.bloc === 'retour' ? 1.7 : 1.3;
    const max = g.bloc === 'corps' && COEUR.includes(g.e.famille) ? Math.max(n, serieMax(g.e)) : Infinity;
    return [Math.max(g.e.famille === 'calme' ? 3 : 2, Math.floor(n * 0.75)), Math.min(max, Math.ceil(n * large))];
  };
  for (let tour = 0; tour < 200; tour++) {
    const ecart = cible - dureeTotale(etapes(out));
    let choix: Groupe | null = null;
    let gain = Math.abs(ecart) - 0.5;
    const sens = Math.sign(ecart);
    let priorite = Infinity;
    for (const g of out) {
      if (g.fige) continue;
      const [min, max] = bornes(g);
      const n = g.cycles + sens;
      if (n < min || n > max) continue;
      const pas = dureeCycle(g.e) * cotes(g);
      const apres = Math.abs(ecart - sens * pas);
      if (apres >= Math.abs(ecart)) continue;
      // On répartit : d'abord là où l'on s'est le moins écarté de la dose prévue.
      const p = Math.abs(n / prevu(g) - 1) - (g.e.famille === 'calme' ? 0.25 : 0);
      if (p < priorite - 1e-9) [priorite, choix, gain] = [p, g, apres];
    }
    if (!choix || gain < 0) break;
    choix.cycles += sens;
  }
  return out;
}

// ───────────── Séance

function grainePar(d: Demande): number {
  if (d.graine !== undefined) return d.graine;
  const deja = d.historique.filter((s) => s.jour === d.jour).length;
  return empreinte(`${d.jour}|${accentDe(d.accent).id}|${deja}`);
}

function contexte(d: Demande, accent: Accent, recette: string, theme: string | undefined, bilan: Bilan, graine: number): Contexte {
  const alea = hasard(graine);
  const r = orienter(RECETTES[recette]!, accent, theme);
  const dispo = ACCESSOIRES.filter((m) => d.materiel.includes(m) && !r.sans?.includes(m));
  // Un seul par séance : l'un ou l'autre, au hasard. Il élargit le choix, sans obligation de s'en servir.
  const accessoire = dispo[Math.floor(alea() * dispo.length)] ?? null;
  const niveau = NIVEAU(d.niveau);
  const c: Contexte = {
    d, bilan, alea, accessoire, cardio: !!accent.cardio, uneFois: pourUneFois(accent, d),
    jour: jourNumero(d.jour), cible: d.minutes * 60, dose: niveau.dose, reperes: new Set(),
    ...(PAR_THEME.get(theme ?? '')?.zone ? { zone: theme } : {}),
    recette: { ...r, effort: [r.effort[0]!, Math.min(r.effort[1]!, niveau.effortMax)] },
  };
  c.cardio &&= TOUS.some((e) => estCardio(e) && possible(c, e));
  c.reperes = r.toujours ? new Set(r.toujours) : reperes(d, accent, theme, (lignee) => {
    const v = varianteDuJour(c, lignee, horsCardio);
    return v && { e: v.e, acquis: v.palier === 3 && v.e.rang >= limite(bilan, lignee) };
  });
  return c;
}

/** Secondes gardées à l'échauffement pour le geste qui réchauffe, mise en place comprise. */
const RECHAUFFER = 54;

/** Ce groupe est seul à tenir une promesse de la séance : du cardio dans son bloc, ou une zone à toucher. */
function seulPour(c: Contexte, g: Groupe, gs: Groupe[]): boolean {
  const autres = gs.filter((x) => x !== g && x.bloc === g.bloc);
  if (estCardio(g.e)) return !autres.some((x) => estCardio(x.e));
  const zone = zonePromise(c, partDe(g.e));
  return g.bloc === 'corps' && !!zone && !autres.some((x) => zonePromise(c, partDe(x.e)) === zone);
}

function assembler(c: Contexte): Groupe[] {
  const doux = c.recette.retour > 0.35;
  const fort = c.recette.effort[1]! >= 4;
  const sRetour = Math.max(55, c.cible * c.recette.retour);
  const sEveil = dureeEveil(c);
  const corps = marquerTempsFort(c, choisirCorps(c, c.cible - sRetour - sEveil, []));
  // On part debout, et on y reste si la suite commence debout : descendre au sol une fois, pas trois.
  const debout = corps.some((g) => g.e.position === 'debout');
  const pasTrop = (e: Exercice) => e.effort <= (fort ? 3 : 2);
  const echauffer = (ici: boolean) => {
    const gs: Groupe[] = [];
    const chercher = (garde: number, garder: (e: Exercice) => boolean, max = 99, variante = varianteDuJour) =>
      gs.push(...remplir(c, 'eveil', sEveil - garde - gs.reduce((t, g) => t + temps(g), 0), [...corps, ...gs],
        (e) => pasTrop(e) && garder(e), (e, deja) => noteEveil(c, e, [...gs, ...deja], corps), max, variante));
    const ample = (e: Exercice) => e.famille === 'eveil' && (!ici || e.position === 'debout');
    // Un geste réchauffe, un seul ; les autres, avant lui, préparent les articulations. Une séance calme sans cardio s'en passe.
    if (c.cardio || !doux) {
      chercher(RECHAUFFER, ample);
      const avant = gs.length;
      if (c.cardio) chercher(0, () => true, 1, varianteSimple(true));
      if (gs.length === avant && !doux) chercher(0, () => true, 1, varianteSimple(false));
    }
    chercher(0, ample);
    return gs;
  };
  let eveil = echauffer(debout);
  if (!eveil.length && debout) eveil = echauffer(false);
  const pris = [...eveil, ...corps];
  const reste = c.cible - pris.reduce((t, g) => t + temps(g), 0);
  const retour = choisirRetour(c, Math.max(sRetour, reste), pris, doux);
  // Plus rien pour s'échauffer ou s'étirer (tout est écarté) : le corps de séance prend le temps laissé libre.
  const vide = reste - retour.reduce((t, g) => t + temps(g), 0);
  const gs = [...eveil, ...corps, ...(vide > 60 ? choisirCorps(c, vide, pris) : []), ...retour];
  // Sortir un accessoire pour un seul exercice n'en vaut pas la peine.
  const usages = gs.filter((g) => c.accessoire && g.avec.includes(c.accessoire));
  if (new Set(usages.map((g) => g.e.id)).size === 1 && !usages[0]!.e.materiel.length) {
    return gs.map((g) => (usages.includes(g) ? { ...g, avec: [] } : g));
  }
  return gs;
}

/** Un temps fort réduit à un seul exercice, ou coupé en deux par l'ordre retenu, n'en est plus un. */
function garderTempsFort(gs: Groupe[]): Groupe[] {
  const n = gs.filter((g) => g.fort).length;
  const debut = gs.findIndex((g) => g.fort);
  return n > 1 && gs.slice(debut, debut + n).every((g) => g.fort) ? gs : gs.map((g) => (g.fort && !g.fige ? { ...g, fort: false } : g));
}

/** Corrige les écarts trop grands pour être absorbés par les répétitions. */
function ajusterAuTemps(c: Contexte, gs: Groupe[]): Groupe[] {
  const { cible } = c;
  let ordre = caler(c, ordonner(gs), cible);
  for (let essai = 0; essai < 8; essai++) {
    const ecart = cible - dureeTotale(etapes(ordre));
    if (Math.abs(ecart) <= 8) break;
    if (ecart > 0) {
      const plus = choisirCorps(c, ecart + 25, ordre, 1);
      if (!plus.length) break;
      ordre = caler(c, ordonner([...ordre, ...plus]), cible);
    } else {
      // On retire ce dont l'absence rapproche le plus de la durée visée, sans vider un bloc ni bâcler la fin.
      const nb = (b: Bloc) => ordre.filter((g) => g.bloc === b).length;
      const possibles = ordre.filter((g, i) => !g.fige && !g.fort && !g.final && !(i === 0 && g.bloc === 'eveil') && i < ordre.length - 1 && nb(g.bloc) > (g.bloc === 'corps' ? 1 : 2));
      const libres = possibles.filter((g) => !seulPour(c, g, ordre));
      const retirables = libres.length ? libres : possibles;
      if (!retirables.length) break;
      const g = retirables.sort((a, b) => Math.abs(temps(a) + ecart) - Math.abs(temps(b) + ecart))[0]!;
      ordre = caler(c, ordonner(ordre.filter((x) => x !== g)), cible);
    }
  }
  return garderTempsFort(ordre);
}

export function composer(d: Demande): Seance {
  const accent = accentDe(d.accent);
  const graine = grainePar(d);
  const bilan = lire(d);
  const { recette, theme } = prevu(d);
  const minutes = borner(d.minutes, REGLAGES.duree.min, REGLAGES.duree.max);
  const c = contexte({ ...d, minutes }, accent, recette, theme, bilan, graine);
  const gs = ajusterAuTemps(c, assembler(c));
  return { id: `${d.jour}-${graine.toString(36)}`, titre: PAR_THEME.get(theme)!.nom, accent: accent.id, recette, theme, niveau: niveauDe(d.niveau), minutes: d.minutes, ...(d.tapis === false ? { tapis: false } : {}), etapes: etapes(gs) };
}

/** Une séance d'un seul exercice, pour voir et essayer un geste : consigne entière, dose du premier palier.
 *  `avec` : les accessoires voulus parmi ceux de sa fiche ; l'indispensable y est toujours. Ne se range pas dans l'historique. */
export function seul(ex: string, avec: string[] = []): Seance {
  const e = PAR_ID.get(ex)!;
  const g: Groupe = { e, bloc: 'corps', palier: 1, cycles: e.doses[0], avec: [...e.materiel, ...e.option.filter((m) => avec.includes(m) && !e.materiel.includes(m))] };
  const xs = etapesDe(g, null);
  return { id: `seul-${ex}`, titre: e.nom, accent: ACCENTS[0]!.id, minutes: Math.ceil(dureeTotale(xs) / 60), etapes: xs };
}

// ───────────── Modifier une séance en cours

/** Retrouve les groupes d'une séance. `figees` : nombre d'étapes à garder telles quelles. */
function regrouper(s: Seance, figees: number, d: Demande): Groupe[] {
  const gs: Groupe[] = [];
  let i = 0;
  while (i < s.etapes.length) {
    const x = s.etapes[i]!;
    const e = PAR_ID.get(x.ex);
    const suite = s.etapes[i + 1];
    const paire = x.cote === 'D' && suite?.ex === x.ex && suite.cote === 'G';
    const es = paire ? [x, suite!] : [x];
    if (e) {
      const g: Groupe = { e, bloc: x.bloc, palier: x.niveau ?? 1, cycles: Math.round(x.duree / dureeCycle(e)), avec: x.avec ?? [], ...(x.variante === 'allege' ? { allege: true } : x.variante === 'choisi' ? { choisi: true } : {}), ...(connu(d, e.id) ? { connu: true } : {}), ...(x.fort ? { fort: true } : {}) };
      // Un exercice commencé d'un côté se termine de l'autre.
      if (i < figees || (e.bilateral && !paire)) g.fige = es;
      gs.push(g);
    }
    i += es.length;
  }
  return gs;
}

/** Une séance gardée d'avant une mise à jour peut porter une recette qui n'existe plus. */
const recetteDe = (s: Seance) => (RECETTES[s.recette ?? ''] ? s.recette! : accentDe(s.accent).recette);

export function ajuster(s: Seance, minutes: number, depuis: number, d: Demande): Seance {
  const c = contexte({ ...d, minutes }, accentDe(s.accent), recetteDe(s), s.theme, lire(d), empreinte(`${s.id}|${minutes}|${depuis}`));
  let gs = regrouper(s, depuis, d);
  const { cible } = c;
  c.accessoire = gs.flatMap((g) => g.avec).find((m) => !deConfort(m)) ?? c.accessoire;
  // Le souffle de la fin garde sa part de la séance.
  gs = gs.map((g) => (!g.fige && g.bloc === 'retour' && g.e.mouvement === 'respiration' ? souffler(c, { ...g, cycles: Math.min(g.cycles, g.e.doses[2]) }) : g));
  // Plus court : on retire d'abord les reprises, puis ce qui est le moins central.
  const duree = () => gs.reduce((t, g, i) => t + dureeTotale(etapesDe(g, gs[i - 1] ?? null)), 0);
  while (duree() > cible * 1.12) {
    const libres = gs.filter((g, i) => !g.fige && i < gs.length - 1);
    if (!libres.length) break;
    const nb = (b: Bloc) => gs.filter((g) => g.bloc === b).length;
    const poids = (g: Groupe) =>
      (gs.filter((x) => x.e.id === g.e.id).length > 1 ? -5 : 0) + (g.bloc === 'corps' ? Math.min(2, poidsDe(c, partDe(g.e))) : 0.9) +
      (g.bloc !== 'corps' && nb(g.bloc) <= 2 ? 2 : 0) + (g.bloc === 'corps' && nb('corps') <= 1 ? 3 : 0) + (seulPour(c, g, gs) ? 1 : 0) + (g.fort ? 1 : 0) + gs.indexOf(g) * -0.01;
    const moins = libres.sort((a, b) => poids(a) - poids(b))[0]!;
    gs = gs.filter((g) => g !== moins);
  }
  // Plus long : on complète le corps, et un étirement de plus si l'ajout est important.
  const ajout = cible - duree();
  if (ajout > 45) {
    const corps = choisirCorps(c, ajout * (ajout > 240 ? 0.8 : 1), gs);
    gs = [...gs, ...corps];
    const reste = cible - duree();
    if (ajout > 240 && reste > 45) {
      const k: Cumul = { volume: {}, etire: {} };
      gs.forEach((g) => ajouterCumul(k, g));
      gs.push(...remplir(c, 'retour', reste, gs, (e) => e.famille === 'souplesse', (e) => noteEtirement(c, e, k, new Set(), ['dos'])));
    }
    // La respiration finale reste à la fin.
    const fin = gs.findIndex((g) => !g.fige && g.e.mouvement === 'respiration' && g.bloc === 'retour');
    if (fin >= 0) gs.push(...gs.splice(fin, 1));
  }
  return { ...s, minutes, etapes: etapes(ajusterAuTemps(c, gs)) };
}

function substituer(s: Seance, index: number, d: Demande, choisir: (c: Contexte, g: Groupe, gs: Groupe[]) => Groupe | null): Seance {
  const gs = regrouper(s, 0, d);
  let vu = 0;
  const rang = gs.findIndex((g) => (vu += g.fige?.length ?? cotes(g)) > index);
  const vise = gs[rang];
  if (!vise) return s;
  const c = contexte(d, accentDe(s.accent), recetteDe(s), s.theme, lire(d), empreinte(`${s.id}|${index}|${vise.e.id}`));
  c.accessoire = gs.flatMap((g) => g.avec).find((m) => !deConfort(m)) ?? null;
  const autre = choisir(c, vise, gs);
  if (!autre) return s;
  // Même durée que l'ancien, à une répétition près. Seules les étapes touchées changent. Un geste plus léger, ou d'une autre
  // position, sort du temps fort.
  const jumeaux = gs.map((g, i) => (i === rang || (i > rang && g.e.id === vise.e.id) ? { ...autre, fort: g.fort && enchainables(vise.e, autre.e) } : null));
  const out: Etape[] = [];
  let k = 0;
  gs.forEach((g, i) => {
    const n = g.fige?.length ?? cotes(g);
    const avant = i > 0 ? (jumeaux[i - 1] ?? gs[i - 1]!) : null;
    const neuf = jumeaux[i];
    if (neuf) out.push(...etapesDe(neuf, avant));
    else {
      const es = s.etapes.slice(k, k + n);
      if (jumeaux[i - 1]) es[0] = { ...es[0]!, prep: placement(g, avant) };
      out.push(...es);
    }
    k += n;
  });
  return { ...s, etapes: out };
}

function memeDuree(g: Groupe, s: number): Groupe {
  const n = g.e.doses[g.palier - 1]!;
  const voulu = Math.round(s / (dureeCycle(g.e) * cotes(g)));
  return { ...g, cycles: borner(voulu, Math.max(2, Math.floor(n * 0.6)), Math.ceil(n * 1.6)) };
}

export function remplacer(s: Seance, index: number, d: Demande): Seance {
  return substituer(s, index, d, (c, vise, gs) => {
    const duree = effort(vise);
    const pris = new Set(gs.map((g) => g.e.lignee));
    // À l'échauffement, ce qui réchauffe se remplace par ce qui réchauffe. Partout, du cardio par du cardio : la dose reste.
    const vif = vise.bloc === 'eveil' && vise.e.famille !== 'eveil';
    const cardio = estCardio(vise.e);
    const variante = vif ? varianteSimple(cardio) : varianteDuJour;
    let top = -Infinity;
    let meilleur: Groupe | null = null;
    for (const lignee of LIGNEES.keys()) {
      if (pris.has(lignee)) continue;
      const v = variante(c, lignee);
      if (!v) continue;
      const final = vise.e.mouvement === 'respiration';
      if (final !== (v.e.mouvement === 'respiration' && v.e.famille === 'calme') && vise.bloc === 'retour') continue;
      const memeBloc = vise.bloc === 'corps' ? COEUR.includes(v.e.famille)
        : vif ? v.e.effort <= 3 : vise.bloc === 'eveil' ? v.e.famille === 'eveil' : v.e.famille === 'souplesse' || v.e.famille === 'calme';
      if (!memeBloc) continue;
      const g = memeDuree(groupe(c, v, vise.bloc), duree);
      const commun = v.e.muscles.principaux.filter((m) => vise.e.muscles.principaux.includes(m)).length +
        v.e.etire.filter((m) => vise.e.etire.includes(m)).length;
      const note = 1.2 * commun + (v.e.famille === vise.e.famille ? 1.5 : 0) - 0.15 * PASSAGE[vise.e.position][v.e.position] -
        0.4 * Math.abs(v.e.effort - vise.e.effort) - Math.abs(effort(g) - duree) / 15 + fraicheur(c, v.e) + gout(c, v.e) + 0.6 * c.alea() - (estCardio(v.e) === cardio ? 0 : 5);
      if (note > top) [top, meilleur] = [note, g];
    }
    return meilleur;
  });
}

/** Le même geste, en plus simple (-1) ou plus dur (+1). Rend la séance inchangée s'il n'y a rien au-delà. */
export function varier(s: Seance, index: number, sens: -1 | 1, d: Demande): Seance {
  return substituer(s, index, d, (c, vise) => {
    // Un geste allégé, à l'échauffement ou un jour doux, est en deçà de ce qui est gagné : tant qu'il y reste, le changer ne
    // dit rien de là où en est la personne.
    const gagne = degreDuJour(c.bilan, vise.e.lignee);
    const choisi = (g: Groupe): Groupe => (g.allege || (vise.allege && degreDe(g.e.rang, g.palier) <= gagne) ? { ...g, allege: true, choisi: false } : { ...g, choisi: true });
    // Pas de saut ni d'effort extrême avant d'avoir chaud.
    const exos = LIGNEES.get(vise.e.lignee)!.filter((e) => possible(c, e) && (vise.bloc !== 'eveil' || !vif(e)));
    const autre = sens > 0 ? exos.find((e) => e.rang > vise.e.rang) : exos.filter((e) => e.rang < vise.e.rang).at(-1);
    if (autre) return choisi(memeDuree(groupe(c, { e: autre, palier: sens > 0 ? 1 : 2 }, vise.bloc), effort(vise)));
    // Même geste, autre dose : celle du palier voisin ou, au bout de la lignée, un tiers en moins ou en
    // plus. Plus facile n'est jamais plus long, plus dur jamais plus court.
    const palier = borner(vise.palier + sens, 1, 3);
    const auBout = palier === vise.palier;
    const [court, , long] = vise.e.doses;
    const voisin = auBout ? { ...vise, allege: sens < 0 } : groupe(c, { e: vise.e, palier }, vise.bloc);
    const dose = auBout ? vise.cycles * (sens > 0 ? 4 / 3 : 2 / 3) : voisin.cycles;
    const cycles = sens > 0 ? Math.min(2 * long!, Math.max(vise.cycles + 1, Math.round(dose))) : Math.max(Math.ceil(court! / 2), Math.min(vise.cycles - 1, Math.round(dose)));
    if ((cycles - vise.cycles) * sens <= 0) return null;
    return choisi({ ...voisin, cycles, fige: undefined });
  });
}

/** Pour les statistiques : où en est chaque lignée déjà pratiquée, de 0 à 1. */
export function parcours(d: Demande): { lignee: string; ex: string; avancee: number }[] {
  return [...lire(d).lignees].map(([lignee, x]) => {
    const exos = LIGNEES.get(lignee)!;
    const rang = rangDe(x.degre);
    return { lignee, ex: exos[rang - 1]!.id, avancee: (rang - 1 + palierDe(x.degre) / 3) / exos.length };
  });
}
