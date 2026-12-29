// Interface publique du module (contrat commun, section 1), plus les champs propres aux exercices.

export type Souffle = 'inspire' | 'expire' | null;

/** Un segment du mouvement. `pose` décrit la position atteinte à la FIN de la phase. */
export interface Phase {
  id: string;
  s: number;
  souffle?: Souffle;
  tenue?: boolean;
  dire?: string;
  /** Tenue : rythme du souffle à l'intérieur, [inspire, expire] en secondes. */
  respiration?: [number, number];
  pose?: string;
}

export type Position = 'debout' | 'quatre-pattes' | 'ventre' | 'cote' | 'dos' | 'assis' | 'tailleur';
export type Famille = 'eveil' | 'cardio' | 'centre' | 'bas' | 'haut' | 'dos' | 'souplesse' | 'calme';
export type Cotes = 'aucun' | 'alterne' | 'separes';

export interface Exercice {
  id: string;
  nom: string;
  /** Ordre de production conseillé pour les animations : 1 = indispensable. */
  lot: 1 | 2 | 3;
  style: 'pilates' | 'renfo' | 'yoga' | 'mobilite';
  famille: Famille;
  /** Où le ranger dans la liste (les groupes des `themes` de reglages.json), et partie du corps que comptent les recettes. */
  groupe: string;
  /** Exercices d'une même lignée = même geste, de plus en plus difficile (`rang` 1, 2, 3…). */
  lignee: string;
  rang: number;
  niveau: number; // 1 (accessible) à 5 (exigeant)
  effort: number; // 0 (repos) à 5 (intense), ressenti à la fin de la série : voir « Noter un exercice » dans README.md
  /** Combien il fait monter le souffle : 1 un peu, 2 nettement, 3 beaucoup. */
  cardio?: 1 | 2 | 3;
  /** Position de base d'où l'exercice part et où il revient. */
  position: Position;
  vue: 'profil' | 'face' | 'trois-quarts';
  mode: 'cycles' | 'tenue';
  /** alterne : les deux côtés dans un même cycle (phases -d puis -g) ; separes : une étape par côté. */
  cotes: Cotes;
  bilateral: boolean;
  materiel: string[]; // indispensable
  option: string[]; // ajouté à qui l'a, pour durcir un geste acquis ou pour le confort
  /** Une phrase par accessoire de `materiel` et d'`option`, dite et écrite telle quelle : le prendre, et où le tenir. */
  accessoires?: Record<string, string>;
  /** Sans tapis, un exercice vient s'il se fait debout. `true` : il tient lieu des gestes au sol, et ne vient que là.
   *  `false` : il demande un tapis, quoique debout. */
  sansTapis?: boolean;
  paroles: { position: string; action: string; conseils: string[] };
  /** À lire si on le demande, jamais dit : à quoi il sert, l'erreur à éviter, et comment l'adoucir ou le durcir soi-même. */
  detail: { but: string; eviter: string; plusFacile: string; plusDur: string };
  /** Mise en place : de la position de base à la pose de départ. */
  depart: { pose: string };
  phases: Phase[];
  /** Nombre de cycles (ou de respirations pour une tenue) aux trois paliers, par côté. */
  doses: [number, number, number];
  muscles: { principaux: string[]; secondaires: string[] };
  etire: string[];
  mouvement: string;
  /** Zones à ménager ou qualité particulière demandée : poignets, genoux, impact… */
  sollicite: string[];
}

export interface Etape {
  ex: string;
  cote?: 'G' | 'D';
  prep: number;
  duree: number;
  phases: Phase[];
  bloc: 'eveil' | 'corps' | 'retour';
  /** Palier de l’exercice, de 1 à 3. */
  niveau?: number;
  variante?: string;
  /** Accessoires utilisés pour cette étape. */
  avec?: string[];
  /** Temps fort de la séance : deux ou trois efforts enchaînés, au plus un passage par séance. */
  fort?: boolean;
}

export interface Seance {
  id: string;
  titre: string;
  accent: string;
  /** Recette suivie : celle du type de séance, ou `doux` un jour léger. */
  recette?: string;
  /** Le niveau de la personne, un des NIVEAUX. À recopier dans l'historique. À ne pas confondre avec celui des étapes. */
  niveau?: number;
  /** Son thème, un des THEMES. À recopier dans l'historique. */
  theme?: string;
  minutes: number;
  /** Composée sans tapis : la voix n'en parle pas. */
  tapis?: false;
  etapes: Etape[];
}

export interface EtapeFaite {
  ex: string;
  cote?: 'G' | 'D';
  fait: number; // 0..1
  duree: number;
  /** Palier de l’exercice, de 1 à 3. */
  niveau?: number;
  variante?: string;
}

export interface SeanceFaite {
  id: string;
  jour: string;
  debut: number;
  duree: number;
  compte: boolean;
  accent: string;
  /** Recopié de la séance. Sans lui, `themeDe` déduit ce qui a été travaillé. */
  theme?: string;
  /** Le niveau de la personne ce jour-là, recopié de la séance. Un ressenti ne compte qu'à son niveau. */
  niveau?: number;
  etapes: EtapeFaite[];
  ressenti?: -1 | 0 | 1;
}

export interface Demande {
  jour: string;
  minutes: number;
  accent?: string;
  materiel: string[];
  /** `false` : pas de tapis, seuls les pieds et les mains touchent le sol. Absent : il y en a un. */
  tapis?: boolean;
  exclus: string[];
  favoris: string[];
  /** Un des NIVEAUX, de -1 à 2 ; 0 par défaut. */
  niveau?: number;
  /** La routine du profil, quand `accent` est autre chose demandé pour cette fois ; `accent` par défaut. */
  routine?: string;
  historique: SeanceFaite[];
  graine?: number;
  /** Facultatif : zones à ménager, parmi ZONES. */
  menager?: string[];
}
