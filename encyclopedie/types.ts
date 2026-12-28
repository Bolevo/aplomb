// Ce que la page ajoute aux fiches de exercices/ : la documentation d'un exercice, et la bibliographie commune.

/** `encyclopedie/fiches/<id>.json`. Rien de ce qui est déjà dans exercices/ n'est redit ici.
 *
 *  Chaque phrase de `anatomie`, `risques` et `prudence` dit d'où elle vient, par une ou plusieurs marques :
 *  `[cle]`, une source de sources.json ; `[nous]`, notre jugement. Ailleurs, la marque est facultative. */
export interface Fiche {
  /** Autres noms sous lesquels il est connu : anglais, sanskrit, allemand… Servent aussi à la recherche. */
  noms: string[];
  /** Un autre exercice dont la documentation vaut aussi ici, à lire après celle-ci. */
  comme?: string;
  /** Ce qui bouge, ce qui tient, ce qui s'étire, et ce que les études ont mesuré. */
  anatomie: string[];
  /** Les points d'exécution que la voix n'a pas le temps de dire. */
  technique: string[];
  /** Les erreurs courantes, et comment les corriger. */
  erreurs: { quoi: string; corriger: string }[];
  /** Ce que l'exercice charge ou peut irriter. */
  risques: string[];
  /** Quand l'éviter, l'adapter ou demander un avis, pour cet exercice en particulier : le reste est dans precautions.json. */
  prudence: string[];
  /** Sources de type « video » qui montrent le mouvement. */
  videos: string[];
  /** Qui l'a relu, quand, et ce qui en a été dit. Vide tant qu'aucun professionnel ne l'a fait. */
  relu?: { par: string; le: string; note?: string }[];
}

/** `encyclopedie/precautions.json` : ce qui vaut pour plusieurs exercices n'est écrit qu'ici. Mêmes marques. */
export interface Precautions {
  /** Pour tous les exercices. */
  tous: { quoi: string; texte: string }[];
  /** Pour chaque exercice qui sollicite la zone (`sollicite`, exercices/). */
  zones: Record<string, string>;
  /** Pour des exercices qui ont un trait en commun : ceux d'une position, d'une famille, ou de la liste.
      `partie: 'anatomie'` : à lire avec l'anatomie, parce que ce n'est pas une précaution. */
  groupes: { quoi: string; position?: string; famille?: string; ex?: string[]; partie?: 'anatomie'; texte: string }[];
}

/** `encyclopedie/sources.json`, par clé. */
export interface Source {
  /** etude : article ou revue ; institution : organisme de santé, université ; pratique : école, coach, professeur ; video. */
  type: 'etude' | 'institution' | 'pratique' | 'video';
  titre: string;
  /** Auteurs, organisme, ou chaîne. */
  auteur: string;
  annee?: number;
  langue: 'fr' | 'en' | 'de' | 'ja' | 'zh' | 'es';
  url: string;
  /** Ce qui a vraiment été lu : `page` ou article entier, `resume` seulement ; `titre` pour une vidéo dont
   *  seuls le titre, la chaîne et l'existence ont été vérifiés. */
  lu: 'page' | 'resume' | 'titre';
  /** Jour de la dernière vérification du lien. */
  vu: string;
  /** Ce qu'on y trouve, en une ligne : effectif, limites. */
  note?: string;
}
