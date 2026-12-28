# Encyclopédie

Une page, `encyclopedie.html`, qui dit tout de chaque exercice : pour qui veut mieux comprendre, et pour les
coachs et les médecins qui les contrôlent. En ligne : https://bolevo.github.io/aplomb/encyclopedie.html, et
`encyclopedie.html#squat` pour un exercice. L'app y renvoie et n'en importe rien.

La page est écrite à chaque construction du site. **Rien n'y est recopié** : ce que l'app sait déjà est lu dans
`exercices/`, ce que Nanou montre est pris dans `personnage/`. Ce dossier n'ajoute que ce qui manque.

| Fichier | Rôle |
|---|---|
| `fiches/<id>.json` | **La documentation d'un exercice** : anatomie, technique, erreurs, risques, précautions, vidéos |
| `precautions.json` | Les précautions communes : à tous les exercices, à ceux qui sollicitent une zone (genoux, poignets…), à ceux qui ont un trait en commun (tête en bas, dos enroulé, étirements…) |
| `sources.json` | La bibliographie, une seule entrée par source |
| `a-documenter.json` | Les exercices dont la documentation reste à écrire |
| `muscles.json` | Le nom, la place et le rôle de chaque muscle nommé dans les fiches de `exercices/` |
| `relire.json` | Ce qu'un professionnel devrait relire en premier |
| `types.ts` | Le sens de chaque champ |
| `page.ts` | Écrit la page, et calcule les exercices liés et leur fréquence |
| `images.ts`, `nanou.ts` | La liste des images de Nanou, et le script qui les prend |
| `ecran.ts`, `style.css` | Chercher, filtrer, imprimer, Nanou en mouvement ; l'aspect, à l'écran et sur le papier |
| `silhouette.svg` | Le corps de face et de dos ; chaque forme porte l'identifiant de son muscle |
| `liens.ts` | Rouvre chaque lien, signale ceux qui ont disparu et les études retirées par leur revue. À lancer à la main, deux fois par an |
| `../app/encyclopedie.html` | Le cadre de la page |

## Documenter un exercice

1. Lire `types.ts`, et une fiche déjà écrite.
2. Écrire `fiches/<id>.json`, et retirer l'exercice de `a-documenter.json`.
3. Un seul exercice par lignée est documenté en entier, celui dont les autres sont des variantes (la planche, la pompe).
   Dans les autres, `comme` le nomme, et ils ne disent que ce qui change. Trois à six bonnes sources par lignée ; s'il
   n'existe pas d'étude, l'écrire.
4. Une précaution qui vaut pour plusieurs lignées s'écrit une fois, dans `precautions.json`.
5. `npx vitest run encyclopedie`, puis `npm run dev` et regarder `/encyclopedie.html#<id>`.

Ce qui est affirmé sur le corps, un risque ou une précaution porte la marque de sa source, à la fin de la phrase :
`[cle]`, une entrée de `sources.json`. `[nous]` dit que c'est notre jugement ; la page l'écrit. Un essai refuse une
phrase sans marque.

**Une source se lit avant d'être citée.** On ouvre la page, on vérifie qu'elle dit bien ce qu'on lui fait dire, et
`lu` dit ce qui a été lu : la page, ou le résumé seulement. Pour une vidéo dont seuls le titre et la chaîne ont été
vérifiés, `titre` ; la page le dit au lecteur.

Quand un professionnel a relu un exercice, l'écrire dans `relu` avec sa qualité et la date, sans son nom s'il ne l'a pas
demandé : le dépôt est public.

## Se repérer dans la page

Ce qu'on voit se lit dans l'adresse (`ecran.ts`) : les filtres et « tout déplié » avant le `#`, un exercice après. Un
exercice s'ouvre seul, sous une barre qui dit son nom et ramène à la liste, là où on l'avait quittée ; le bouton Retour
aussi. **Rien ne saute sous le doigt** : ce qui s'ouvre se pose par-dessus la liste ou sous le bouton touché, un bouton qui
change de mot garde sa largeur, et l'exercice qu'on regarde reste en place quand tout se déplie.

Tout en haut, une bande mène à l'app ; c'est la même que celle de l'aide (`app/src/retour.ts`, `retour.css`). Dans l'app
installée, aucun navigateur n'entoure la page : la bande dit « Retour à l'app », reste en vue, et ramène là où l'on avait
laissé l'app. Dans un navigateur, elle dit « Ouvrir Aplomb » et défile avec la page.

## Un exercice nouveau ou changé

- **Texte, muscles, doses, variante** changés dans `exercices/` : rien à faire ici.
- **Mouvement** changé dans `personnage/` : rien à faire, les images sont reprises à chaque publication.
- **Exercice nouveau** : un essai demande sa documentation, ou son nom dans `a-documenter.json`.
- **Muscle nouveau** : `muscles.json`, une forme dans `silhouette.svg` et une ligne dans `style.css` ; un essai les réclame.

## Les images

`npm run nanou` prend une image par phase et par accessoire facultatif (une demi-minute pour tout), dans
`app/public/nanou/`, hors de Git ; `npm run nanou -- squat pont` ne reprend que celles-là. GitHub les refait à chaque
publication. Sans elles, la page garde tout son texte.

La page et ses images ne sont pas gardées d'avance sur les téléphones (`EN_LIGNE`, `vite.config.ts`) : elles se lisent
en ligne.

`npx vite-node encyclopedie/liens.ts` est à lancer de temps en temps, et avant de donner la page à relire.
