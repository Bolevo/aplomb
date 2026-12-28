// Prend les images de Nanou : chaque pose de chaque exercice, telle que l'app la montre, sans la plante ni le chien.
//   npm run nanou            toutes, dans app/public/nanou/ (hors de Git) : `npm run dev` et `npm run build` les y trouvent
//   npm run nanou -- squat   seulement celles-ci
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { EXERCICES } from '../exercices/index';
import { HAUTEUR, imagesDe, LARGEUR, vignette } from './images';

const depot = fileURLToPath(new URL('..', import.meta.url));
const dossier = `${depot}app/public/nanou/`;
const voulus = process.argv.slice(2);
const exos = Object.values(EXERCICES).filter((e) => !voulus.length || voulus.includes(e.id));
if (!exos.length) throw new Error(`Aucun exercice ne s'appelle ainsi : ${voulus.join(', ')}`);

const page = `<!doctype html><canvas id="c"></canvas><script type="module">
import { creerScene } from '/personnage/index.ts';
window.scene = await creerScene(document.querySelector('#c'), true);
document.title = 'pret';
</script>`;
const serveur = await createServer({
  root: depot, configFile: false, logLevel: 'error', cacheDir: `${depot}node_modules/.vite-nanou`, server: { port: 5198 },
  plugins: [{ name: 'page', configureServer: (s) => () => s.middlewares.use((_q, r) => { r.setHeader('content-type', 'text/html'); r.end(page); }) }],
});
await serveur.listen();
const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
try {
  const p = await b.newPage();
  const erreurs: string[] = [];
  p.on('pageerror', (e) => erreurs.push(e.message));
  await p.goto(serveur.resolvedUrls!.local[0]!);
  await p.waitForFunction(() => document.title === 'pret', null, { timeout: 60_000 }).catch(() => { throw new Error(`La scène ne s'ouvre pas. ${erreurs.join(' ')}`); });
  if (!voulus.length) rmSync(dossier, { recursive: true, force: true });
  mkdirSync(dossier, { recursive: true });
  let n = 0, octets = 0;
  for (const e of exos) {
    const l = imagesDe(e);
    const rendues = await p.evaluate(async ({ l, L, H }) => {
      const scene = (window as any).scene, c = document.querySelector('canvas')!;
      const petit = Object.assign(document.createElement('canvas'), { width: L / 4, height: H / 4 });
      const webp = (x: HTMLCanvasElement) => x.toDataURL('image/webp', 0.82).split(',')[1]!;
      if (!scene.connait(l[0]!.ex)) return null;
      scene.cadrer(L, H, { haut: 14, droite: 14, bas: 14, gauche: 14 });
      const grandes = l.map((i) => {
        scene.montrer({ ex: i.ex, phase: i.phase, avance: i.avance, souffle: 0.5, t: 0.8, avec: i.avec }); // (at 0.8 s her eyes are open)
        scene.rendre();
        const d = webp(c);
        if (i === l[0]) petit.getContext('2d')!.drawImage(c, 0, 0, L / 4, H / 4);
        return d;
      });
      return [...grandes, webp(petit)];
    }, { l, L: LARGEUR, H: HAUTEUR });
    if (!rendues) throw new Error(`Nanou ne connaît pas « ${e.id} »`);
    [...l.map((i) => i.f), vignette(e.id)].forEach((f, i) => {
      const image = Buffer.from(rendues[i]!, 'base64');
      if (image.length < 500) throw new Error(`${f} est vide`);
      writeFileSync(dossier + f, image);
      n++, (octets += image.length);
    });
  }
  if (erreurs.length) throw new Error(erreurs.join('\n'));
  console.log(`${n} images de ${exos.length} exercices, ${(octets / 1e6).toFixed(1)} Mo, dans app/public/nanou/`);
} finally {
  await b.close();
  await serveur.close();
}
