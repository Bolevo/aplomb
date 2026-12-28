# Ce qu'Aplomb utilise, et sous quelles licences

Aplomb lui-même (le code, les exercices et leur documentation, les mouvements, la musique, les outils) est sous licence
MIT : [`LICENSE`](LICENSE). Ce qui suit vient d'ailleurs et garde sa propre licence. Tout est livré avec l'app et sert sur
l'appareil ; aucun service en ligne.

## Dans l'app

| Bibliothèque ou fichier | Sert à | Licence |
|---|---|---|
| [three.js](https://threejs.org) | dessiner la 3D | MIT |
| [Preact](https://preactjs.com), Preact Signals | l'interface | MIT |
| [idb-keyval](https://github.com/jakearchibald/idb-keyval) | garder les données sur l'appareil | Apache 2.0 |
| [Workbox](https://github.com/GoogleChrome/workbox) (vite-plugin-pwa) | le fonctionnement hors ligne | MIT |
| [Gabarito](https://github.com/naipefoundry/gabarito) | la police de caractères | SIL OFL 1.1 |
| [Human Base Meshes](https://www.blender.org/download/demo-files/), Blender Studio | le corps d'où Nanou est modelée (`personnage/outils/corps/base.npz`) | CC0 1.0 |
| [Versilian Community Sample Library](https://github.com/sgossner/VCSL) | les instruments de la musique et des signaux | CC0 1.0 |
| Freesound [18631](https://freesound.org/s/18631/) (Walter_Odington), [65619](https://freesound.org/s/65619/) (otherthings), [398944](https://freesound.org/s/398944/) (carroll27) | les respirations de départ (`audio/outils/musique/souffles/`) | CC0 1.0 |
| [react-native-body-highlighter](https://github.com/HichamELBSI/react-native-body-highlighter), © 2022 Hicham ELABBASSI | le dessin des muscles, dans l'encyclopédie | MIT ([texte](encyclopedie/LICENCE-silhouette.txt)) |

## Pour la fabriquer

| Outil | Sert à | Licence |
|---|---|---|
| [Qwen3-TTS](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-Base) | la voix, enregistrée d'avance ; décrite en mots, elle n'imite personne | Apache 2.0 |
| Vite, Vitest, vite-node, marked | construire et essayer l'app, écrire l'encyclopédie | MIT |
| TypeScript, Playwright | vérifier l'app | Apache 2.0 |

Les outils Python de la voix, de la musique et des modèles sont nommés, avec leur version, dans `audio/outils/` et
`personnage/outils/requirements.txt` ; ils ne sont pas livrés avec l'app.

Les études, les institutions et les vidéos citées par l'encyclopédie appartiennent à leurs auteurs : elle les résume et
y renvoie, sans les reproduire.
