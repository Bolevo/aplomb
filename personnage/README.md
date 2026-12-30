# Personnage

Le personnage 3D qui fait les exercices, et la pièce autour. L'app ne voit que `index.ts`
(voir `docs/CONTRAT.md`, section 2). La scène est une fonction du temps : elle n'a ni horloge ni boucle.

| Fichier | Rôle |
|---|---|
| `mouvements/` | **Les exercices**, en poses écrites à la main. C'est ici qu'on corrige ou ajoute un mouvement |
| `pose.ts` | Le vocabulaire des poses : quelques angles et points d'appui, en degrés et en mètres |
| `mouvement.ts` | Le passage d'une pose à l'autre, le miroir gauche / droite, et ce qui rend le geste vivant : le bassin mène, la tête et les bras libres suivent, l'équilibre, le souffle, le clignement |
| `passage.ts` | **D'un exercice à l'autre** : s'asseoir, se relever, se coucher, se retourner. Quelques poses connues relient les sept positions |
| `accessoires.ts`, `mouvements/accessoires.ts` | Haltères, élastique, coussin : leur forme, et comment chaque exercice s'en sert. D'un exercice au suivant, Nanou garde ce que les deux ont en commun (`enRoute`) ; elle ne le pose que le temps d'avoir les mains au sol |
| `solveur.ts` | D'une pose aux 68 os. Trouve seul le sol sous le corps |
| `chair.ts` | **Le corps est solide** : son épaisseur, mesurée sur le modèle, et les bras qui contournent les jambes et le buste |
| `peau.ts` | **Les mains sur la peau** : une main s'arrête sur la vraie peau du corps, et ses doigts s'ouvrent sur ce qu'ils rencontrent |
| `controle.ts` | Contrôle chiffré : ce qui s'enfonce, flotte, n'atteint pas sa cible, saute ou traverse le corps |
| `corps3d.ts` | Le maillage du corps et des cheveux ; les boucles suivent la tête avec un temps de retard, comme sur un ressort |
| `matiere.ts`, `ombres.ts`, `decor.ts` | Couleurs et lumière peinte, ombres douces au sol, pièce, tapis, plante |
| `choirzy.ts`, `choirzy.bin` | Choirzy, le petit Shih Tzu sur son coussin : il la regarde parfois, regarde ailleurs, pose la tête sur ses pattes, s'endort ; il dort toujours pendant les respirations allongées et assises |
| `durees.json` | Les secondes qu'il faut pour passer de chaque exercice à chaque autre (voir « Vérifier un passage ») |
| `corps.bin`, `squelette.json` | Le corps, fait par `outils/corps/modeler.py` (voir « Changer le design ») |

## Ajouter ou corriger un mouvement

1. Écrire la pose de départ et la pose de fin de chaque phase dans `mouvements/`, avec les mêmes `id` et le même ordre que dans `exercices/`. Partir d'une pose de `mouvements/bases.ts` et n'écrire que ce qui change.
2. Décrire le côté **D** : le côté **G** est déduit.
3. Regarder : `npx vite --config personnage/outils/vite.config.ts` puis http://localhost:5199.
4. Contrôler : `node personnage/outils/verifier.mjs mon-exercice` (vitesse, enfoncement), `node personnage/outils/verifier-corps.mjs mon-exercice` (équilibre, limites des articulations, membres qui se traversent), et `npm test`.

Un exercice de respiration l'écrit dans son mouvement : `souffle: 'ample'` (la poitrine bouge davantage) et `yeux: 'clos'`. Rien ne se déduit de son nom.

Les mouvements rythmés (phases d'une demi-seconde) sont dans `mouvements/cardio.ts`. Trois règles les gardent naturels : les phases sont liées (`lie`), donc rien ne s'arrête entre deux ; un pied est toujours décrit par sa place, au sol (`sol`) ou en l'air (`air`, `leve`), jamais par des angles d'un côté et une place de l'autre ; il se pose sur l'avant avant de porter le poids. `enlAir: true` autorise le corps à quitter le sol.

Une image de toutes les poses d'un coup : `node personnage/outils/planche.mjs sortie.jpg chat-vache pont:G@30,20`
(côté, puis rotation et hauteur du regard en degrés, facultatifs). Avec un accessoire en option : `squat-sumo+poids`.

## Le sol et le corps

Huit règles évitent que le corps lévite, se traverse ou se casse. Elles valent pour tous les mouvements, `npm test` les contrôle à 60 images par seconde.

- **Seul ce qui porte le corps règle sa hauteur** (`under` dans `solveur.ts`) : le buste et les cuisses, ou les jambes quand on est debout dessus. Une jambe levée qui redescend ne soulève donc jamais le corps ; si elle passe sous le sol, c'est elle qui se plie (`auDessus`).
- **D'un exercice à l'autre**, le bassin commence à monter avant d'en avoir besoin (`hausse` dans `passage.ts`), et les bras commencent à s'écarter avant de toucher le corps (`contours`). Les deux bouts d'un passage sont exactement la pose de l'exercice.
- **Sur le dos, les lombaires restent au tapis** : pour « tête et épaules décollées », la colonne plie dans le haut du dos (`haut: 1` dans une pose, `releve` dans `mouvements/dos.ts`). `dos.test.ts` mesure la hauteur du dos à chaque instant, et vérifie que l'enroulé complet se fait vertèbre par vertèbre.
- **Une main posée reste posée** : seul son coude bouge. Une main libre contourne la jambe ou le buste, par l'extérieur (`contourner` dans `chair.ts`). Une étape d'un passage (`VOIES` dans `passage.ts`) s'écrit avec le coude et le genou au-dessus du sol : ce qui est dessous est relevé tout droit, quitte à passer par la tête.
- **Une main se pose sur la peau, pas dedans** (`peau.ts`). Les volumes de `chair.ts` sont ronds et plus minces que le corps : ils écartent les bras, pas les mains. Une pose dit donc à peu près où va la main ; elle est ensuite mesurée contre la vraie peau, dans la position du moment, sort jusqu'à reposer dessus, et ses doigts s'ouvrent. Ce n'est pas à la pose de rattraper quelques millimètres. Les mains qui se tiennent l'une l'autre et celles posées au sol restent comme la pose les dit. Les pieds ne sont pas corrigés : deux pieds l'un contre l'autre s'écrivent avec leur épaisseur. `peau.test.ts` mesure chaque main sur le modèle entier.
- **Un bras passé dans l'espace entre les jambes** (`figure-quatre`) ressort par où il est entré : la main quitte la cuisse, revient au-dessus du ventre, sort par le côté, et la jambe se décroise ensuite (`lacher` dans `passage.ts`). Rien n'est à écrire dans le mouvement : une main et une cheville posées sur l'autre cuisse suffisent à le reconnaître.
- **Un coude, un poignet et une cheville restent ceux d'une vraie personne.** Une pose dit où vont la main et le pied, et comment ils sont tournés (`doigts`, `versPaume`, `pied`, `ouv`, `tranche`) : rien n'y oblige une articulation à pouvoir y arriver. `articulations.test.ts` refuse donc un avant-bras tourné de plus de 90°, un poignet plié de côté de plus de 40° ou une cheville tordue de plus de 36°. Entre deux poses, le coude s'écarte et le pied cède de lui-même (`aise` et `ankle` dans `solveur.ts`). Le dessus d'un pied posé au sol s'écrit `...DESSUS_DU_PIED` : la cheville ne s'aligne pas sur le tibia, le talon reste un peu levé. Une main libre s'écrit avec `paume`, qui suit le bras, et non avec `doigts`. Entre deux poses, une main qui se retourne roule autour de ses doigts (`rouler` dans `mouvement.ts`).
- **Une fesse suit la cuisse à moitié.** Chacune a son os (`upperleg00`, que le modèle de départ n'a pas : `modeler.py` l'ajoute), que `fesse` dans `solveur.ts` place à mi-chemin entre le bassin et la cuisse. Sans lui, une hanche très pliée emporte les fesses sous la cuisse : le bas du dos paraît coupé. `hanches.test.ts` le contrôle.
- Contourner ne rattrape pas un geste mal écrit : si la main traverse une cuisse de part en part, elle saute d'un côté à l'autre. Il faut alors écarter le bras (`ecart`, en degrés, pour un bras qui balance) ou ajouter une pose intermédiaire, comme dans `fente-rotation`.

Un instant précis, vu de deux côtés : `node personnage/outils/planche.mjs sortie.jpg genoux-hauts/monter-d/0.5 genoux-hauts/monter-d/0.5@60`.

## Vérifier un passage

- En images : `node personnage/outils/planche.mjs sortie.jpg "pont>chat-vache" --n=9 --cols=10`
- De près : `node personnage/outils/planche.mjs sortie.jpg "pont>chat-vache@1.5-2.5" --n=5 --cols=6` (entre deux secondes données)
- Les bras : `node personnage/outils/verifier-corps.mjs --bras` mesure 272 enchaînements (profondeur dans le corps, durée, secousses, mains derrière le dos), ou les siens : `--bras "pont>chat-vache"`
- En chiffres : `node personnage/outils/verifier-passages.mjs` (sauts, corps qui flotte ou s'enfonce, sur près de 200 enchaînements), ou avec les siens : `"pont:G>chat-vache"`
- Tels qu'on les voit : `node personnage/outils/seances.mjs` compose 180 séances comme l'app et mesure chacun de leurs enchaînements, à la vitesse où l'app les joue (trois à quatre minutes). Avec des noms d'exercices : seulement les leurs. C'est ce chiffre-là qui juge une correction
- Le poids : `node personnage/outils/verifier-corps.mjs --passages`, ou seconde par seconde avec `"pont>chat-vache" --tout`. Le corps doit toujours être porté : un pied, un genou ou une main à la fois quitte le sol.

Une articulation qui « saute » vient presque toujours d'un membre décrit par un point d'un côté et par des angles de l'autre, ou d'une pose que le corps ne peut pas tenir : `node personnage/outils/ou.mjs exercice` donne la place de chaque articulation.

**Après avoir changé un mouvement, un passage ou le corps** (même la seule tête) : `npx vite-node personnage/outils/durees.ts` récrit `durees.json` (trois minutes) ; un essai le rappelle en relisant un passage sur douze, et GitHub les relit tous avant de publier. Une ligne par exercice que l'on quitte, et une pour l'accueil ; dans chaque ligne, un nombre par exercice de `liste.json`, dans le même ordre, arrondi au dixième supérieur. Un exercice vers lui-même est son changement de côté ; sinon, un exercice à deux côtés se quitte à gauche et se prend à droite.

## Changer le design

Tout ce qu'il faut pour refaire les modèles est dans le dépôt. Une seule commande les reconstruit, en quelques secondes et sans Blender :

1. Une fois : `pip install -r personnage/outils/requirements.txt` (Python, numpy et scipy ; un autre Python : `PYTHON=chemin/python`).
2. Changer une source (tableau ci-dessous).
3. `node personnage/outils/refaire.mjs --ecrire` : refait `corps.bin`, `squelette.json` et `choirzy.bin`, puis contrôle tous les mouvements avec le nouveau corps.
4. Regarder de près (`corps/voir.mjs`, `chien/voir.mjs`), puis en situation (`planche.mjs`).
5. `npm test`, `npm run build`, et valider ensemble la source et le fichier `.bin`. Quelques nombres mesurés sur les modèles sont écrits à la main ailleurs (épaisseurs du corps, ombres, visage peint, place des cheveux, repères de Choirzy) : `corps.test.ts` échoue quand ils ne vont plus et nomme le fichier à reprendre.

Sans `--ecrire`, la commande compare seulement : elle échoue si un fichier `.bin` ne vient pas des sources du dépôt. Avec les versions de `requirements.txt`, les mêmes sources donnent le même modèle ; d'une machine à l'autre, le dernier chiffre d'une position peut changer (0,015 mm) et une forme plate du chien se découper en d'autres triangles, ce que la comparaison accepte.

| À changer | Où |
|---|---|
| Visage, silhouette, tenue (volumes) | `outils/corps/modeler.py` |
| Coiffure | `outils/corps/cheveux.py` |
| Yeux, sourcils, bouche, toutes les couleurs | `matiere.ts` (`PEINTURE`, `PALETTE`), sans rien reconstruire |
| Dessin de Choirzy, son relief | `outils/chien/dessin.py`, `outils/chien/modeler.py` |
| Vie de Choirzy | `choirzy.ts`, sans rien reconstruire |
| Pièce, tapis, plante | `decor.ts`, sans rien reconstruire |

## Le corps

Le corps part de la femme stylisée des « Human Base Meshes » de Blender Studio (licence CC0, https://www.blender.org/download/demo-files/, rubrique Asset Bundles). `outils/corps/base.npz` en contient le maillage et sa répartition sur les os. Le visage est celui de la sculpture, avec cinq gestes larges et rien de plus (`modeler.py`, « the face ») : pour le changer, modifier une de ces lignes plutôt que d'en ajouter une par-dessus. `ECHELLE` donne la taille de la tête à côté du corps ; les cheveux, les yeux et la peinture la suivent. La tenue est modelée par `modeler.py`, les cheveux par `cheveux.py` : quelques mèches guides, dessinées point par point de la raie à la pointe, portent une seule nappe souple, avec des boucles libres posées dessus.

Blender ne sert que pour repartir d'un autre corps de base, ou d'autres os : `blender -b --factory-startup <lot>.blend -P personnage/outils/corps/base.py` refait `base.npz`.

Les yeux, les sourcils, la bouche, les joues, la tenue et les reflets des cheveux ne sont pas dans le maillage : ils sont peints par `matiere.ts` (`PEINTURE`, couleurs dans `PALETTE`), et restent donc nets de près. Les cheveux sont peints aussi simplement que la tenue. Deux règles évitent les traits parasites sur téléphone : `fwidth` se calcule dans `main`, jamais dans un `if`, et ce qui passe des sommets aux pixels est `centroid`. L'ombre de la tête sur le cou (`ombreTete`, `ombres.ts`) les relie. C'est aussi `matiere.ts` qui incline un peu les cheveux vers le sol quand la tête se penche. La coupe garde sa forme et ne se retourne jamais, même tête en bas : une nappe de cheveux qui se retourne se plie en chemin et se lit comme un défaut. Pour la regarder image par image, pendant un exercice ou un passage : `node personnage/outils/corps/voir.mjs tete.jpg 230 230 "squat>chien-tete-bas=16" "chat-vache=4" --cols=8`.

La tête seule, de près et sous plusieurs angles : `node personnage/outils/corps/voir.mjs sortie.jpg 640 640 accueil@90,3 accueil@50,5 chien-tete-bas@0,5,0,0.7` (posture@tour,hauteur de l'œil,paupières,largeur ; 90 est de face ; la page de `vite` ouverte).

## Choirzy

Choirzy est un dessin qui a du relief. `outils/chien/dessin.py` contient le dessin : des formes plates, de la plus lointaine à la plus proche, comme dans un logiciel de dessin. `outils/chien/modeler.py` (numpy, scipy) pose chaque forme à sa vraie distance de l'œil (`RELIEF`, quelques points par morceau), tourne le coussin et écrit `choirzy.bin`. Comme la pièce ne pivote jamais, on le voit toujours de face : sous l'angle du dessin il est exactement le dessin, et vu d'un peu plus haut ou de plus bas ses morceaux glissent l'un devant l'autre comme ceux d'un vrai corps. Vu de bien plus haut, un relief s'aplatit : `choirzy.ts` l'incline alors vers l'œil (`uPenche`), et le doigt ne monte pas la caméra au-delà de 42° (`index.ts`). Tête couchée, sa poitrine s'enfonce derrière elle : la pièce `nuque` prolonge alors le dos jusqu'à la tête, et reste invisible tant que la tête est haute.

- Changer sa vie : `vie` dans `choirzy.ts`, une fonction pure du temps (une pause ou un saut dans la séance ne se voit pas). `POSTURES` dit l'ordre tête haute, tête posée, endormi, environ une minute chacun ; `REGARDS` dit où il regarde quand sa tête est haute, une fois sur quatre vers elle. Tout passe lentement, pour ne pas attirer l'œil pendant l'effort : `choirzy.test.ts` vérifie la vitesse de ses gestes et la part de chaque attitude.
- Le regarder seul : `node personnage/outils/chien/voir.mjs sortie.jpg` (la page de `vite` ouverte).

Il se tient au pied du mur, à droite ; la plante est à gauche. C'est la même disposition sur un écran droit et sur un écran large (`place` dans `index.ts`). Quand un membre passe devant lui pendant un exercice, il passe dans l'ombre, avec ses propres couleurs (`gene` dans `index.ts`, `uFond` dans `choirzy.ts`) pour que le mouvement reste lisible. S'il ne peut pas être chargé, la pièce s'affiche sans lui.

## Mesures

Sur un petit PC (Intel N95, puce graphique intégrée), temps médian par image, attente de la puce graphique comprise : 10 ms en 1280 × 720, 16 ms en 1080 × 2340, 14 ms en 1920 × 1080, et 10 ms en 1920 × 1080 avec `finesse(0.6)`. Le calcul de la pose prend 1 à 2 ms, les cheveux environ 1 ms, le corps entier 4 ms, la pièce 4 à 5 ms. Dessiner le corps avant la pièce n'y change rien. Pas encore mesuré sur un vrai téléphone ni sur une TV.
