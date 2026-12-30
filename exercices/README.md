# Exercices

Les exercices, et la logique qui compose les séances. Aucun lien avec l'app : on fait évoluer l'un sans toucher à l'autre.

| Fichier | Rôle |
|---|---|
| `donnees/exercices.json` | Les fiches. **La seule source** : on corrige et on ajoute ici |
| `donnees/en-attente.json` | Fiches écrites et vérifiées qui attendent leur mouvement ou leur voix. L'app ne les voit pas |
| `donnees/reglages.json` | Niveaux, thèmes, types de routine, volumes visés, recettes de séance, progression, accessoires, zones à ménager, durées permises |
| `types.ts` | Le sens de chaque champ |
| `index.ts` | Ce que l'app importe |
| `programme.ts` | Le thème de chaque jour, déduit de l'historique |
| `composer.ts` | Choisir, ordonner, caler sur la durée ; remplacer, varier, allonger ou raccourcir ; un exercice seul |
| `progression.ts` | Ce qui se déduit de l'historique |
| `SOURCES.md` | Pourquoi ces choix : la pratique des coachs, et la recherche |

## Comment une séance se compose

1. **Thème du jour.** Voir « Le programme », plus bas. Il penche la recette de la routine vers lui (`orienter`).
2. **Parts.** La recette donne une part de temps à chaque partie du corps (`parts` : cuisses, dos, ventre…). Une recette `complete` sert d'abord une fois chaque zone promise : les grandes zones des thèmes (jambes, haut du corps, abdos), ou celles qu'elle nomme, comme « Haut du corps » (bras et épaules, dos, abdos). Puis la partie la plus en retard sur sa part passe d'abord, un peu plus tôt si la semaine l'a négligée, un peu plus tard si elle a travaillé hier. Le cardio n'est pas une partie du corps : voir « Le cardio », plus bas.
3. **Exercice.** Dans la partie choisie, chaque exercice reçoit une note : l'effort qui ramène la moyenne du jour à celui que vise le niveau (`vise`), muscles en retard, pas vu récemment, favori ou souvent passé, et un peu de hasard. Un geste exigeant fait hier passe après les autres, sans être interdit. Passé les trois premières séances, deux gestes jamais faits au plus. Trois places sont prises d'avance : un geste de contrôle, plus doux, pour la fin ; un ou deux gestes debout, modérés, pour commencer, si les jambes travaillent (à la dose du deuxième palier, sauf quand le troisième mène à la variante suivante : ces lignées ne viennent guère que là) ; et dans la routine, ce qui ne doit pas manquer plus de quelques jours (`assidus` : le gainage latéral, tous les trois jours). À partir de vingt minutes, chaque repère du thème a une seconde série (`cycle.deuxSeries`).
4. **Temps fort** (`tempsFort`, `fort: true` sur les étapes). Un jour exigeant, deux ou trois efforts déjà connus, dans la zone du jour de préférence et dans la même position, s'enchaînent sans pause ajoutée ; puis on souffle six secondes de plus. Si rien ne se détache du reste, ou si rien ne peut le précéder, il n'y en a pas (rare en 15 minutes, fréquent en 5). Si la personne n'a encore pratiqué aucun enchaînement possible, comme à sa première séance sans tapis, on n'en cherche pas : les parts décident seules.
5. **Ordre.** Échauffement debout, d'un geste ample à un geste vif. Les progrès n'allongent pas ses gestes : il en garde trois en quinze minutes. Le dernier réchauffe : un geste de cardio, un seul, dans les séances qui en ont ; sinon un geste vif des parties qui vont travailler, comme un squat ou une fente, dans sa version la plus simple. Les premiers exercices le prolongent (`chauffe`) : le corps est chaud après un peu plus du quart de la séance, soit quatre minutes sur quinze et six au plus ; sauts et efforts notés 5 attendent ce moment, ceux notés 4 un peu plus de la moitié. Puis debout et grands muscles, ensuite le sol, le centre vers la fin, les étirements là où l'on est. L'effort monte jusqu'au temps fort puis redescend, les muscles alternent autour de lui, la place de chacun varie d'un jour à l'autre. Au-delà de deux minutes de suite sur les mains ou à plat ventre, autre chose s'intercale (`suite`). Une recette peut avoir son propre ordre (`places`) : le Pilates finit par le dos.
   Après l'effort, deux ou trois étirements d'une demi-minute sur ce qui a travaillé ; les longs sont pour les jours doux.
6. **Mise en place.** Avant chaque exercice, le temps dont le personnage a besoin pour y venir sans se presser (`personnage/durees.json`), plus une seconde ; davantage si la voix a plus à dire, si l’on prend ou pose un accessoire (`materiel[].s`), ou pour souffler après un gros effort.
7. **Durée.** On ajuste les répétitions pour tomber sur la durée demandée, à quelques secondes près. Une tenue ne dépasse jamais 56 secondes, un mouvement une minute, sauf si sa fiche demande davantage (`serie`).

Une recette peut aussi préférer ou éviter des gestes (`mouvements`, d'après le champ `mouvement` des fiches : « Dos » évite les enroulements), nommer les lignées qui y sont toujours ou jamais (`toujours`, `jamais`), favoriser certains étirements (`etire`) et donner une part de la séance au souffle de la fin (`respirer`, pour « Calme », cinq minutes au plus : `souffle`).

**Le thème commande, les accessoires suivent.** Les parts sont décidées sans regarder les accessoires, puis ceux-ci ajoutent des exercices au choix dans chaque partie, ou durcissent un geste acquis. Cocher « Poids légers » ne met donc jamais de bras dans une séance de souplesse. Un seul accessoire par séance, le coussin mis à part. On le sort une fois, si possible, et les exercices qui s'en servent se suivent. Seule exception : sans rien, « Bras et épaules » manque d'exercices et se complète avec le dos.

**Sans tapis, tout se fait debout.** `tapis: false` dans la demande : seuls les pieds et les mains touchent le sol. Le thème, les parts, les doses et la progression ne changent pas ; seul le choix se réduit (`surPlace`, dans `composer.ts`). Trente fiches portent `sansTapis: true` : elles tiennent lieu, debout, des abdos, des étirements et du souffle final qui se font d'ordinaire au sol, et **ne viennent que là**. Avec un tapis, elles n'existent pas pour le compositeur, même en favori : aucune séance ne change. `sansTapis: false` est l'inverse, un exercice debout qui demande un tapis. `tests/tapis.test.ts` vérifie les deux côtés.

La même demande donne toujours la même séance, quel que soit l'ordre des listes : rouvrir l'app ne change rien.

## Le cardio

**Il n'est que là où le nom de la séance le dit** : « Complet avec cardio » et « Cardio ». Trois réglages, et rien d'autre dans le code :

- `accents[].cardio` : ce type de séance en veut. Sans ce champ, aucun geste de cardio nulle part : ni à l'échauffement, ni en remplaçant ou en durcissant un exercice. « Complet avec cardio » et « Complet sans cardio » sont la même ligne, à ce champ près : même recette, même rythme, même programme.
- `recettes.*.cardio` : la dose, en part du temps de l'échauffement et du corps de séance, au geste le plus proche. Elle ne dépend ni du thème du jour, ni du niveau, ni des goûts. Dans « Complet », de 12 à 14 % de la séance dès quinze minutes : un geste à l'échauffement, puis un ou deux qui font nettement monter le souffle, dont un au moins aussi soutenu que ce que vise le niveau. En cinq minutes, celui de l'échauffement suffit. Un jour léger n'a pas de dose : une marche active à l'échauffement, rien ensuite.
- `groupe` de la fiche : est du cardio ce que la liste range sous Cardio, et rien d'autre (`estCardio`). Tous les sauts en sont.

Une lignée peut mener du renforcement au cardio : squat, squat avec pause, squat sauté. Elle offre alors à chaque partie la variante qui lui revient.

## Qui l'emporte

Du plus fort au plus faible, sans exception :

1. ce que la personne écarte : `exclus`, puis `menager` ;
2. l'absence de tapis ;
3. le type de séance : son cardio ou non, les parties du corps de sa recette, les accessoires qu'elle refuse (`sans`) ;
4. les accessoires qu'elle a : ils ouvrent des choix, ils n'orientent rien ;
5. le thème du jour, puis les muscles en retard ;
6. ses goûts (`favoris`), la fraîcheur, un peu de hasard.

Tout écarter d'un genre revient à ne pas le demander : « Complet avec cardio » sans aucun cardio permis donne exactement « Complet sans cardio ». `tests/choix.test.ts` vérifie ces règles sur des centaines de combinaisons.

## Les thèmes

Une seule liste, `themes` dans `reglages.json`, pour le programme, les types de séance, la liste d'exercices et les couleurs de l'app : Force et callisthénie, Jambes et fessiers, Haut du corps, Abdos, Pilates, Cardio, Mobilité et souplesse.

- `groupes` : les groupes d'exercices rangés sous ce thème. Chaque fiche a un `groupe`, donc **un seul thème** (`themeDeExercice`). Force et Pilates n'en ont pas : ce sont des façons de travailler tout le corps, donc des thèmes de séance seulement.
- `zone` : une des trois grandes zones que toute séance complète touche.
- `parts`, `autres`, `styles`, `mouvements`, `etire`, `places` : comment ce thème penche une séance.
- Un type de séance (`accents`) porte un `theme` fixe, sauf les deux Complet et Muscles et abdos, où il change chaque jour.

Les identifiants des thèmes sont dans l'historique : ne pas les changer. Ajouter un thème, c'est ajouter une entrée ici, une couleur dans l'app et, s'il doit revenir dans la routine, son nom dans `tour`.

## Le programme

Dans « Complet », chaque séance reste complète et un thème y prend environ la moitié du travail. Rien à régler, rien de stocké : tout se relit dans l'historique.

1. **À qui le tour** (`rythmes.*.tour`) : le thème travaillé il y a le plus longtemps. Un jour manqué ne fait donc rien perdre, le thème attend ; une séance « Abdos » demandée pour une fois compte pour les abdos, et le programme passe au suivant.
2. **Mobilité** : après deux à quatre jours exigeants de suite selon le niveau, ou une fois par tour pour qui vient de temps en temps. Une seconde séance le même jour est légère aussi.
3. **Repères** (`progression.cycle`) : dans chaque thème, trois gestes reviennent à chaque passage pendant une vingtaine de séances exigeantes, environ quatre semaines, pour y progresser vraiment. Puis ils changent, en commençant par ceux qui ne sont pas encore acquis. Ils ne prennent jamais plus de la moitié du temps ; le reste varie.

`programme(demande, jours)` donne les thèmes des jours à venir en supposant une séance chaque jour : le type demandé aujourd'hui, puis la routine. C'est une prévision : elle suit ce qui est vraiment fait. Son premier élément est toujours le thème que `composer` donnera.

`themeDe(seance)` donne le thème d'une séance passée. Celles d'avant les thèmes sont lues d'après leurs exercices.

## Niveau, routine, séance particulière

- **Niveau** (`niveaux`, de -1 à 2) : la variante de départ de chaque geste et la plus dure qu'il propose de lui-même (`plafond`), les doses, l'effort visé, l'ouverture du répertoire, le nombre de jours exigeants de suite. La dose d'un niveau n'allonge que ce qui demande un effort (3 et plus). Tout l'historique se relit avec les yeux du niveau choisi aujourd'hui : en changer n'écrit rien, et revenir rend ce qu'on avait.
- **Type de séance** (`accents`) : une ligne le définit en entier. `recette` : temps d'éveil et d'étirements, part de chaque partie du corps, style ; `rythme` : comment les jours alternent ; `theme`, s'il est fixe ; `cardio`. Ceux qui ont `profil` peuvent être la routine ; le premier est celle par défaut. Les autres sont pour une fois.
- **« Haut du corps » et « Bras et épaules »** ont le même thème, donc la même couleur, et deux recettes. Le premier est tout ce qui est au-dessus de la taille, abdos compris : environ deux cinquièmes de bras et d'épaules, un quart de dos, le reste d'abdos, et au moins un tirage dans presque toutes les séances. Le second insiste sur les bras et les épaules, surtout en poussée. L'identifiant du second est `haut`, plus ancien ; celui du premier, `haut-du-corps`.
- **Pour une fois** : `accent` diffère de `routine`. La séance est donnée pleinement, sans jour léger, sauf si les deux suivent le même rythme : passer d'un Complet à l'autre ne change pas le programme.
- **Identifiants** : `accentDe(id)` rend toujours un type de séance ; inconnu, c'est la routine par défaut. Un type renommé garde donc son identifiant.
- **Ressenti** : pendant les cinq premières séances à un niveau, « facile » fait monter de deux paliers. Deux « facile » de plus que de « dur » récemment élèvent aussi le départ des gestes jamais faits.
- **Exclure** un groupe ou un thème entier est permis : la séance garde sa durée avec le reste.
- **Sauts** : `sollicite: ["impact"]`. Chacun a une version sans saut plus tôt dans sa lignée.
- **À ménager** : `sollicite` dit ce qu’un exercice charge. `lombaires` : dos plié, cambré ou penché sous charge, ou enroulé jusqu’au bout debout ou assis. `tete-en-bas` : la tête descend d’au moins quinze centimètres sous le cœur, mesurés sur Nanou (`app/tests/tete.test.ts`) ; la pression monte dans l’œil, et se pencher peut déclencher un vertige.

## Comment on progresse

- Une **lignée** réunit les variantes d'un même geste (planche sur les genoux, planche, main à l'épaule, planche longue). Dans chacune, trois **paliers** de répétitions.
- Deux séances menées au bout : palier suivant. Après le troisième : variante suivante. Il faut une réussite de plus par cran de difficulté au-dessus de ce que le niveau a d'ordinaire. Une version plus courte ou plus simple que ce qui est gagné ne fait pas avancer.
- **Chaque niveau a sa plage** (`plafond` dans `progression.ts`). L'app sait qu'un exercice a tourné jusqu'au bout, pas qu'il a été bien fait : sans un mot de la personne, elle ne propose donc rien de plus dur que le plafond de son niveau. La pratique le relève d'une difficulté toutes les soixante séances, trois mois environ, sans jamais ouvrir les gestes de difficulté 5 (`progression.ouverture`).
- **Au plafond, on progresse encore** : toutes les trois réussites, la série s'allonge un peu (`progression.auDela`), dans la limite de `serie`. Six semaines d'arrêt effacent ce supplément.
- **La personne va plus loin quand elle veut.** « Plus dur » pendant l'exercice, « Trop facile » après la séance (une variante à la fois) ou un favori ouvrent la suite. La dernière parole compte : « Plus facile » referme, « Trop dur » fait redescendre d'un cran.
- Interrompu deux fois au milieu d'un exercice : on redescend d'un palier. Une séance quittée en route ne compte ni comme échec ni comme refus.
- Moins de 10 jours d'arrêt : rien ne change. Au-delà, on redescend un peu, puis une réussite par palier suffit pour remonter.
- Un exercice passé plusieurs fois revient moins souvent.

Rien n'est stocké : tout se relit dans l'historique. `tests/progression.test.ts` et `tests/effort.test.ts` vérifient ces règles sur des historiques tirés au hasard et sur des mois simulés.

## Noter un exercice

`niveau`, de 1 à 5, dit à qui l'exercice convient : ce qu'il faut de force, d'équilibre ou d'habitude pour le faire proprement. `effort`, de 0 à 5, dit ce que l'on ressent **à la fin de la série**, chez une personne « En forme » qui fait la dose du deuxième palier :

| Note | Ce que l'on ressent | Ce qu'on pourrait faire au plus, par rapport à la dose |
|---|---|---|
| 0 | Repos, étirement tranquille | |
| 1 | Très léger | |
| 2 | Léger, on parle normalement | Au moins le double, sans peine |
| 3 | Modéré, on le sent travailler | Le double environ |
| 4 | Soutenu, phrases courtes | Encore quelques répétitions, ou un tiers de temps en plus |
| 5 | Intense, on ne parle plus | Une ou deux répétitions au plus |

Dans une lignée, ni l'un ni l'autre ne redescend. Ces notes portent toute la composition : l'effort visé, le temps fort, le moment où un geste peut venir.

## Ajouter ou corriger un exercice

**Ajouter** : [`docs/EXERCICE.md`](../docs/EXERCICE.md) suit un exercice de la fiche à la publication, dans les quatre dossiers. Une fiche nouvelle commence dans `en-attente.json` ; elle passe dans `exercices.json` quand elle a son mouvement et sa voix. `tests/attente.test.ts` vérifie déjà les séances avec elle.

**Corriger** : changer la fiche dans `exercices.json`, jamais son identifiant.

1. `npx vitest run exercices` vérifie la fiche : longueurs, accessoires, lignées, mots dont le masculin s'entend.
2. `npx vite-node exercices/outils/rapport.ts 180` montre l'effet sur six mois : séances, volume par muscle, exercices jamais proposés.

Un exercice sans animation peut être écarté par l'app en l'ajoutant à `exclus` : sa lignée continue avec les autres.

## Pour animer

- `position` : position de base (sept, décrites dans `reglages.json`). Tout exercice en part et y revient.
- `depart.pose` : pose juste avant la première phase. `phases[].pose` : pose atteinte à la **fin** de la phase, avec l'amplitude visée.
- Un cycle = toutes les phases dans l'ordre, puis on recommence.
- `cotes: "separes"` : une étape par côté. Le texte décrit toujours le côté **D** ; **G** est son miroir.
- `cotes: "alterne"` : les phases `-d` puis les phases `-g`, miroir des `-d`.
- `mode: "tenue"` : une seule phase `tenir`. `respiration` donne le rythme du souffle.
- `materiel` : accessoire indispensable ; `option` : ajouté par la séance à qui l'a coché. `accessoires` a une phrase pour chacun, voir « Pour la voix ».
  Un accessoire marqué `confort` dans `reglages.json` (le coussin) soulage : il ne compte pas comme l'accessoire de la séance et se propose pour les gestes calmes. Les autres durcissent un geste acquis.
- `lot` : ordre conseillé. Le lot 1 suffit pour des séances complètes ; les lots 2 et 3 n'apparaissent qu'après 8 et 20 séances, plus tôt aux deux niveaux du haut.
- Cardio : phases d'une demi-seconde, enchaînées sans arrêt. Pour les pas (`pas-d`, `pas-g`), la pose est celle du genou en haut ; l'autre pied vient de se poser.

## Pour la voix

`nom`, `paroles.position`, `paroles.action`, `paroles.conseils`, `phases[].dire`. Nombres en toutes lettres, vouvoiement, aucun mot dont le masculin s'entend. Changer un de ces textes demande de refaire son enregistrement : un test le rappelle.

`accessoires` : une phrase entière par accessoire, dite et écrite chaque fois qu'on le prend (« Prenez un poids dans chaque main. »). L'accessoire n'est nommé que là : la position doit rester vraie avec ou sans lui. Deux exercices où il se tient pareil ont **la même phrase, mot pour mot** : c'est ainsi que `accessoiresDe` sait s'il faut le reprendre ou le garder. Une phrase qui parle de main dit aussi que l'accessoire se tient : il faut alors le poser pour descendre au sol ou se relever, donc le reprendre. Les phrases communes (« Gardez les poids. », « Posez les poids. ») sont dans `app/paroles.json`. `app/tests/accessoires.test.ts` compare ce qui est dit et ce que Nanou tient, garde ou pose, d'un exercice à tout autre.

Les pieds : au sol, sauf si la fiche dit le contraire. Sur le ventre, `position` dit toujours « pieds au sol » ou « pieds décollés du sol ». Ailleurs, on le dit là où l'on peut hésiter, et toujours avec les mêmes mots : « pieds au sol », « pieds à plat », « jambes levées à angle droit », « sans les poser ». `app/tests/pieds.test.ts` mesure la hauteur des pieds de Nanou et la compare à ces mots.

`detail` n'est jamais dit : `but`, `eviter`, `plusFacile`, `plusDur`, en minuscule et sans étiquette, que l'app ajoute. Les deux derniers servent aux boutons « Plus facile » et « Plus dur ». Ils ne supposent ni poids ni élastique : la séance les propose d'elle-même à qui les a.
