# Audio

Tout ce qu'on entend dans l'app. L'app lit quatre index (`voix/`, `sons/`, `souffles/`, `musique/`) et rien d'autre ; la lecture, le mixage et la pause sont chez elle.

| Dossier | Contenu | Refaire |
|---|---|---|
| `voix/` | une phrase par fichier, `index.json` | `outils/voix/voix.py` |
| `sons/` | bols, gouttes, carillons, clochettes : les signaux de séance | `outils/musique/sons.py` |
| `souffles/` | la respiration qui suit le mouvement, de 1 à 6 secondes | `outils/musique/souffles.py` |
| `musique/` | trois ambiances × quatre plages (éveil, corps, élan, retour), et le bruit brun | `outils/musique/composer.py` |
| `mesures.json` | durée, niveau, crête, boucle de chaque fichier, vérifiés par `audio/tests` | `outils/mesurer.py` |

Ne pousser un rendu qu'une fois retenu : Git garde tous les autres pour toujours, 29 Mo pour la musique et 14 pour la voix. Après tout rendu, lancer `outils/mesurer.py` (environnement de `outils/dependances.txt`) : un fichier non mesuré, au mauvais niveau ou dont la boucle se referme mal fait échouer le test. Dans l'app construite, Vite réunit les fichiers identiques (`depart-1` et `compte-5`) : en chercher un par son nom peut ne rien donner.

## Changer une consigne

Corriger le texte dans `exercices/donnees/exercices.json` ou `app/paroles.json`, puis relancer `voix.py` : seules les phrases modifiées sont refaites. Tant que ce n'est pas fait, l'app reste muette sur ces phrases, et le test de `audio/tests` échoue en les nommant. Une prononciation à corriger se note dans `voix/corrections.json`, sans toucher au texte affiché :

```json
{ "Le texte exact.": { "dire": "Ce qu'il faut lire.", "graine": 1, "autres": [7, 12] } }
```

`graine` désigne la prise retenue : en changer en demande une autre. `autres` : des prises de plus pour une phrase qui revient souvent, que l'app dit à tour de rôle.

Installation (une fois, 8 Go de mémoire vive libre, carte graphique facultative) :

```
uv venv --python 3.12 .venv-voix
uv pip install --exclude-newer 2026-12-28 -p .venv-voix/bin/python -r audio/outils/voix/dependances.txt
```

(`--exclude-newer` fige aussi les dépendances des dépendances ; sans lui, une version sortie depuis peut tout arrêter.)

Chaque phrase est réécoutée par un modèle de transcription ; si le texte entendu diffère, elle est refaite, jusqu'à quatre prises. La liste des phrases douteuses s'affiche avec « ?? ». Si le modèle écrit un homophone (« le sang » pour « le cent »), `entendu` l'accepte dans `corrections.json`.

Une transcription corrige d'elle-même ce qu'elle entend : elle a laissé passer « Pinchez » pour « Penchez ». Un second contrôle, à faire après tout ajout, compare la prononciation son par son et mesure le naturel, la clarté, le débit, la hauteur et les bords :

```
uv venv --python 3.12 .venv-controle
uv pip install --exclude-newer 2026-12-28 -p .venv-controle/bin/python -r audio/outils/voix/dependances-controle.txt

.venv-controle/bin/python audio/outils/voix/controler.py --liste a-reprendre.json            # ce qui est douteux
.venv-voix/bin/python audio/outils/voix/voix.py --prises 6 --liste a-reprendre.json --dossier prises
.venv-controle/bin/python audio/outils/voix/controler.py --prises prises                      # pose la meilleure prise ; --autres 2 en garde deux de plus
.venv-voix/bin/python audio/outils/voix/voix.py --index
```

Il signale aussi des liaisons justes qu'espeak-ng n'attend pas : lire la liste avant de tout refaire. La clarté est la part des harmoniques sur le bruit, dans les voyelles seulement : mesurée sur le mot entier, elle accuse les « ch » et les « s ».

### Prises brutes

Le son tel que le modèle le rend est gardé à part, dans `voix/brutes/` (hors de Git, ou dossier désigné par `VOIX_BRUTES`) ; le fichier livré en est tiré par un traitement qui prend une seconde. Pour changer un niveau ou une marge de `voix/reglages.json`, relancer `voix.py` : les phrases qui ont leur brute sont retraitées sans rien recalculer. Une phrase dont la brute n'est pas là reste telle quelle, ou se refait entière.

C'est la seule façon de retrouver une prise. Une même graine ne suffit pas : essayée seule, puis dans un lot de quatre et de huit, la même phrase avec la même graine a donné trois prises différentes, et la précision du calcul change aussi avec le processeur. Garder les siennes, donc, tant qu'on travaille sur la voix.

## Vérifier l'équilibre d'une séance

`outils/seance/enregistrer.mjs` joue une séance dans l'app et enregistre à part la voix, les sons, la musique et la sortie ; `outils/seance/mesurer.py` dit si chaque son s'entend à sa place, au casque et sur un haut-parleur de téléphone. À refaire quand la musique, les signaux ou les volumes de `app/src/son/moteur.ts` changent.

## Changer de voix

`voix/reglages.json` désigne un son de référence d'une dizaine de secondes et son texte exact. En changer refait toutes les phrases (environ une heure et demie sur quatre cœurs, sans carte graphique).

La voix actuelle est un mélange de deux autres, fait avec `outils/voix/melange.py` : même timbre à mi-chemin, sans l'attaque rauque ni l'aigu bruité de la première.

## Respiration

Une consigne de plus de `souffle_signes` signes commence par une inspiration : celle que la voix a prise d'elle-même, sinon une autre de la même voix (`voix/reference/souffles/`). Un repère court (« Soufflez. ») commence net, car il tombe sur un temps. Dans l'index, `tete` est la durée avant le premier mot.

Pendant le mouvement, `souffles/index.json` donne pour chaque durée quatre inspirations et quatre expirations. Elles sont recalculées à la bonne longueur à partir des résonances de vraies respirations, vingt décibels sous la voix quelle que soit leur durée : plus doux, les souffles lents disparaissaient sous la musique.

## Musique et sons

`VCSL` désigne une copie de https://github.com/sgossner/VCSL (environ 10 Go), révision `7f9e4b50cf48d03092cbcb8091c77bc67cd81409` :

```
uv venv --python 3.12 .venv-son
uv pip install --exclude-newer 2026-12-28 -p .venv-son/bin/python -r audio/outils/dependances.txt
VCSL=~/sgossner/vcsl .venv-son/bin/python audio/outils/musique/composer.py --seulement source-corps
```

Un temps dure exactement une seconde, calé sur le début du fichier. Une plage est circulaire : le fichier ajoute six secondes identiques à son début, donc `boucle` tombe juste avec un tampon en mémoire comme avec deux lecteurs en fondu. Le retour au calme dure 320 secondes, les autres de 128 à 192 : c'est la plage des séances douces, qui y passent jusqu'à vingt minutes. Dans une ambiance, les quatre plages ont la même gamme et s'enchaînent en fondu à tout moment. Les signaux sont en si et fa dièse, notes communes aux trois gammes.

Les battements n'ont pas de fichier : `musique/index.json` donne leurs notes, une par oreille, et leur niveau, et l'app les produit. Une note tenue ne supporte pas le raccord d'une boucle : deux lecteurs calés à 8 ms près suffisent pour la musique, mais s'annulent sur une note dont la période est de 4 ms.

Le décompte (`depart-3` à `1`, `compte-5` à `1`) a un timbre que la musique n'emploie jamais : une petite clochette de métal, sèche, au-dessus des mélodies. Trois notes montent avant l'effort ; cinq redescendent deux par deux avant la fin. Ne pas mettre de clochettes dans la musique.

## Ce que dit la recherche, et ce qu'on en fait

- **Musique lente.** C'est l'effet le mieux établi : sur 24 essais randomisés, la musique augmente l'activité parasympathique (HFnu +7, preuve modérée), surtout chez des personnes stressées et sur des séances de moins de 30 minutes ([Zhang et al., 2026](https://pmc.ncbi.nlm.nih.gov/articles/PMC12976007)). D'où la place donnée à la musique elle-même. Pendant l'effort, elle rend l'exercice plus agréable (g = 0,40, 59 études, [méta-analyse 2025](https://pubmed.ncbi.nlm.nih.gov/41395737/)).
- **Bruit brun.** Pas d'effet propre démontré : blanc, rose et brun ne diffèrent pas sur l'éveil mesuré à la pupille ([prépublication 2025](https://www.biorxiv.org/content/10.1101/2025.06.11.659177.full.pdf), 31 personnes). Il masque les bruits de la maison, et certains l'aiment : c'est une couche très basse, facultative.
- **Battements binauraux.** Résultats positifs mais fragiles : petites études, peu d'aveugle, certitude faible à modérée ([revue 2025](https://www.cambridge.org/core/journals/acta-neuropsychiatrica/article/music-and-binaural-beat-interventions-for-young-adults-a-systematic-review-of-effects-on-anxiety-sleep-and-cognition/4282E1152FD3EACA5DF8304935165202)). Ils n'existent qu'au casque. Couche facultative, 10 Hz pendant l'effort et 6 Hz au retour au calme, accordée sur la musique. L'app ne doit rien en promettre.

## Droits

- Voix : [Qwen3-TTS](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-Base), licence Apache 2.0. La voix a été décrite en mots, elle n'imite personne. C'est une voix de synthèse, à dire dans la page d'aide.
- Instruments : [Versilian Community Sample Library](https://github.com/sgossner/VCSL), CC0 (domaine public).
- Respirations de départ (`outils/musique/souffles/`) : la voix elle-même, et trois sons CC0 de Freesound réunis dans FSD50K : [18631](https://freesound.org/s/18631/) (Walter_Odington), [65619](https://freesound.org/s/65619/) (otherthings), [398944](https://freesound.org/s/398944/) (carroll27).
- Bols, bois, vagues, chœur, salle, compositions : calculés par les scripts de ce dossier.
