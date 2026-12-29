# Contrat entre l'app et ses trois modules

L'app (`app/`) tient l'horloge, l'écran, le son et les données de la personne. `exercices/`,
`personnage/` et `audio/` lui fournissent du contenu à travers une interface étroite, et rien d'autre.

**Les types font foi** : ils sont dans `app/src/contrat.ts`, commentés champ par champ, et le
compilateur vérifie que chaque module les respecte (`app/src/modules.ts`, seul endroit où les deux
côtés se rencontrent). Ce document dit ce qu'un type ne peut pas dire. Le fonctionnement de chaque
module est dans son propre mode d'emploi : `exercices/README.md`, `personnage/README.md`,
`audio/LISEZMOI.md`.

## Pour tous

- Un module n'importe rien de `app/`, ni le code d'un autre module. Il peut lire ses données publiées
  (`personnage/liste.json`, `personnage/durees.json`, `exercices/donnees/`).
- Changer l'interface : `contrat.ts`, les deux côtés et ce document, dans la même demande de fusion.
- Une valeur (durée permise, zone, thème, accessoire) est écrite à un seul endroit ; les autres la lisent.
- Rien ne se déduit d'un nom ni du début d'une phrase : ce qui compte a son champ.
- Un identifiant d'exercice (minuscules, tirets, sans accent : `chat-vache`) publié ne change plus
  jamais de sens : l'historique des personnes le contient.
- Textes lus et dits : français, vouvoiement, brefs, concrets, sans encouragement, sans mot dont le
  masculin s'entend.

## `exercices/` : quoi faire

Des fonctions pures : ni écran, ni réseau, ni heure. La même demande donne la même séance.

- **L'historique est la seule mémoire de la progression.** Tout s'en déduit à chaque appel, il n'y a pas
  d'état à part : un jour manqué, une séance coupée ou effacée ne posent donc aucun problème. L'app
  l'écrit, le garde et le donne en entier, du plus ancien au plus récent.
- Toutes les durées d'une séance sont des secondes entières : la musique a un temps par seconde. Un
  effort dure un nombre entier de cycles, ou la longueur de la tenue.
- `composer`, `ajuster`, `remplacer` et `varier` rendent une nouvelle séance et ne touchent pas à
  l'ancienne. `ajuster` ne change rien avant `depuis` ; `varier` rend la même séance quand il n'y a
  rien au-delà.
- `seul(ex, avec)` rend une séance d'un seul exercice, avec les accessoires voulus parmi ceux de sa fiche,
  pour voir et essayer un geste. L'app y ajoute `seule` : tout ce qui écrit (historique, séance en cours,
  séance du jour, fluidité) s'arrête là, et la voix explique tout comme la première fois.
- L'adresse `./#exercice=<identifiant>` ouvre l'app sur cet exercice, même à une première visite et sans
  rien écrire. Un identifiant inconnu ouvre l'app comme d'habitude ; une séance en cours passe avant.
- `paroles` est dit par la voix, `detail` seulement lu, sans son étiquette, que l'app écrit.
- **Un accessoire tenu est toujours annoncé.** `accessoires` a une phrase par accessoire, la seule qui le
  nomme : la position reste vraie sans lui. `accessoiresDe` dit ce qu'on pose, prend ou garde d'une étape
  à la suivante ; « garder » veut dire que Nanou ne le lâche pas. L'app dit « Posez… » avant le nom, le
  reste juste après, même pour un exercice connu, et montre la phrase dans la fiche. « Gardez… » et
  « Posez… » sont dans `app/paroles.json`, une phrase de chaque par accessoire de `MATERIEL`.
- **Le tapis n'est pas un accessoire comme les autres** : son absence restreint, sa présence n'ajoute rien.
  `tapis: false` ne donne que des exercices debout, y compris en remplaçant ou en allongeant ; la séance
  rendue le porte aussi, et l'app dit alors `app.debut.debout` et `app.fin.debout`. Absent, il y a un tapis :
  c'est le cas de toute donnée plus ancienne.
- `programme` annonce des thèmes : le premier est celui que donnerait `composer` avec la même demande.
- **Une demande est un état.** Elle dit les choix tels qu'ils sont, jamais comment on y est arrivé : ni
  « vient de changer », ni « pour une fois ». `accent` est le type voulu aujourd'hui, `routine` celui de
  tous les jours ; le niveau de chaque séance passée est écrit dans la séance. L'ordre des listes ne
  compte pas. La même demande donne toujours la même séance.
- Les routines proposées sont les `ACCENTS` marqués `profil`, dans l'ordre ; la première est celle de la
  bienvenue. L'app n'en nomme aucune.
- Les couleurs des thèmes sont dans l'app (`app/src/themes.css`). Un nouveau thème demande la sienne.

## `personnage/` : le montrer

- **La scène est une fonction du temps.** Elle ne lance pas de boucle, ne lit pas l'heure et ne joue rien
  toute seule : l'app lui donne une pose et demande une image.
- Le tempo vient de `exercices/`, la forme du mouvement de `personnage/` : une position se donne donc
  en phase et avance (0 à 1), jamais en secondes. Un exercice a les mêmes phases, dans le même
  ordre, des deux côtés.
- `Pose.t` est une autre horloge, qui ne saute ni ne recule et s'arrête en pause : le regard, les
  cheveux et Choirzy la suivent.
- `cadrer` donne la taille de l'image et ce que les textes laissent libre ; le corps entier y tient. Cette
  place est décrite dans la feuille de style de l'app (`.place`).
- L'interface se pose sur l'image : le haut et le bas restent calmes (mur uni, sol uni).
- `personnage/liste.json` est la liste des exercices animés, lue sans charger la 3D. Un exercice qui n'y
  est pas n'est jamais proposé.
- `personnage/durees.json` dit les secondes qu'il faut pour passer d'un exercice à un autre, ou d'un côté à
  l'autre. `exercices/` les lit pour laisser le temps de se mettre en place.
- Un exercice inconnu montre une pose neutre, sans erreur. Sans 3D du tout, la séance se fait
  quand même.

## `encyclopedie/` : l'expliquer en détail

Une page à part, `encyclopedie.html`, écrite à chaque construction à partir de `exercices/` et de `personnage/`. L'app
n'en importe rien.

- Adresses : `encyclopedie.html#<id>` ouvre un exercice ; `./#exercice=<id>` ouvre l'app sur lui.
- Elle ajoute ce que les fiches ne disent pas (anatomie, risques, sources) et ne recopie rien de ce qu'elles disent.
- Un exercice publié sans documentation fait échouer un essai, sauf s'il est dans `a-documenter.json`.

## `audio/` : le faire entendre

Des fichiers, quatre index (`voix`, `sons`, `souffles`, `musique`) et les outils qui les refont. La
lecture, le mixage et la pause sont dans l'app.

- **La voix ne dit jamais autre chose que l'écran.** L'index porte le texte de chaque enregistrement ;
  s'il diffère du texte actuel, l'app se tait. Un essai (`audio/tests`) échoue tant qu'un texte publié
  n'a pas sa voix : on refait l'enregistrement dans la même demande de fusion. Une fiche nouvelle
  attend la sienne dans `exercices/donnees/en-attente.json`.
- Clés de la voix : `<exercice>.nom`, `.position`, `.action`, `.conseil.0`…, `.phase.<id>` (si `dire`), et
  `app.<id>` pour les phrases générales, dont les textes sont dans `app/paroles.json`.
- Voix sans blanc au début ni à la fin, environ -19 LUFS. `tete` : durée avant le premier mot, quand une
  inspiration la précède.
- Signaux : attaque nette, l'instant utile est à zéro. `debut`, `fin`, `change`, `cote`, `phase-a` et
  `phase-b`, `depart-3` à `depart-1` (avant l'effort, notes qui montent), `compte-5` à `compte-1` (fin de
  l'effort, notes qui descendent, aucune voix dessus), `tic` à la place d'une note qui manque.
- Souffles : joués au début d'une phase qui porte `souffle`, ou au rythme de `respiration` dans une
  tenue ; jamais sous la voix ni pendant le décompte.
- Musique : soixante temps par minute, calés sur `boucle[0]` ; boucle sans couture à l'intérieur du
  fichier ; environ -26 LUFS, sans basse importante (haut-parleur de téléphone). `couche` nomme ce que
  les réglages coupent d'un bloc. Une couche qui porte `notes` (une fréquence par oreille) n'a pas de
  fichier : l'app la produit, l'octave grave à un quart, à `gain` dB en crête.
- Format : MP3, lu partout, iPhone compris. Environ 45 Mo en tout, téléchargés une fois puis
  gardés. Git garde tous les rendus pour toujours : n'en pousser un qu'une fois retenu.
