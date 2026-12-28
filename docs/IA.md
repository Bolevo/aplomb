# Aplomb : guide pour une IA

Une personne vous a donné cette page, avec une question, un problème ou une idée. Aplomb est une app web gratuite
de séances d'exercices guidées, en français : <https://bolevo.github.io/aplomb/>. Ce guide dit quoi faire selon sa
demande, et selon ce que vous savez faire.

- **Lire un fichier du dépôt** : `https://raw.githubusercontent.com/Bolevo/aplomb/main/<chemin>`
- **Tout prendre** : `git clone --depth 1 https://github.com/Bolevo/aplomb`

Répondez dans la langue de la personne, sans jargon : elle connaît l'app, pas le code. Ce qui s'écrit dans le
dépôt (issues, demandes de fusion, textes de l'app) est en français.

## 1. Quelle est la demande ?

| La personne veut | Ce que vous faites |
|---|---|
| Comprendre l'app | Répondre d'après [l'aide](https://bolevo.github.io/aplomb/aide.html) ([source](https://raw.githubusercontent.com/Bolevo/aplomb/main/app/aide.html)). Si la réponse n'y est pas, le dire, puis lire le code. Pas d'issue |
| Comprendre un exercice | Répondre d'après [l'encyclopédie](https://bolevo.github.io/aplomb/encyclopedie.html), qui cite ses sources. Une douleur ou une maladie se voit avec un professionnel de santé |
| Signaler un défaut | Une issue (partie 3) ; le corriger si vos moyens le permettent (partie 4) |
| Corriger un exercice | Une correction (partie 4), ou une issue |
| Ajouter un ou plusieurs exercices | [`docs/EXERCICE.md`](https://raw.githubusercontent.com/Bolevo/aplomb/main/docs/EXERCICE.md), ou une issue |
| Une fonction, un autre aspect | Une issue d'abord : l'app est volontairement dépouillée, et toute idée n'y entre pas |
| Sa propre version de l'app | Partie 5 |

Vérifiez d'abord que la chose n'existe pas déjà : un réglage, un exercice sous un autre nom
([la liste](https://raw.githubusercontent.com/Bolevo/aplomb/main/exercices/donnees/exercices.json), 250 Ko),
[une issue ouverte](https://github.com/Bolevo/aplomb/issues).

## 2. Que pouvez-vous faire ?

Une issue claire est utile ; une demande de fusion à refaire coûte plus qu'elle n'apporte. Chaque ligne demande aussi
ce que demandent celles du dessus. Descendez tant que la ligne vous décrit ; dans le doute, ne descendez pas.

| Vos moyens | Ce que vous pouvez livrer |
|---|---|
| Vous lisez ce guide, sans exécuter de code | Une réponse, une issue |
| Vous exécutez du code, même avec un modèle rapide (Haiku, Sonnet, Luna, Terra…) ou un effort faible | Une faute corrigée dans un texte seulement lu (première ligne du tableau, partie 4) |
| Vous êtes un modèle puissant (Opus, Fable, Sol, Astra…), réglé sur un effort élevé | Un défaut corrigé avec son essai, la fiche d'un exercice, une petite fonction déjà acceptée |
| Vous regardez les images que vous produisez | Le mouvement d'un exercice, un écran |
| Vous avez 8 Go de mémoire libre et Python 3.12 | La voix d'un texte nouveau ou changé |
| Vous êtes le modèle le plus puissant, à son effort maximal, et une personne regarde ou écoute chaque essai | Le corps et le visage de Nanou, le décor, la musique, une autre voix. Une issue d'abord |

(Noms de décembre 2026.) Si la demande dépasse vos moyens, faites l'issue, et dites à la personne quel genre
d'IA pourrait aller plus loin. Ne livrez pas un mouvement que vous n'avez pas regardé, ni un son que personne
n'a entendu, sans l'écrire.

## 3. Écrire une issue

1. **Demandez ce qui manque**, en une seule fois. Pour un défaut : ce qu'elle faisait, ce qui s'est passé, l'appareil
   et le navigateur, la version (tout en bas des réglages de l'app), une capture d'écran si elle en a une.
2. **Un sujet par issue.** Un titre qui se comprend seul : « Squat : la voix dit “montez” trop tôt ».
3. **Rien de personnel** : l'issue est publique. Ni nom, ni adresse, ni fichier exporté de l'app, qui contient ses
   séances. Rien sur sa santé : « la planche appuie trop sur les poignets », et non de quoi elle souffre.
4. **Séparez** ce qu'elle a constaté, ce que vous avez vérifié et ce que vous supposez.
5. **Montrez-lui le texte et attendez son accord** avant d'envoyer : il part en son nom.

Le corps, à alléger de ce qui ne sert pas :

```
**Constaté** (ou **Proposé**)
Pour un exercice : son nom, son identifiant, le texte ou le geste actuel, et ce qu'il devrait être.

**Pour le revoir**
1. …

**Appareil** : téléphone, navigateur, version de l'app

**Vérifié dans le code** : fichier et ligne, si vous l'avez lu
**Supposé** : …

Écrit avec <votre nom de modèle>, à la demande d'une personne qui utilise l'app.
```

Pour envoyer :

- vous avez accès à son compte GitHub : créez l'issue ;
- sinon, donnez-lui un lien qui la remplit, qu'elle n'a plus qu'à valider (il faut un compte GitHub, gratuit) :
  `https://github.com/Bolevo/aplomb/issues/new?title=<titre>&body=<texte>`, titre et texte encodés pour une adresse. Si
  le lien dépasse 6 000 signes, donnez le texte à coller ;
- sans compte GitHub : donnez-lui l'objet et le texte d'un message pour <bolevo.contact@gmail.com>.

## 4. Changer l'app et proposer le changement

1. `git clone`, une branche, Node 24, `npm ci`.
2. Lisez [`AGENTS.md`](https://raw.githubusercontent.com/Bolevo/aplomb/main/AGENTS.md) : les règles du dépôt, et comment vérifier.
   Puis le mode d'emploi du dossier que vous touchez.
3. Changez le moins possible, dans le style de ce qui entoure.
4. Vérifiez (tableau), puis `npm run typecheck`, `npm test` et, si `app/` a changé, `npm run build` et `npm run e2e`.
5. Poussez sur une copie (« fork ») du compte de la personne, avec son accord, et ouvrez la demande de fusion vers `main`. À la
   première, les essais de GitHub attendent l'accord du propriétaire : lancez-les chez vous.

| Vous changez | Où | À faire aussi |
|---|---|---|
| Un texte seulement lu : but, à éviter, plus facile, plus dur | `detail`, dans `exercices/donnees/exercices.json` | `npx vitest run exercices/tests/donnees.test.ts` |
| Un texte **dit** : nom, position, action, conseils, `dire`, accessoires, `app/paroles.json` | les mêmes fichiers | Sa voix (`audio/LISEZMOI.md`), sinon un essai échoue. Sans les moyens de la faire : une issue, avec le texte exact |
| Une dose, un effort, un niveau, une zone à ménager | la fiche de l'exercice ; « Noter un exercice », dans `exercices/README.md` | `npx vitest run exercices`, puis `npx vite-node exercices/outils/rapport.ts 180` avant et après |
| La composition des séances, la progression | `exercices/donnees/reglages.json`, puis `exercices/*.ts` | Les mêmes ; la raison dans `exercices/SOURCES.md` |
| Un geste de Nanou | `personnage/mouvements/` | « Le mouvement », dans `docs/EXERCICE.md` |
| L'anatomie, les précautions, les sources | `encyclopedie/fiches/<identifiant>.json` | Ouvrir et lire chaque source citée ; `npx vitest run encyclopedie` |
| Un écran | `app/src/ui/`, `app/src/styles.css` | `app/e2e/stable.spec.ts` ; regarder en 384 × 780 et en 1920 × 1080 ; l'aide, et ses images |
| Ce qui est gardé sur l'appareil | `app/src/donnees/` | Relire les anciens formats : personne ne perd ses séances |
| L'aide | `app/aide.html` | La regarder sur un téléphone et sur un grand écran |

Un défaut corrigé vient avec un essai qui échouait avant. Une demande de fusion traite un seul sujet et dit : ce qui
change pour la personne qui utilise l'app, pourquoi, ce que vous avez vérifié et comment, **ce que vous n'avez pas vérifié**, et
quel modèle a fait le travail.

Ce qui sera refusé : un compte, une mesure d'audience, un service en ligne ; un message de motivation ; un réglage de plus
sans vraie nécessité ; un contenu dont les droits ne sont pas clairs ; un essai affaibli pour qu'il passe.

## 5. Reprendre l'app de son côté

La licence MIT le permet, à condition de garder `LICENSE` et `NOTICE.md`. Il faut un compte GitHub, un modèle puissant à effort élevé
qui travaille dans un dossier (Claude Code, Codex ou un équivalent), Git et Node 24. Selon ce qu'on change ensuite :

| Pour | Il faut en plus |
|---|---|
| Regarder l'app et les mouvements | `npx playwright install chromium` |
| Refaire la voix | Python 3.12, 8 Go de mémoire libre |
| Refaire le corps de Nanou ou le chien | Python 3.13, `personnage/outils/requirements.txt` ; pas Blender |
| Refaire la musique | Python 3.12 et une banque de sons libre de 10 Go |

1. Copier le dépôt sur son compte (« Fork »), puis, dans la copie : onglet **Actions**, autoriser les essais ; **Settings**, **Pages**,
   **Source** : « GitHub Actions ».
2. **Actions**, « Pages », **Run workflow**. Une dizaine de minutes plus tard, l'app est à
   `https://<compte>.github.io/aplomb/`. Chaque changement de `main` la publie de nouveau, si tous les essais passent.
3. Changer ce qui désigne l'original : l'adresse e-mail et le nom de l'auteur dans `app/aide.html` ; le dépôt dans `package.json` (sur
   GitHub, l'aide prend d'elle-même l'adresse de la copie) ; les adresses de ce guide ; et, si l'app change de nom, ce que
   montre `git grep Aplomb`.
4. Les séances déjà faites ne suivent pas : Exporter, dans les réglages de l'ancienne adresse, puis Importer dans la nouvelle.
   Deux versions publiées par le même compte gardent chacune les siennes.
5. Pour recevoir les nouveautés de l'original : « Sync fork ».

Sans rien publier : `npm ci`, `npm run dev`, puis l'adresse qui s'affiche.

## 6. Avant de rendre la main

Dites à la personne, en quelques phrases : ce qui est fait, avec le lien ; ce qui ne l'est pas ; ce qu'elle doit encore faire
elle-même, s'il y a quelque chose. Une demande envoyée n'est pas une demande acceptée : la réponse viendra sur GitHub.
