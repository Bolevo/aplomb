# Pourquoi les séances sont construites ainsi

Chaque choix, ce qui le fonde, et où il se règle. Recherches faites les 27 et 28/12/2026.

Deux savoirs pèsent autant l'un que l'autre :

- **la pratique** : ce que les coachs, les méthodes et les écoles de fitness ont retenu à force de donner des cours. Elle dit comment une séance s'enchaîne, où placer l'effort, comment on en sort content. Elle est rarement mesurée.
- **la recherche** : ce qui a été mesuré. Elle dit combien, à quelle fréquence, ce qui fait progresser. Elle dit peu de choses du plaisir d'une séance de quinze minutes.

**Lu** : page, article ou résumé consulté. **Non relu** : connu et référencé, mais la page n'a pas pu être ouverte ce jour-là. Aucune routine publiée n'est recopiée : seuls les principes communs à plusieurs coachs sont repris.

## Les règles d'une séance, et d'où elles viennent

| Ce qu'on sent dans la séance | Pratique des coachs | Recherche | Réglage |
|---|---|---|---|
| **Un temps fort.** Deux ou trois efforts de suite sur la même zone, vers le milieu du travail, sans pause ajoutée entre eux ; puis on souffle. C'est lui qui donne la sensation d'avoir travaillé | Le « finisher » de Peloton et d'Eric Cressey, les deux pics de BODYATTACK, les séries groupées de Caroline Girvan, les blocs de L'Appart Fitness | Rien de direct | `tempsFort` |
| **Rien que des gestes connus dans le temps fort**, et plus court pour qui débute | Cressey : jamais un exercice nouveau quand on est fatigué. Peloton : d'abord une base | | `tempsFort.prudent` |
| **La fin redescend.** Le dernier exercice du corps de séance est plus doux que la moyenne, puis on s'étire | BSA-Akademie : le retour au calme compte autant que le reste. L'Appart Fitness : le tempo baisse à la fin | Une intensité qui décroît laisse un meilleur souvenir, jusqu'à sept jours après | `tempsFort.finir` |
| **On ne commence pas par le plus dur, et rien d'intense à froid.** Sauts et efforts notés 5 attendent quatre minutes sur quinze, ceux notés 4 un peu plus de deux | Toutes les écoles lues montent par paliers. Échauffement avec les gestes à venir, en plus doux (ACE) | Voir la HAS et la caisse TK, plus bas | `courbe` dans `composer.ts`, `chauffe` |
| **Debout, puis au sol, une seule fois** | ACE : les participants n'aiment pas se lever et se rallonger. BODYPUMP, Bar Method : jambes tôt, abdos tard | L'ordre ne change pas le gain de muscle | `places` |
| **Hors du temps fort, on alterne** les zones et le souffle | Circuit de 7 minutes : corps entier, bas, haut, centre. Deutsche Sportakademie : alterner fort et léger | Les circuits à repos courts améliorent force et endurance | `cout` dans `composer.ts` |
| **Un répertoire stable, un peu de neuf** : deux gestes inconnus par séance au plus, passé les trois premières | Deutsche Sportakademie : un même cours gardé environ douze semaines. NHK : peu d'exercices, bien faits | Varier les exercices motive davantage, à résultat égal | `progression.nouveaute` |
| **Le Pilates garde son ordre** : le pont tôt, le centre au milieu, une extension du dos pour finir | IDEA, ordre classique | | `places` de la recette `pilates` |
| **On étire ce qu'on vient de travailler**, deux ou trois fois une demi-minute plutôt qu'une seule longue tenue ; les longues sont pour les jours doux | Bar Method, Keep | 10 à 30 secondes par étirement conviennent à la plupart des adultes (ACSM) | `noteEtirement`, `cyclesPrevus` |
| **Quand il n'y a pas plus dur à proposer, on progresse encore** : la série s'allonge, jusqu'à 56 secondes pour une tenue, une minute pour un mouvement | CUNY, Freeletics, Tom Merrick : plus de répétitions avant plus dur | Charges légères ou lourdes, le muscle progresse autant, tant que l'effort est réel | `progression.auDela`, `serie` |
| **« Dos » choisit la stabilité** : gainage latéral et bras et jambe opposés à chaque fois, tirage, pont ; ni enroulements, ni bras et jambes levés à plat ventre | Les trois mouvements du Pr McGill, repris par Harvard Health. Il déconseille le quatrième, d'après un article (son livre n'a pas été lu) | | `toujours`, `jamais` et `mouvements` de la recette `dos` |
| **Le gainage latéral revient tous les trois jours** | Un des trois mouvements de McGill ; la série sur le côté est un pilier du Pilates | | `assidus` |
| **« Calme » finit par cinq minutes de souffle lent, pas davantage** : dans une séance plus longue, le reste va aux étirements | Fin de cours de yoga | Les pratiques efficaces évitent les séances de moins de cinq minutes | `respirer` de la recette `calme`, `souffle` |
| **On reprend où l'on en était** après des jours manqués | Caroline Girvan | Rien ne se perd en quelques jours | `progression` |
| **Chaque niveau a son plafond.** Sans un mot de la personne, rien de plus dur ; elle seule le dépasse | Tom Merrick : on passe à la variante suivante quand on tient proprement le nombre de répétitions visé. L'app ne voit pas si c'est propre | On prédit mal combien de répétitions il reste, surtout au début ([Steele et al. 2017](https://pmc.ncbi.nlm.nih.gov/articles/PMC5712461/), 141 personnes, résumé lu) : le chronomètre seul ne peut pas en décider | `niveaux[].plafond`, `progression.ouverture` |
| **Réussir à la limite de ce qu'on sait faire** : la difficulté suit ce qui a été mené au bout | Ring Fit Adventure. Ordre classique du Pilates : on avance quand on est prêt | Le plaisir pendant l'effort annonce la suite de la pratique ; le bien-être d'après, non | `progression` |

**Là où les deux ne disent pas la même chose.** Beaucoup de coachs placent le plus dur juste avant la fin ; les études sur le souvenir de l'effort préfèrent une fin plus légère. L'app prend les deux : le temps fort arrive vers le milieu, et la suite redescend jusqu'à un dernier exercice plus doux. NHK demande de tout donner à chaque série ; l'ACSM ne trouve aucun avantage net à aller jusqu'à l'échec. L'app vise un effort exigeant et propre, sans chercher l'échec.

**Ce que l'app ne fait pas** : encourager, féliciter, compter des jours de suite. Ces règles agissent par la séance elle-même.

## Le programme automatique : un thème par jour, des séances toujours complètes

| Choix | Pratique des coachs | Recherche | Réglage |
|---|---|---|---|
| **Chaque séance touche tout le corps, un thème y prend environ la moitié du travail.** | Université de New York (CUNY) : si l'on répartit les zones par jour, un jour manqué laisse une zone sans travail ; le corps entier pardonne. Mais les semaines des coachs nomment leurs jours : force, bas du corps, haut, centre, mobilité | À volume égal, corps entier ou zones réparties donnent le même résultat | `themes`, recettes `complete` |
| **Le tour suit ce qui a été fait, pas le calendrier.** Un jour manqué décale, il ne s'ajoute pas | CUNY : ne pas doubler le lendemain. Caroline Girvan : reprendre où l'on en était | | `programme.ts` |
| **Force et Pilates alternent** avec des jours centrés sur une zone | Méthode 3-2-1 : trois jours de force, deux de Pilates, alternés. Une professeure de Pilates en fait deux par semaine et complète par de la force | | `rythmes.complet.tour` |
| **Un jour de mobilité tous les deux à quatre jours exigeants**, pas de semaine allégée | CUNY et Peloton placent la mobilité les jours faciles | Une semaine d'arrêt au milieu de neuf semaines : aucun gain, un peu moins de force | `joursForts`, `rythmes.*.enPlus` |
| **Trois gestes repères par thème pendant quatre semaines environ, puis on en change** ; le reste varie | CUNY : mêmes exercices de base pendant le mois, c'est la variante et le nombre de séries qui avancent. Cycle de 4 à 12 semaines dans les manuels allemands | Une variation organisée aide un peu ; changer trop, ou au hasard, peut freiner. Un entraînement organisé en cycles donne un peu plus de force, pas plus de muscle | `progression.cycle` |
| **Un peu de cardio à chaque séance de « Complet avec cardio »** : 12 à 14 % de l'effort, soit une minute et demie sur quinze, échauffement compris | Le circuit de sept minutes au poids du corps en met deux sur douze, sauts en étoile et course sur place, soit 17 % ([liste](https://www.topendsports.com/fitness/programs/7min-workout.htm), lue). Une séance de barre et Pilates de trente minutes : une partie sur huit ([Nourish Move Love](https://www.nourishmovelove.com/barre-pilates-hiit), lu). Un final de cardio après la force : 2 à 10 minutes ([Peloton](https://www.onepeloton.com/blog/workout-finishers), lu) | Chez 25 241 personnes qui ne font pas de sport, trois efforts vifs d'une à deux minutes par jour vont avec une mortalité plus basse de 38 à 40 %. C'est une observation, pas une preuve de cause ([Stamatakis 2022](https://pmc.ncbi.nlm.nih.gov/articles/PMC9800274), résumé lu) | `recettes.complet.cardio` |
| **« Complet sans cardio » s'échauffe avec un squat, une fente ou une bascule du buste, dans leur version la plus simple** | ACE : préparer pendant l'échauffement les gestes à venir, en plus doux | Caisse allemande TK : les gestes du jour, en plus doux, après la mobilité | `rechauffe` dans `composer.ts` |

**Limite à connaître.** Avec si peu de cardio, « Complet » n'atteint pas à lui seul les 150 minutes d'activité modérée par semaine que recommande l'[OMS](https://www.who.int/news-room/fact-sheets/detail/physical-activity) (lu). Marcher, courir ou prendre le vélo garde toute sa place à côté ; la routine « Cardio » existe pour les autres jours.

**Ce qui est un jugement, pas un résultat d'étude** : l'ordre du tour, la part d'environ la moitié pour le thème, trois repères plutôt que deux ou quatre, vingt séances par cycle. Ces nombres restent dans ce que font les coachs et ont été choisis en simulant plusieurs mois de séances.

- **CUNY**, manuel de sport à la maison : [construire sa semaine](https://pressbooks.cuny.edu/homefitness/chapter/how-to-build-a-weekly-home-workout-plan/) et [plan de quatre semaines](https://pressbooks.cuny.edu/homefitness/chapter/four-week-bodyweight-workout-plan/) (lus).
- **Semaines types** : [méthode 3-2-1](https://www.bustle.com/wellness/3-2-1-workout-method-tiktok-trainers), [Peloton](https://www.onepeloton.com/blog/weekly-workout-routine), [une professeure de Pilates](https://www.fitandwell.com/exercise/cardio-strength-workouts/a-pilates-instructor-says-this-is-the-exact-weekly-workout-routine-she-follows-and-it-only-contains-two-pilates-sessions), [callisthénie](https://betterme.world/articles/calisthenics-weekly-routine) (lues). [Mésocycle](https://www.wikifit.de/wiki/mesozyklus) : quatre à douze semaines (lu).
- **Corps entier ou zones réparties** : même force et même muscle à volume égal ([méta-analyse 2024](https://pubmed.ncbi.nlm.nih.gov/38595233/), 14 études, 392 personnes, résumé lu).
- **Cycles** : un peu plus de force, pas plus de muscle ; varier d'un jour à l'autre ne fait mieux que chez les personnes entraînées ([Moesgaard et al. 2022](https://pubmed.ncbi.nlm.nih.gov/35044672/), 35 études, résumé lu).
- **Variation** : organisée elle aide un peu, excessive ou au hasard elle peut freiner ([Kassiano et al. 2022](https://pubmed.ncbi.nlm.nih.gov/35438660/), 8 études, 241 jeunes hommes, résumé lu).
- **Semaine d'arrêt** au milieu de neuf semaines : aucun avantage pour le muscle, un peu moins de force ([Coleman et al. 2024](https://pubmed.ncbi.nlm.nih.gov/38274324/), 39 personnes entraînées, résumé lu).

## Ce que font les coachs et les écoles de fitness

### Cours collectifs et écoles

- **Les Mills BODYPUMP** : échauffement, jambes, poitrine, dos, triceps, biceps, fentes, épaules, centre, retour au calme ; le plus lourd tôt ([déroulé](https://www.24hourfitness.com/24life/fitness/2017/class-notes-what-to-expect-in-les-mills-bodypump), lu). **BODYATTACK** : deux pics d'intensité, puis le centre, puis le calme ([déroulé](https://24hourfitness.com/24life/fitness/2018/class-notes-what-to-expect-in-les-mills-bodyattack), lu).
- **ACE**, organisme américain de certification : finir le travail debout avant d'aller au sol, grands muscles puis petits, préparer les gestes pendant l'échauffement ([article](https://www.acefitness.org/continuing-education/certified/october-2023/8462/movement-sequencing-strategies-to-build-a-smooth-and-effective-group-fitness-experience/), lu).
- **BSA-Akademie**, école allemande : un cinquième d'échauffement, trois cinquièmes de travail, un cinquième de retour au calme, d'égale importance ([extrait du manuel](https://www.bsa-akademie.de/fileadmin/bsa-akademie/downloads/bsp_lehrgangsmaterial/gruppentraining/auszug_lb_grb.pdf), lu). **Deutsche Sportakademie** : le même cours environ douze semaines, difficulté par petites marches, pas de longues marches sur place ([extrait](https://www.deutschesportakademie.de/upload/sportakademie/pdf/deutsche-sportakademie-studienbriefauszug-trainings-und-bewegungslehre-group-fitness.pdf), lu).
- **Bar Method** : grands muscles au milieu, abdos au sol en dernier, étirer le muscle qui vient de fatiguer ([description](https://barmethod.com/?p=158497), lu).
- **L'Appart Fitness**, cours de body sculpt : blocs d'environ cinq minutes, tempo qui baisse à la fin ([récit d'une séance](https://www.commeuncamion.com/2019/04/13/body-sculpt-chez-lappart-fitness-test-avis/), lu).
- **Gym Direct** : échauffement dynamique, cardio, renforcement, étirements et relaxation ; petits poids d'un kilo et élastiques ([description](https://www.paris-friendly.fr/gym-direct-sport-gratuit-tv.html), lu). Le détail d'une émission, exercice par exercice, n'a pas été trouvé par écrit.

### Coachs et programmes à la maison

- **Peloton** : un final de 2 à 10 minutes sur les muscles déjà travaillés, avant le retour au calme, pour finir « fatigué mais satisfait » ([finishers](https://www.onepeloton.com/blog/workout-finishers), lu). Un cours se construit à partir de ce qu'on veut ressentir à la fin ([méthode](https://www.onepeloton.com/blog/how-peloton-instructors-put-together-a-class), lu).
- **Eric Cressey**, préparateur physique : un final de quelques minutes, des gestes simples et connus, pas de longues séries d'enroulements du dos ([article](https://ericcressey.com/?p=21340), lu).
- **Pamela Reif** : 30 secondes par exercice, presque sans pause, exercices groupés par zone ([entretien](https://podcasts.happyscribe.com/happy-scribe-s-favorites/no-equipment-i-pamela-reif-f3ba6e78-0c7b-4aac-869f-3ec5dccebc88), lu).
- **Caroline Girvan**, programme EPIC : 40 s d'effort et 20 s de pause, ou 30 et 30, bas du corps, haut, abdos, repos, puis corps entier ; on reprend où l'on s'était arrêté ([programme](https://carolinegirvan.com/epic-program.pdf), lu).
- **Tom Merrick** : échauffement bref, séries de force, centre ; ajouter des répétitions avant d'ajouter des séries, une semaine allégée toutes les quatre à six ([livret](https://static1.squarespace.com/static/57e50bc4d1758e426f43ec5d/t/5ada0951f950b799c203cf0c/1561539492490/The+Bodyweight+Warrior+eBook+V3.pdf), lu). Ici, un jour doux tous les trois à cinq jours joue ce rôle. [Ses cinq étirements essentiels](https://www.inkl.com/news/a-flexibility-expert-says-these-are-the-five-essential-stretches-people-should-do-every-day) y sont, sauf la suspension, qui demande une barre.
- **Mady Morrison**, 15 minutes de souplesse vues 48 millions de fois : 23 mouvements enchaînés, un simple signal sonore aux changements ([description](https://www.t3.com/au/news/15-minute-stretch-48-million-views-youtube), lu). Même densité ici : 13 à 14 exercices, une vingtaine d'étapes.
- **Circuit de 7 minutes**, publié dans la revue de l'ACSM : 12 exercices de 30 s, 10 s entre deux, les zones en alternance ([description](https://www.topendsports.com/fitness/programs/7min-workout.htm), lu).
- **筋肉体操** (NHK, Pr Tanimoto) : quelques minutes suffisent, forme soignée, chaque zone deux ou trois fois par semaine avec un jour entre deux ([entretien](https://toyokeizai.net/articles/-/307841?page=2), lu).
- **Ring Fit Adventure** (Nintendo) : la satisfaction vient de réussir à la limite de ses capacités ; trente niveaux de charge, réglés par un premier essai puis par une question avant la séance ([conférence des auteurs](https://www.gamebusiness.jp/article/2020/09/09/17594.html), lu).
- **Keep** (Chine) : pas de pause pendant l'échauffement ni les étirements, courte pause entre deux côtés ([analyse non officielle](https://www.woshipm.com/evaluating/4264917.html), lu).

### Pilates

- **IDEA**, réseau de professionnels du fitness : pont tôt dans la séance, positions variées, couper les séries d'enroulements par un pont, finir à plat ventre en extension ([article](https://www.ideafit.com/teaching-pilates-mat-work-part-2), lu).
- **Ordre classique** : une seule suite fluide, on ajoute un exercice quand on est prêt ([explication](https://pilatesbridge.com/pilates-order), lu).

### Compléter ce qui manquait : le lot de 14 exercices du 28/12

Une simulation de 90 jours, muscle par muscle, montrait trois manques : l'arrière des cuisses, les bras et les épaules sans matériel, l'équilibre sur une jambe.

- **Bras et épaules sans rien** : dauphin, pompes plongées, pompes en V, table renversée. Le [manuel de sport à la maison de l'université de New York](https://pressbooks.cuny.edu/homefitness/chapter/upper-body-workouts-without-equipment/) (CUNY, lu) et la coach [Kerri Verna](https://www.tomsguide.com/wellness/fitness/triceps-workout) (lu) y puisent. Le premier déconseille les dips sur une chaise, absents ici.
- **Arrière des cuisses** : le pont, talons éloignés, et les coups de talon à plat ventre, [exercice du Pilates classique](https://onlinepilatesclasses.com/blog/the-original-34-classical-pilates-mat-exercises) (lu), comme la planche inversée.
- **Progresser à la maison** : répétitions, séries, descente plus lente, amplitude, version plus dure, une jambe, repos plus court ([CUNY](https://pressbooks.cuny.edu/homefitness/chapter/progressive-overload-at-home/), lu) ; augmenter le volume avant l'intensité ([Freeletics](https://freeletics.com/en/blog/posts/the-principle-of-progressive-overload/), lu).
- **Dos** : gainage latéral, bras et jambe opposés, et un tout petit enroulé où le bas du dos ne bouge pas, les [trois mouvements du Pr McGill](https://www.health.harvard.edu/staying-healthy/three-moves-for-better-spine-health) (lu). Le thème « Dos » reprend les deux premiers ; le troisième n'a pas de fiche, et les enroulés complets en sont écartés.

### Sans tapis : le lot de 30 exercices debout du 29/12

Sur un sol dur, ni le dos, ni les genoux, ni les coudes ne peuvent se poser. L'app avait déjà de quoi faire les jambes, le cardio et une partie du haut du corps debout ; il manquait les abdos, les étirements et le souffle de la fin.

| Source | Dans l'app |
|---|---|
| Six exercices d'abdominaux debout, choisis par une physiologiste du sport de la Cleveland Clinic : montée de genou, flexion de côté, jambe de côté, rotation, main au pied opposé, geste du bûcheron, dix à quinze fois. ([aponet.de](https://www.aponet.de/artikel/bauchmuskeltraining-im-stehen-6-effektive-uebungen-ohne-matte-32199), portail des pharmaciens allemands, lu) | Les mêmes familles de gestes, lentes et tenues ; la rotation simple existait déjà |
| La planche fait travailler le grand droit plus que des squats ou un développé debout, avec des charges légères à moyennes. 10 personnes. ([Comfort et al. 2011](https://pubmed.ncbi.nlm.nih.gov/21157393/), résumé lu) | Debout, les abdos travaillent moins fort qu'au sol. La planche reste donc, rejointe en marchant avec les mains depuis la position debout : seuls les mains et les pieds se posent |
| Forcer un muscle contre un autre, sans charge, renforce les deux en douze semaines. 16 jeunes hommes, biceps et triceps, effort maximal. ([Maeo et al. 2014](https://pubmed.ncbi.nlm.nih.gov/24368554/), résumé lu) | « Genou contre mains » et « Paumes pressées ». Rien ne le prouve pour le ventre ou la poitrine |
| Jambe levée sur le côté, debout : c'est la hanche d'appui qui travaille le plus. 16 adultes. ([Bolgla et Uhl 2005](https://pubmed.ncbi.nlm.nih.gov/16187509/), résumé lu) | « Jambe de côté » et « Jambe arrière » : toute la série sur la même jambe d'appui, sans reposer l'autre |
| Étirements debout d'un hôpital britannique (cuisse, arrière de la cuisse, mollet, trente secondes au moins) et d'une kinésithérapeute du tennis britannique (neuf étirements, quinze à trente secondes). ([Worcestershire](https://www.worcsacute.nhs.uk/leaflets/stretching-exercises-physiotherapy/), [LTA](https://www.lta.org.uk/play/tennis-at-home/at-home-standing-stretches), lus) | Douze étirements debout, au moins un pour chaque zone que les étirements au sol couvrent, sauf le ventre |

Ce que l'on perd sans tapis, et que rien ne remplace vraiment debout : les enroulés allongés, le gainage latéral, l'oiseau-chien à quatre pattes, le dos à plat ventre, le souffle allongé. Les séances restent équilibrées, avec moins de variété.

### « Haut du corps » : le type de séance du 30/12

Bras, épaules, dos et abdos, sans les jambes. Demandé par une personne qui utilise l'app. Aucun exercice nouveau : sur trente séances d'essai, il en revient une trentaine de différents.

| Constat | Dans l'app |
|---|---|
| **Pratique.** Une séance du haut du corps équilibrée pousse et tire ; sans matériel, tirer manque vraiment. Allongé sur le ventre, on fait travailler le haut du dos, légèrement ; un élastique comble le mieux ce manque. ([CUNY](https://pressbooks.cuny.edu/homefitness/chapter/upper-body-workouts-without-equipment/), lu) | Un quart du travail pour le dos, préférence aux tirages : au moins un dans plus de neuf séances sur dix. Un élastique ou des poids doublent la part des tirages |
| **Pratique.** Poitrine et dos d'abord, puis épaules, bras et abdos : des bras ou des abdos déjà fatigués gênent le reste. Alterner poitrine et dos laisse l'un récupérer pendant que l'autre travaille. ([Smartlog](https://smartlog.jp/144782), guide japonais, lu) | `places` de la recette : les bras tôt, le dos au milieu, les abdos tard. Les quatre premières minutes restent modérées, ce qui fait parfois commencer par le dos ou un gainage |
| **Pratique.** Une séance bras et abdos en groupes de trois : deux gestes de muscles opposés, puis souvent un d'abdos, sans vraie pause. Le reste de la semaine, les jambes. ([Fitness Blender](https://fitnessblender.com/videos/upper-body-strength-training-and-core-workout-abs-and-upper-body-supersets), lu) | Les muscles alternent hors du temps fort. Le lendemain, « Complet » reprend son tour |
| **Recherche.** Haut et bas du corps en séances séparées, ou tout le corps chaque fois : même force et même muscle en douze semaines, à travail égal. 50 femmes au départ. ([Pedersen et al. 2022](https://pmc.ncbi.nlm.nih.gov/articles/PMC9107721/), lu) | « Haut du corps » vaut une séance complète, si les jambes ont aussi leurs jours : c'est donc un type pour une fois, pas une routine |
| **Recherche.** À plat ventre, lever les bras tendus en I, en Y et en T est ce qui active le plus le bas du trapèze, parmi huit exercices de dos ; pour le grand dorsal, ce sont les tractions. 19 hommes, une mesure électrique, pas un progrès. ([mémoire, université du Wisconsin](https://minds.wisc.edu/items/76a74fe2-531c-40aa-a626-45e6fe1581ed), résumé lu) | « L'ange » et « Coudes vers les côtes », sur le ventre, tiennent lieu de tirages sans matériel. Le grand dorsal et les biceps y travaillent peu |

**Ce qui est un jugement** : la part de chaque zone. On lit souvent qu'il faut tirer deux fois plus que pousser pour protéger ses épaules ; aucune étude trouvée ne le montre.

### Où sont les pieds, dans les exercices allongés

| Constat | Dans l'app |
|---|---|
| Buste décollé à plat ventre (« dart ») : pieds pressés au sol, jambes tendues. ([Complete Pilates](https://complete-pilates.co.uk/dart-exercise/), lu) | Pieds au sol, seul le buste monte |
| Cobra : le dessus des pieds appuie sur le sol, bassin, cuisses et genoux aussi. ([Peloton](https://www.onepeloton.com/blog/how-to-do-cobra-pose), lu) | Pieds au sol au cobra, au sphinx et à la pompe du cobra |
| L'ange et le tirage à plat ventre : les fiches lues ([Tom's Guide](https://www.tomsguide.com/features/i-did-a-reverse-snow-angel-every-day-for-a-week-heres-what-happened), [Planfit](https://planfit.ai/en/exercise/lying-lat-pulldown)) ne décollent que le buste ou les bras, sans rien dire des pieds | Pieds au sol : un choix, qui laisse le travail au haut du dos. Lever aussi les jambes, c'est « Bras et jambes levés » |
| Bras et jambe opposés, sur le dos : la jambe s'allonge sans toucher le sol ; y poser le pied est la version facile. ([Nike](https://www.nike.com/a/perfect-deadbug-form), lu) | « Sans les poser » |
| Coquillage : les talons restent ensemble pendant que les genoux s'écartent. ([South Tees Hospitals](https://www.southtees.nhs.uk/resources/the-clam/), lu) | Pieds joints, au sol |

## Ce que dit la recherche, et ce que l'app en fait

| Constat | Dans l'app |
|---|---|
| Tous les grands groupes musculaires au moins deux fois par semaine ; environ 10 séries par semaine et par muscle pour en gagner ; élastiques, poids du corps et entraînement à la maison sont efficaces ; aller jusqu'à l'échec n'apporte rien de net à un adulte en bonne santé. ([ACSM 2026](https://acsm.org/resistance-training-guidelines-update-2026/), 137 revues, lu) | Volume visé par muscle sur 7 jours glissants (`reglages.json`, `volume`). Le muscle le plus en retard passe en premier |
| Plus de séries donne plus de résultats, de moins en moins vite. Compter une série « indirecte » pour moitié est ce qui colle le mieux aux données. ([Pelland et al.](https://sportrxiv.org/index.php/server/preprint/view/460), 67 études, prépublication, lu) | Muscle principal : 1 série. Secondaire : 0,5 |
| Cinq minutes par jour de mouvements au poids du corps, descente lente, pendant quatre semaines : pompes +66 %, force +13 %, moral en hausse. On passait à plus dur après deux séances faciles de suite. Petite étude, 22 personnes, sans vrai groupe témoin. ([Kirk et al. 2025](https://pmc.ncbi.nlm.nih.gov/articles/PMC12354585), lu) | Descentes plus lentes que les montées. Deux réussites pour passer au palier suivant, davantage quand l'exercice devient avancé |
| De l'effort léger au plus lourd, le muscle grossit à peu près autant, au-dessus d'environ 30 % de la charge maximale. ([Schoenfeld et al. 2021](https://pmc.ncbi.nlm.nih.gov/articles/PMC7927075/), revue, lu en grande partie) | Quand il n'y a pas de variante plus dure à proposer, la série s'allonge par petits pas, jusqu'à une minute environ |
| Deux ou trois séries d'un exercice donnent plus de force qu'une seule. ([Krieger 2009](https://pubmed.ncbi.nlm.nih.gov/19661829/), 14 études, résumé lu) | À partir de vingt minutes, chaque repère du thème a une seconde série. En quinze minutes, on préfère toucher tout le corps |
| Soixante-deux adultes en bonne santé tiennent la planche ou la chaise contre un mur jusqu'à un seuil de tension, 50 secondes en moyenne : aucun incident, et les auteurs n'en tirent aucune durée. ([Jones et al.](https://pmc.ncbi.nlm.nih.gov/articles/PMC12746770/), lu) De tous les entraînements, les efforts tenus sont ceux qui font le plus baisser la tension au repos. ([Edwards et al. 2023](https://pubmed.ncbi.nlm.nih.gov/37491419/), 270 essais, résumé lu) | Pas de limite médicale à poser chez un adulte en bonne santé. Une tenue s'arrête pourtant à 56 secondes, huit souffles : au-delà, les coachs préfèrent une variante plus dure |
| Sur un pont à une jambe, genou plié à 90 degrés plutôt qu'à 135 : l'arrière de la cuisse travaille trois fois plus (75 % contre 23 % de son maximum), les fessiers autant. ([Lehecka et al. 2017](https://pmc.ncbi.nlm.nih.gov/articles/PMC5534144), 28 adultes, lu) | « Pont, talons loin » |
| S'exercer sur une jambe améliore l'équilibre, dès une séance de dix minutes. ([revue de 13 études](https://pubmed.ncbi.nlm.nih.gov/35084234/), résumé lu) | Une partie « équilibre » dans les recettes : un peu, souvent |
| Répartir l'effort sur cinq jours réussit mieux qu'un seul jour, pour des contractions excentriques très brèves. ([Nuzzo et al. 2024](https://link.springer.com/article/10.1007/s40279-024-02009-0), lu) | Le format quotidien court est un choix valable, pas un pis-aller |
| Augmenter les répétitions fait progresser le muscle autant qu'augmenter la charge ; la charge garde un léger avantage pour la force maximale. ([Plotkin et al. 2022](https://peerj.com/articles/14142), 38 personnes, lu) | D'abord plus de répétitions (trois paliers), puis une variante plus difficile |
| Des variantes de pompes de plus en plus dures font progresser, comme le développé couché. ([Kotarsky et al. 2018](https://pubmed.ncbi.nlm.nih.gov/29466268/), **non relu**) | Les lignées : même geste, de plus en plus exigeant |
| Trois jours de suite ou trois jours espacés : même progrès sur 12 semaines, chez de jeunes hommes. ([étude, 30 participants](https://pmc.ncbi.nlm.nih.gov/articles/PMC6015912), lu) | Un muscle travaillé hier, ou un geste exigeant fait hier, passe après les autres ; rien n'est interdit |
| Dix semaines d'arrêt font perdre de la force et du muscle, vite regagnés ensuite. ([étude finlandaise 2024](https://pubmed.ncbi.nlm.nih.gov/39364857/), 42 personnes, 32 ans en moyenne, lu) | Rien ne bouge avant 10 jours d'arrêt. Ensuite on redescend un peu, et une seule réussite suffit pour remonter jusqu'à l'ancien niveau |
| Pour gagner en souplesse : 2 à 3 fois 30 à 120 secondes par muscle, chaque jour. Avant l'effort : bref ou en mouvement. L'étirement ne prévient pas les blessures en général, ne corrige pas la posture et n'accélère pas la récupération. ([consensus Delphi 2025](https://pubmed.ncbi.nlm.nih.gov/40513717/), 20 experts, lu) | Éveil en mouvement, jamais de longue tenue avant l'effort. Étirements à la fin, brefs après l'effort, longs les jours doux. Aucune promesse sur la posture ou les blessures dans les textes |
| Le gain de souplesse plafonne vers 10 minutes par semaine et par muscle. ([Ingram et al.](https://fisiologiadelejercicio.com/wp-content/uploads/2024/12/Optimising-the-Dose-of-Static-Stretching-to-Improve-Flexibility.pdf), 189 études, lu) | Secondes d'étirement visées par muscle et par semaine (`etirement`) |
| Le renforcement à grande amplitude assouplit autant que l'étirement. L'effet n'est pas démontré au seul poids du corps, faute d'études. ([Alizadeh et al. 2023](https://pmc.ncbi.nlm.nih.gov/articles/PMC9935664), 55 études, lu) | Mouvements demandés à pleine amplitude |
| Pilates chez la femme adulte : effet net sur la souplesse, preuves faibles pour la force. ([revue 2026](https://www.mdpi.com/2075-4663/14/9/407), 12 études, lu) | Le Pilates pour le centre et le contrôle ; squats, fentes, pompes et tirages pour la force |
| Respirer autour de 6 fois par minute augmente un marqueur de détente du cœur. L'effet sur le stress ressenti est probable mais pas établi. ([méta-analyse 2023](https://link.springer.com/article/10.1007/s12671-023-02294-2), 31 études, lu) | Fin de séance : 4 secondes d'inspiration, 6 d'expiration. Pas de promesse « anti-stress » |
| Les exercices de souffle réduisent un peu le stress ressenti. ([méta-analyse 2023](https://pmc.ncbi.nlm.nih.gov/articles/PMC9828383/), 12 essais, 785 adultes, lu.) Ceux qui marchent évitent les séances de moins de cinq minutes et les souffles seulement rapides. ([revue 2023](https://pmc.ncbi.nlm.nih.gov/articles/PMC10741869/), 58 études, lu) | « Calme » donne un tiers de son temps au souffle lent, cinq minutes au plus. Ailleurs, une minute suffit à redescendre |
| Pour la plupart des adultes, 10 à 30 secondes par étirement, au moins deux ou trois fois par semaine, chaque jour si possible. ([ACSM](https://www.acsm.org/blog-detail/acsm-certified-blog/2021/03/18/stretching-and-flexibility-guidelines-update), lu) | Une demi-minute par côté après l'effort, à tous les niveaux ; 40 à 70 s les jours de mobilité |
| Aucune influence démontrée de la phase du cycle menstruel sur la force ou les progrès. ([Colenso-Semple et al. 2023](https://pmc.ncbi.nlm.nih.gov/articles/PMC10076834), **non relu**) | Rien n'est demandé, rien n'est adapté au cycle |

## Cardio et intensité

| Constat | Dans l'app |
|---|---|
| Huit semaines de circuit au poids du corps à la maison, trois fois par semaine, 30 s d'effort et 30 s de récupération active : capacité aérobie +5 %, seuil +20 %, force des jambes +13 %. 28 adultes surtout inactifs. ([Scoubeau et al. 2023](https://pmc.ncbi.nlm.nih.gov/articles/PMC10034507), lu) | Efforts de 25 à 50 s. Squats, fentes, grimpeur et burpees, en version simple et en version dure |
| Onze minutes, trois fois par semaine pendant six semaines, sans matériel : capacité aérobie +7 % environ, cœur à 82 % du maximum. 19 jeunes adultes inactifs. ([Archila et al. 2021](https://pmc.ncbi.nlm.nih.gov/articles/PMC8136567), lu) | Quinze minutes suffisent pour un vrai travail du cœur |
| Douze exercices de 30 s séparés de 10 s : cœur à 78 % du maximum en moyenne, comme sur un vélo ; plus apprécié qu'un effort continu. 14 adultes inactifs. ([étude 2023](https://pmc.ncbi.nlm.nih.gov/articles/PMC10499152), lu) | Le temps de changer d'exercice, 5 à 12 s, sert de pause |
| À fond, on monte les genoux environ 185 fois par minute. ([Bellissimo et al. 2022](https://pmc.ncbi.nlm.nih.gov/articles/PMC8960724), 12 adultes actifs, lu) | Cadence de 120 par minute : tenable, et calée sur la musique |
| Musculation en circuit, repos courts : capacité aérobie +6 %, force +20 %, un peu moins de gras et un peu plus de muscle. ([revue 2021](https://pmc.ncbi.nlm.nih.gov/articles/PMC8145598), 45 études, lu) | Les séances enchaînent les exercices sans longue pause |
| Ajouter du cardio ne freine ni la force ni le muscle ; seule la force explosive baisse un peu. ([revue 2022](https://pmc.ncbi.nlm.nih.gov/articles/PMC8891239/), 43 études, lu) | Du cardio peut entrer dans une routine de renforcement |
| Se noter soi-même classe assez bien les gens selon leur forme réelle, sans être exact (corrélations de 0,50 à 0,79). 201 adultes de 40 ans et plus. ([Keith et al. 2013](https://pmc.ncbi.nlm.nih.gov/articles/PMC4570022), lu) | Le niveau est déclaré, puis corrigé par le ressenti et par ce qui est mené au bout |

## Plaisir, souvenir, envie de revenir

| Constat | Dans l'app |
|---|---|
| Quinze minutes de vélo, du plus dur au plus facile plutôt que l'inverse : plus de plaisir pendant, et un meilleur souvenir jusqu'à sept jours après. 46 adultes. ([Zenko et al.](https://scholars.duke.edu/publication/1150338), résumé lu) | Après le temps fort, la séance redescend |
| Le même constat en musculation, chez 35 débutants de 43 ans en moyenne, sur six séances. ([prépublication](https://sportrxiv.org/index.php/server/preprint/view/210), lu) | Idem. On ne commence pas pour autant par le plus dur, faute d'échauffement long |
| Le plaisir ressenti **pendant** l'effort est lié à la pratique future ; celui d'après ne l'est pas. ([Rhodes et Kates](https://link.springer.com/10.1007/s12160-015-9704-5), 24 études, résumé lu) | Effort à la mesure de chacun, plutôt qu'une séance punitive et un bon étirement pour se faire pardonner |
| Changer d'exercices au hasard motive davantage que les garder fixes, pour un gain de muscle et de force comparable. 21 hommes entraînés, 8 semaines. ([Baz-Valle et al. 2019](https://pmc.ncbi.nlm.nih.gov/articles/PMC6934277), lu) | La séance varie chaque jour, dans un répertoire stable |

## Ordre et échauffement : institutions de santé et études

| Constat | Dans l'app |
|---|---|
| L'ordre des exercices ne change rien au gain de muscle ; la force progresse un peu plus sur ce qu'on fait en premier. ([Nunes et al. 2021](https://lida.sport-iat.de/ta/Record/4059795?lng=en), 11 études, résumé lu) | L'ordre peut varier d'un jour à l'autre sans rien perdre |
| Manuel MSD : échauffement progressif, puis les grands groupes (jambes, haut du dos, poitrine, épaules, bras) ; s'étirer après plutôt qu'avant ; un même muscle pas plus d'un jour sur deux. ([page grand public](https://www.msdmanuals.com/fr/accueil/fondamentaux/exercice-et-condition-physique/mise-en-place-d-un-programme-d-exercice-physique), lu) | Jambes et cardio debout d'abord, étirements à la fin, un geste exigeant rarement deux jours de suite dans la routine |
| Caisse allemande TK : trois à cinq minutes de mouvement global et facile, puis mobiliser les articulations, puis les gestes du jour en plus doux. Dix minutes au moins avant un sport. ([page](https://www.tk.de/techniker/magazin/sport/basics/aufwaermen-2004048), lu) | Échauffement debout, de plus en plus vif. 2 min 30 sur 15 : trop court pour un sprint, suffisant pour des gestes sans charge qui commencent faciles |
| HAS, guide de 2022 : au moins 5 à 10 minutes progressives, d'intensité légère à modérée, puis au moins 5 à 10 minutes pour récupérer. ([guide](https://www.has-sante.fr/upload/docs/application/pdf/2018-10/guide_aps_vf.pdf), page 16, lue) | Pas atteint à la lettre : 2 min 30 d'échauffement sur 15. Les premiers exercices le prolongent, debout et modérés ; aucun saut ni effort extrême ne vient avant la troisième minute, à aucun niveau |
| Caisse allemande AOK, circuit à la maison : 6 à 8 exercices de 30 s, haut et bas du corps en alternance, dynamique et tenue mêlés, jusqu'à trois tours. ([page](https://www.aok.de/pk/magazin/sport/fitness/zirkeltraining-diese-uebungen-machen-sie-fit/), lu) | Exercices de 30 à 48 s, muscles alternés ; un second tour quand un thème manque d'exercices |
| Queensland Health, 10 minutes : 2 minutes d'échauffement (bras, marche, genoux), jambes debout, puis planche, puis abdos sur le dos. ([page](https://hw.qld.gov.au/physical-activity/10-minute-home-workout/), lu) | Même trajet : debout, à quatre pattes, puis allongé |
| Gymnastique radio japonaise, quotidienne : 13 mouvements, d'abord amples et lents, de plus en plus vifs, les sauts en onzième, puis on ralentit et on respire. ([Japan Post](https://www.jp-life.japanpost.jp/radio/instruction/radio_first.html), lu) | L'effort monte puis redescend ; un geste ample en premier, le souffle en dernier |
| Rien ne montre qu'un échauffement évite les blessures du jour même. ([Afonso et al. 2023](https://pmc.ncbi.nlm.nih.gov/articles/PMC10798919/), avis d'experts, lu) | Aucune promesse à ce sujet |

Ces sources s'accordent sur le trajet, pas sur les durées. Pompes et squats y sont courants, mais aucune ne demande d'en faire tous les jours, ni de commencer par là.

## Ce qui relève du jugement, pas de la preuve

- Une minute de cardio compte pour une demi-série de renforcement.
- Aucune étude trouvée ne compare directement les versions avec et sans saut. Les versions sans saut sont ici une étape plus facile, et un choix pour les voisins ou les genoux.
- Deux à quatre jours exigeants puis un jour de mobilité. Rien ne prouve ce rythme-là ; il laisse de la place à la souplesse et au calme.
- Les seuils après une pause (10, 21, 42 et 90 jours), les volumes visés par muscle, la répartition des 15 minutes, la part de chaque partie du corps dans un thème.
- La longueur du temps fort (deux ou trois exercices, une minute et demie à trois minutes) et sa place, vers le milieu. Les coachs s'accordent sur l'idée, pas sur les chiffres.
- La limite de deux gestes nouveaux par séance.
- Les pas au-delà du dernier palier : 8 % de durée en plus toutes les trois réussites, cinq fois au plus.
- Le plafond de chaque niveau, une difficulté de plus toutes les soixante séances (la durée d'un ou deux cycles d'entraînement), et le choix de ne jamais ouvrir seul les gestes de difficulté 5 : squat sur une jambe, pompe archer, équilibre en V.
- Le moment où le corps est chaud : 27 % de la séance, six minutes au plus. Deux minutes de suite sur les mains ou à plat ventre avant de changer.
- La part donnée à l'équilibre, et le tiers de la séance « Calme » donné au souffle.
- La difficulté donnée à chaque exercice, de 1 à 5, et son effort. L'échelle est dans `README.md`. Elle s'appuie sur deux repères que tout le monde a : ce qui reste en réserve, et si l'on peut encore parler, dont une revue montre qu'il situe bien l'intensité ([Bok et al. 2022](https://pubmed.ncbi.nlm.nih.gov/35507232/), résumé lu). Personne ne l'a mesurée exercice par exercice.
- Un poids de 1 kg ne renforce vraiment que sur un long bras de levier, bras tendus par exemple. Pour le dos, l'élastique est bien plus utile.

## Limites

- Les pratiques de coachs viennent de textes : livrets, manuels, entretiens, descriptions de cours. Les vidéos elles-mêmes n'ont pas pu être regardées.
- Aucun professionnel n'a relu les fiches. Une relecture par un kinésithérapeute et par un coach reste souhaitable avant de partager l'app plus largement.
- L'app ne sait pas si un exercice a été réussi, seulement s'il a été mené à son terme. Le bouton « plus facile / plus dur » et le ressenti corrigent ce manque.
- Les simulations supposent une personne qui suit les séances et les réussit presque toutes. En « Complet », les grands muscles atteignent le volume visé, sauf le grand dorsal, aux trois quarts environ : sans élastique, rien au sol ne remplace vraiment un tirage.
- Les étirements des jours exigeants atteignent la cible pour l'arrière des cuisses, le dos et la poitrine, environ les deux tiers pour les quadriceps, les fessiers et la nuque. Le jour de mobilité du programme, ou une séance de souplesse de temps en temps, comble l'écart.
- Quinze minutes restent quinze minutes : au bout de six mois, qui réussit tout fait des séries plus longues et plus dures, mais pas davantage de travail total. Au-delà, il faut allonger les séances ou une charge plus lourde.
