// Tout ce qui se déduit de l'historique : ce qui est gagné dans chaque lignée, volume récent, fraîcheur.
// Aucun état n'est conservé : on relit l'historique du plus ancien au plus récent, avec les yeux du niveau choisi aujourd'hui.
// Changer de niveau n'écrit donc rien, et revenir au précédent rend exactement ce qu'on avait.
import { borner, COEUR, jourNumero, LIGNEES, NIVEAU, niveauDe, PAR_ID, partMuscle, REGLAGES, TOUS } from './commun';
import type { Demande, Exercice, SeanceFaite } from './types';

const P = REGLAGES.progression;

/** Où en est la personne dans une lignée. */
export interface Etat {
  /** Ce qui est gagné, vu du niveau d'aujourd'hui : l'exercice et son cran (`degreDe`). */
  degre: number;
  sommet: number; // où l'on en était avant une pause : on y remonte vite
  reussites: number;
  echecs: number;
  dernier: number; // numéro du jour
}

export interface Bilan {
  lignees: Map<string, Etat>;
  /** Fois où chaque lignée a été passée récemment, sans créer d'état de progression. */
  sauts: Map<string, number>;
  /** Par lignée, le rang que la personne a demandé en dernier : « Plus dur », « Plus facile », « Trop facile ». */
  demandes: Map<string, number>;
  /** Par lignée, le rang de son favori le plus dur. */
  favoris: Map<string, number>;
  /** Séries pondérées par muscle sur 7 jours : 1 si principal, 0,5 si secondaire. */
  volume: Record<string, number>;
  /** Idem, mais hier et aujourd'hui seulement. */
  recent: Record<string, number>;
  /** Secondes d'étirement par muscle sur 7 jours. */
  etire: Record<string, number>;
  dernierExercice: Map<string, number>;
  seances: number;
  /** Niveau choisi par la personne. */
  choisi: number;
  /** Le même, corrigé par les ressentis récents : c'est lui qui place les gestes jamais faits. */
  niveau: number;
}

/** Les crans d'un exercice : les trois paliers de sa fiche, puis ceux qui allongent la série quand il n'y a pas plus dur à
 *  proposer (`auDela` de reglages.json). Un degré réunit le rang dans la lignée et le cran, dans l'ordre de difficulté. */
const PALIERS = 3;
const CRANS = PALIERS + P.auDela.pas;
export const degreDe = (rang: number, cran: number) => (rang - 1) * CRANS + cran;
export const rangDe = (degre: number) => Math.floor((degre - 1) / CRANS) + 1;
const cranDe = (degre: number) => ((degre - 1) % CRANS) + 1;
export const palierDe = (degre: number) => Math.min(PALIERS, cranDe(degre));
/** Crans gagnés après le dernier palier : de combien la série s'allonge. */
export const auDela = (degre: number) => Math.max(0, cranDe(degre) - PALIERS);

/** Premier degré proposé pour une lignée jamais pratiquée. */
export function degreInitial(lignee: string, niveau: number): number {
  const exos = LIGNEES.get(lignee)!;
  const accessible = exos.filter((e) => e.niveau <= 2 + niveau);
  const e = accessible.at(-1) ?? exos[0]!;
  return degreDe(e.rang, e.niveau <= 1 + niveau ? 2 : 1);
}

/** Jusqu'où un niveau mène de lui-même dans une lignée : le rang de la variante la plus dure ; 0 si toutes le dépassent.
 *  La pratique ouvre une difficulté de plus à intervalles réguliers, mais jamais les gestes extrêmes à qui n'a pas choisi leur niveau. */
export function plafond(lignee: string, niveau: number, seances = 0): number {
  const max = NIVEAU(niveau).plafond;
  const ouvert = Math.max(max, Math.min(max + Math.floor(seances / P.ouverture.seances), P.ouverture.jusqua));
  return LIGNEES.get(lignee)!.filter((e) => e.niveau <= ouvert).length;
}
/** Combien de séances attend un exercice d'une lignée jamais pratiquée : le répertoire s'ouvre peu à peu, et ne commence pas
 *  par du très difficile. Ceux d'un accessoire s'ouvrent un lot plus tôt : qui l'a sorti s'attend à le voir parmi les choix. */
export const decouverte = (e: Exercice, niveau: number) =>
  Math.max(0, (P.decouverte[e.lot - 1 - (e.materiel.length ? 1 : 0)] ?? 0) - NIVEAU(niveau).avance, 8 * (e.niveau - 2 - niveau));
/** Le rang de la variante la plus dure que la séance peut proposer aujourd'hui : le plafond du niveau, ou plus haut si la
 *  personne l'a demandé. */
export const limite = (b: Bilan, lignee: string) => Math.max(plafond(lignee, b.choisi, b.seances), b.demandes.get(lignee) ?? 0, b.favoris.get(lignee) ?? 0);

/** Ce que la séance propose aujourd'hui dans une lignée, pratiquée ou non : ce qui est gagné, sans dépasser la limite.
 *  0 si toute la lignée la dépasse. */
export function degreDuJour(b: Bilan, lignee: string): number {
  return contenir(b, lignee, b.lignees.get(lignee)?.degre ?? degreInitial(lignee, b.niveau));
}
function contenir(b: Bilan, lignee: string, degre: number): number {
  const max = limite(b, lignee);
  return rangDe(degre) <= max ? degre : max && degreDe(max, PALIERS);
}

interface Fait {
  e: Exercice;
  fait: number;
  duree: number;
  palier: number;
  allege: boolean;
  choisi: boolean;
  compte: boolean; // faux si la séance s'est arrêtée là : ce n'est ni un échec ni un refus
}

/** Regroupe les deux côtés et les reprises d'un même exercice. */
function regrouper(s: SeanceFaite): Fait[] {
  let fin = -1;
  s.etapes.forEach((x, i) => {
    if (x.fait >= P.faitComplet) fin = i;
  });
  const par = new Map<string, Fait>();
  s.etapes.forEach((x, i) => {
    const e = PAR_ID.get(x.ex);
    if (!e) return; // exercice retiré depuis
    const compte = i <= fin;
    if (!compte && x.fait <= 0) return;
    const f = par.get(x.ex);
    if (!f) par.set(x.ex, { e, fait: x.fait, duree: x.duree * x.fait, palier: x.niveau ?? 1, allege: x.variante === 'allege', choisi: x.variante === 'choisi', compte });
    else {
      f.fait = Math.min(f.fait, x.fait);
      f.duree += x.duree * x.fait;
      f.compte &&= compte;
    }
  });
  return [...par.values()];
}

/** Un cran de moins, ou le dernier palier de la variante précédente. */
function descendre(degre: number, n: number): number {
  for (; n > 0 && degre > 1; n--) degre = cranDe(degre) > 1 ? degre - 1 : degreDe(rangDe(degre) - 1, PALIERS);
  return degre;
}

/** Un cran de plus. Après le troisième palier : la variante suivante si la limite le permet, sinon une série plus longue.
 *  `demande` : la personne a dit que c'était trop facile ; elle seule fait passer la limite, d'une variante à la fois. */
function monter(b: Bilan, x: Etat, e: Exercice, n: number, demande: boolean) {
  for (; n > 0; n--) {
    const rang = rangDe(x.degre);
    if (demande && palierDe(x.degre) === PALIERS && rang < LIGNEES.get(e.lignee)!.length) b.demandes.set(e.lignee, Math.max(b.demandes.get(e.lignee) ?? 0, rang + 1));
    if (palierDe(x.degre) < PALIERS) x.degre++;
    else if (rang < limite(b, e.lignee)) x.degre = degreDe(rang + 1, 1);
    else if (COEUR.includes(e.famille) && cranDe(x.degre) < CRANS) x.degre++;
  }
  x.reussites = 0;
}

function appliquerPause(b: Bilan, jours: number) {
  const baisse = P.pauses.reduce((n, p) => (jours >= p.jours ? p.paliers : n), 0);
  if (!baisse) return;
  for (const x of b.lignees.values()) {
    x.degre = descendre(jours >= P.auDela.oubli ? x.degre - auDela(x.degre) : x.degre, baisse);
    x.reussites = x.echecs = 0;
  }
}

export function lire(d: Demande): Bilan {
  const jour = jourNumero(d.jour);
  const niveau = niveauDe(d.niveau);
  const aimes = TOUS.filter((e) => d.favoris.includes(e.id)).sort((x, y) => x.rang - y.rang);
  const b: Bilan = {
    lignees: new Map(), sauts: new Map(), demandes: new Map(), favoris: new Map(aimes.map((e) => [e.lignee, e.rang])), volume: {}, recent: {}, etire: {}, dernierExercice: new Map(), seances: 0, choisi: niveau, niveau,
  };
  let precedent: number | null = null;
  const ressentis: number[] = []; // ceux donnés à ce niveau
  const ordre = [...d.historique].sort((a, b) => a.jour.localeCompare(b.jour) || a.debut - b.debut);

  for (const s of ordre) {
    const j = jourNumero(s.jour);
    if (!Number.isFinite(j) || j > jour) continue; // horloge changée, donnée abîmée
    const faits = regrouper(s);
    if (!faits.some((f) => f.fait > 0)) continue;
    if (precedent !== null) appliquerPause(b, j - precedent);
    precedent = j;
    b.seances++;
    const age = jour - j;
    const auNiveau = niveauDe(s.niveau ?? niveau) === niveau;
    if (auNiveau) ressentis.push(s.ressenti ?? 0);
    // Les toutes premières séances servent à trouver le bon niveau : « facile » y compte plus.
    const vu = { j, age, auNiveau, ressenti: s.ressenti ?? 0, cherche: auNiveau && ressentis.length <= P.calage };

    for (const f of faits) {
      progresser(b, f, vu);
      if (f.fait > 0) b.dernierExercice.set(f.e.id, j);
      if (age < 7) compter(b, f, age);
    }
  }
  if (precedent !== null) appliquerPause(b, jour - precedent);
  const facile = -ressentis.slice(-6).reduce((t, x) => t + x, 0);
  b.niveau = niveauDe(niveau + borner(Math.trunc(facile / 2), -1, 1));
  return b;
}

function progresser(b: Bilan, f: Fait, vu: { j: number; age: number; auNiveau: boolean; ressenti: number; cherche: boolean }) {
  const { e } = f;
  if (f.fait < P.faitPartiel) {
    if (f.compte && vu.age < 30) b.sauts.set(e.lignee, (b.sauts.get(e.lignee) ?? 0) + 1);
    return;
  }
  const joue = degreDe(e.rang, borner(f.palier, 1, PALIERS));
  let x = b.lignees.get(e.lignee);
  if (!x) {
    // Fait pour la première fois à un autre niveau, ou en version allégée : cela ne dit pas où commencer à celui-ci.
    const degre = vu.auNiveau && !f.allege ? joue : degreInitial(e.lignee, b.niveau);
    x = { degre, sommet: degre, reussites: 0, echecs: 0, dernier: vu.j };
    b.lignees.set(e.lignee, x);
  }
  x.dernier = vu.j;
  if (f.allege) return;
  const reussi = f.fait >= P.faitComplet;
  const placer = (degre: number) => {
    x.degre = x.sommet = degre;
    x.reussites = x.echecs = 0;
  };
  if (f.choisi) {
    // La personne a choisi elle-même une variante plus simple ou plus dure : c'est elle qui sait, et la dernière fois compte.
    b.demandes.set(e.lignee, e.rang);
    if (rangDe(x.degre) === e.rang && palierDe(x.degre) === PALIERS && f.palier === PALIERS) monter(b, x, e, 2, false); // déjà au bout, elle en redemande
    else placer(joue);
  } else if (reussi && vu.ressenti !== 1 && joue > x.degre) {
    // Plus dur que prévu, et mené au bout : c'est gagné, dans la limite de ce que ce niveau propose.
    const gagne = contenir(b, e.lignee, joue);
    if (gagne > x.degre) placer(gagne);
  }
  const pause = x.degre < x.sommet;
  // Plus simple ou plus court que ce qui est gagné : le réussir ne dit rien de neuf, mais remet en route après une pause.
  const facile = joue < degreDe(rangDe(x.degre), palierDe(x.degre));
  if (rangDe(x.degre) !== e.rang || (facile && reussi && vu.ressenti !== 1)) {
    if (reussi && pause && facile) monter(b, x, e, 1, false);
    return;
  }
  // Plus l'exercice est difficile pour ce niveau, plus on y reste avant de durcir.
  const requis = Math.max(cranDe(x.degre) >= PALIERS && e.rang >= limite(b, e.lignee) ? P.auDela.reussites : 1,
    P.reussites + P.reussitesParDifficulte * Math.max(0, e.niveau - 1 - b.choisi));
  if (reussi) {
    x.echecs = 0;
    if (vu.ressenti === 1) placer(descendre(x.degre, 1));
    else {
      x.reussites += vu.ressenti === -1 ? requis : 1;
      if (x.reussites >= (pause ? 1 : requis)) monter(b, x, e, vu.cherche && vu.ressenti === -1 ? 2 : 1, vu.ressenti === -1);
    }
  } else if (f.compte) {
    x.reussites = 0;
    if (++x.echecs >= 2) placer(descendre(x.degre, 1));
  }
  x.sommet = Math.max(x.sommet, x.degre);
}

function compter(b: Bilan, f: Fait, age: number) {
  const { e } = f;
  if (e.effort >= 2) {
    const cotes = e.bilateral ? 2 : 1;
    const series = Math.min(3, f.duree / cotes / 35) * partMuscle(e); // une série = environ 35 s d'effort
    const ajouter = (m: string, k: number) => {
      b.volume[m] = (b.volume[m] ?? 0) + series * k;
      if (age <= 1) b.recent[m] = (b.recent[m] ?? 0) + series * k;
    };
    e.muscles.principaux.forEach((m) => ajouter(m, 1));
    e.muscles.secondaires.forEach((m) => ajouter(m, 0.5));
  }
  for (const m of e.etire) b.etire[m] = (b.etire[m] ?? 0) + f.duree / (e.bilateral ? 2 : 1);
}
