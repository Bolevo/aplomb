# Aplomb, guide pour qui modifie ce dépôt

Une app web de quinze minutes d'exercice par jour. On ouvre, on lance, on suit, on quitte.

Vous venez pour la demande d'une personne qui utilise l'app (question, défaut, exercice, idée, sa propre version) ?
Commencez par `docs/IA.md` : quoi faire selon la demande, et selon vos moyens.

## Où est quoi
- `docs/CONTRAT.md` : qui fait quoi, et les règles entre les dossiers. À lire d'abord.
- `docs/EXERCICE.md` : ajouter un exercice, de la fiche à la publication.
- `app/src/contrat.ts` : les types de ces interfaces, qui font foi.
- `exercices/README.md`, `personnage/README.md`, `audio/LISEZMOI.md` : chaque module, et comment le changer.
- `encyclopedie/README.md` : la page détaillée des exercices, écrite à partir de leurs données ; documenter un exercice.
- `app/src/choix.ts` : ce que la personne a choisi, et la séance qui en découle.
- `app/src/etat.ts` : l'état de l'app et l'horloge. `app/src/seance/` : la frise, les sons d'une séance, le
  bilan. `app/src/donnees/` : ce qui est gardé sur l'appareil. `app/src/ui/` : les écrans.

## Règles
- Textes à l'écran en français, brefs, sans encouragement. Apostrophe ’ et espaces insécables.
- L'écran reste dépouillé : pas de fenêtre, de réglage ni de texte dont on peut se passer. Ce qui se touche est
  posé sur une plaque ; ce qui n'en a pas ne se touche pas. L'aide est dans `app/aide.html`.
- Rien ne se déplace sous le doigt. Un bouton, un mot ou un message qui change ou apparaît a sa place gardée
  d'avance (`disabled` le cache sans la reprendre) ; dans ce qui défile, ce qu'on vient de toucher reste où il est
  (`app/src/ui/tenir.ts`). `app/e2e/stable.spec.ts` touche tous les boutons et mesure la place des autres.
- Tailles en `var(--k)` et `var(--u)` (`app/src/styles.css`), pour tenir du petit téléphone à la télévision.
  Tout bouton s'atteint aussi avec les flèches d'une télécommande.
- Un choix est gardé une seule fois, tel qu'il a été dit en dernier ; tout le reste se calcule à partir des
  choix. Rien à remettre à jour après un geste, et l'ordre des gestes ne change pas le résultat
  (`app/tests/choix.test.ts` le vérifie sur des suites tirées au hasard).
- L'historique d'une personne ne se perd jamais. Un nouveau format reprend l'ancien, et n'efface l'ancien
  qu'une fois le nouveau écrit. Un identifiant d'exercice publié ne change plus de sens.
- Tout ce qui est gardé sur l'appareil porte l'adresse où l'app est servie (`chez`, dans `app/src/donnees/garde.ts`) : deux
  copies de l'app sur un même site ne se touchent pas.
- Rien ne quitte l'appareil : ni compte, ni mesure d'audience, ni service extérieur.
- Dépôt public : aucune information personnelle, ni dans le code, ni dans les images.
- Rien sans licence claire. Ce qui vient d'ailleurs est nommé dans `NOTICE.md` et à la fin de l'aide.

## Vérifier
1. `npm run typecheck` et `npm test` (deux minutes ; un seul dossier : `npx vitest run exercices`).
2. `npm run build`, puis `npm run e2e`. Avec `CI=1`, sans 3D, comme sur GitHub : plus rapide, et d'autres défauts
   apparaissent. Ne pas construire pendant que des essais tournent. `PW_PORT` réutilise un `vite preview` déjà lancé.
3. Regarder ce qui a changé, au moins en 384 × 780 et en 1920 × 1080.
4. Un texte dit qui change demande son enregistrement (`audio/LISEZMOI.md`).
5. L'aspect a changé : refaire les images de l'aide, `node app/outils/captures.mjs`.

WebKit n'est essayé que sur GitHub, sauf à l'installer (`npx playwright install --with-deps webkit`, puis
`MOTEUR=webkit npm run e2e`). Le son et la fluidité d'un vrai téléphone ne se vérifient que sur un vrai téléphone.

## Publier
Une branche, une demande de fusion ; `main` se publie seul quand tous les essais passent (`README.md`). L'adresse du dépôt
est dans `package.json` ; construite sur GitHub, l'app prend celle du dépôt où elle se trouve.
