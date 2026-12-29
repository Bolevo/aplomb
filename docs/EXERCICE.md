# Ajouter un exercice, de bout en bout

Un exercice, c'est une fiche, un mouvement de Nanou, une voix et une documentation, dans quatre dossiers. On peut
s'arrêter après l'étape 2 ou l'étape 3 et proposer ce qui est fait : la fiche attend la suite sans que l'app la voie, et tous les
essais passent. Pour savoir jusqu'où aller, voir « Que pouvez-vous faire ? » dans [`IA.md`](IA.md).

| Étape | Ce qu'on écrit | Ce qu'il faut |
|---|---|---|
| 1. Choisir | rien | connaître ce qui existe |
| 2. La fiche | `exercices/donnees/en-attente.json` | un modèle puissant |
| 3. Le mouvement | `personnage/mouvements/`, `liste.json`, `durees.json` | regarder des images |
| 4. La voix | `audio/voix/` | Python 3.12, 8 Go de mémoire, une oreille |
| 5. La publication | `exercices.json`, `encyclopedie/fiches/` | lire les sources, juger l'effet sur les séances |

Une personne qui n'est pas du projet s'arrête d'ordinaire à l'étape 2 ou 3 ; le propriétaire du dépôt fait la suite.

## 1. Choisir

- L'exercice existe-t-il déjà, sous un autre nom ou comme variante ? Chercher dans `exercices/donnees/exercices.json` (`nom`, `mouvement`,
  `muscles`) et dans les `noms` de `encyclopedie/fiches/`.
- Est-ce un nouveau geste, ou un cran de plus dans une lignée ? Une variante plus dure ou plus facile rejoint sa `lignee`, avec le `rang`
  qui convient ; `niveau` et `effort` n'y redescendent jamais. Glisser une variante au milieu décale le `rang` des suivantes, jamais leur `id`.
- Se fait-il seul, sur un tapis ou debout, avec au plus des poids légers, un élastique ou un coussin ?
- Que disent les coachs reconnus et les études ? `exercices/SOURCES.md` montre ce qu'on en attend. Lire ce que l'on cite.

## 2. La fiche

Partir de la fiche la plus proche et la changer. Le sens de chaque champ est dans `exercices/types.ts`, celui des notes dans
« Noter un exercice » de `exercices/README.md`. La liste de `en-attente.json` contient des fiches entières, comme `exercices.json`.

| Champ | À remplir |
|---|---|
| `id` | minuscules sans accent, tirets, pas de chiffre ; définitif une fois publié |
| `nom` | 24 signes au plus, sans anglais inutile |
| `lot` | 3 pour un ajout, 1 ou 2 s'il est indispensable |
| `style`, `famille`, `groupe`, `mouvement` | une valeur qui existe déjà ; `groupe` décide de sa place dans la liste et de son thème |
| `lignee`, `rang` | sa propre lignée, rang 1, ou la suite d'une autre, sans trou |
| `niveau`, `effort`, `cardio` | notés en se comparant à trois exercices voisins |
| `position` | une des sept positions de base, d'où l'exercice part et où il revient |
| `vue`, `mode`, `cotes`, `bilateral` | `bilateral` est vrai si `cotes` vaut `separes`, et seulement là |
| `materiel`, `option`, `accessoires` | une phrase par accessoire, la seule à le nommer ; mot pour mot celle d'un exercice où il se tient pareil |
| `sansTapis` | absent, sauf deux cas : `true` pour un exercice debout qui n'a d'intérêt que sans tapis ; `false` pour un exercice debout qui en demande un |
| `paroles` | `position` et `action` : 110 signes au plus. Deux à quatre `conseils` de 60 signes au plus |
| `detail` | `but`, `eviter`, `plusFacile`, `plusDur` : en minuscule, avec un point, sans nommer l'accessoire en option |
| `depart.pose`, `phases[].pose` | la pose à la **fin** de chaque phase, assez précise pour être dessinée : angles, appuis, hauteur |
| `phases[].s`, `souffle`, `dire` | des secondes dont la somme est entière ; on souffle à l'effort ; `dire` très court (« Montez. ») |
| `doses` | trois paliers croissants : cycles, ou respirations pour une tenue, par côté |
| `muscles`, `etire` | les identifiants de `encyclopedie/muscles.json` |
| `sollicite` | ce qu'il faut pouvoir ménager : `poignets`, `epaules`, `nuque`, `lombaires`, `genoux`, `impact`, `tete-en-bas` ; et `equilibre` |

Les textes sont dits à voix haute : vouvoiement, phrases brèves et concrètes, nombres en lettres, ni parenthèse ni chiffre, aucun mot dont
le masculin s'entend (« Asseyez-vous », pas « Assis »), aucun encouragement.

Vérifier : `npx vitest run exercices/tests/donnees.test.ts` (une seconde), puis `npx vitest run exercices` (une à deux minutes), qui compose des
séances avec les fiches en attente.

## 3. Le mouvement

1. Dans le fichier de `personnage/mouvements/` qui correspond à sa position (`cardio.ts` pour un geste rythmé), écrire la pose de départ
   et une entrée par phase, avec les `id` et l'ordre de la fiche. Partir du mouvement le plus proche et n'écrire que ce qui change. Le
   vocabulaire est dans `personnage/pose.ts` ; les règles, dans `personnage/README.md`. On décrit le côté droit, le gauche est son miroir.
2. Un accessoire en option s'ajoute dans `personnage/mouvements/accessoires.ts`.
3. Ajouter l'identifiant à `personnage/liste.json`, à sa place dans l'ordre alphabétique.
4. Mesurer : `node personnage/outils/verifier.mjs <id>` et `node personnage/outils/verifier-corps.mjs <id>`. Rien à redire : la première
   dit « 0 with remarks », la seconde n'écrit rien.
5. **Regarder**, à côté d'un exercice voisin :

   ```
   npx playwright install chromium          # une fois
   npx vite --config personnage/outils/vite.config.ts &
   node personnage/outils/planche.mjs ../planche.jpg pont <id> --n=2 --cols=6
   node personnage/outils/planche.mjs ../cote.jpg <id>@60 "pont><id>" "<id>>squat" --n=6 --cols=6
   ```

   Les mesures ne voient pas tout : une main au mauvais endroit, une tête cassée, un bras qui suit le buste alors qu'il devrait rester
   vertical. Comparer chaque image à la pose écrite dans la fiche, de profil et de trois quarts, puis l'arrivée et le départ.
6. `npx vite-node personnage/outils/durees.ts` (deux à trois minutes) récrit `durees.json`.
7. `npx vitest run personnage`, puis `npm test`.

La fiche est toujours en attente : c'est le bon moment pour ouvrir une demande de fusion, avec les images dans son texte.

## 4. La voix

`audio/LISEZMOI.md`, « Changer une consigne » : `voix.py` lit aussi `en-attente.json` et ne fait que les phrases qui manquent, avec la voix de l'app.
Passer ensuite `controler.py` et `mesurer.py`, et faire écouter le résultat : une transcription juste ne dit pas qu'une phrase est bien dite.

## 5. La publication

1. Déplacer la fiche, telle quelle, de `en-attente.json` à la fin de `exercices.json`.
2. Écrire `encyclopedie/fiches/<id>.json` (`encyclopedie/README.md`), ou ajouter l'identifiant à `encyclopedie/a-documenter.json`. Un exercice délicat pour
   une articulation entre aussi dans `encyclopedie/relire.json`.
3. Dire dans `exercices/SOURCES.md` pourquoi cet exercice, si le choix a sa raison.
4. `npx vite-node exercices/outils/rapport.ts 180`, avant et après : l'exercice sort-il, sans en chasser un autre ? Un exercice de plus change toutes
   les séances ; un essai de `exercices/tests/` peut passer juste sous son seuil (part d'un thème, dose de cardio). On règle alors l'exercice ou
   `reglages.json`. On ne touche au seuil que si la séance obtenue reste bonne, et on l'explique.
5. `npm run typecheck`, `npm test`, `npm run build`, `npm run e2e`. Puis, dans l'app, `./#exercice=<id>` : le lire, le regarder, le lancer.

## Retirer ou renommer

Un exercice publié est dans l'historique des personnes : son `id` ne change pas et ne sert jamais à un autre geste. Son nom et ses textes peuvent changer,
avec leur voix.
