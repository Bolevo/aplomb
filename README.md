# Aplomb

Quinze minutes d’exercice par jour, à la maison : pilates, renforcement, abdominaux, souplesse, un
peu de cardio. On ouvre, on lance, on suit Nanou, on quitte.

- **L’app** : <https://bolevo.github.io/aplomb/>. Gratuite, sans compte, hors ligne une fois ouverte,
  sur téléphone, tablette, ordinateur et télévision.
- **L’aide** : <https://bolevo.github.io/aplomb/aide.html>
- **Les exercices en détail** : <https://bolevo.github.io/aplomb/encyclopedie.html>. Technique,
  muscles, précautions, sources.

L’historique et les réglages restent sur votre appareil : rien n’est envoyé.

## Signaler un problème, proposer un exercice ou une idée

[Écrire ici](https://github.com/Bolevo/aplomb/issues/new/choose), avec un compte GitHub (gratuit).
Une IA peut l’écrire pour vous, ou faire elle-même le changement : donnez-lui [`docs/IA.md`](docs/IA.md).

## Pour qui veut lire ou changer le code

| Dossier | Contenu |
|---|---|
| `app/` | l’app : écran, horloge, lecture du son, données de la personne, page d’aide |
| `exercices/` | exercices, progression, composition des séances (sans écran) |
| `personnage/` | le personnage 3D et ses mouvements |
| `audio/` | voix, sons de tempo, musique |
| `encyclopedie/` | la page détaillée des exercices, écrite à partir de leurs données, et sa bibliographie |
| `docs/` | [le guide pour une IA](docs/IA.md), [ajouter un exercice](docs/EXERCICE.md), [les interfaces entre ces dossiers](docs/CONTRAT.md) |

Il faut [Node.js](https://nodejs.org) 24. `npm ci`, puis `npm run dev` (essai), `npm test`, `npm run build`
(dans `dist/`), `npm run e2e` (l’app dans un navigateur). Les règles du dépôt : [`AGENTS.md`](AGENTS.md).

Chaque changement sur `main` est essayé, dans Chromium et dans WebKit (le moteur de Safari), puis publié
sur GitHub Pages. Un essai qui échoue retient la publication : la version en ligne reste la précédente.
Pour revenir en arrière : Actions, « Pages », une publication réussie, « Re-run all jobs » ; elle est
remplacée par la suivante, donc corriger ensuite `main`.

Navigateurs : Chrome et Edge 97, Safari 15.4, Firefox 104 ou plus récents. Les autres affichent une phrase
qui le dit (`app/index.html`).

## Licence

Le code, les modèles, les textes et les sons faits pour Aplomb sont sous licence [MIT](LICENSE). Ce qui vient
d’ailleurs garde la sienne : [`NOTICE.md`](NOTICE.md).

Aplomb montre des exercices, il ne remplace pas l’avis d’un professionnel de santé. Les fiches n’ont pas
encore été relues par un professionnel.
