// Height of the lowest point of every part (mm) at the end of each phase: what should lie on the floor and does not.
//   node personnage/outils/hauteurs.mjs exercise …
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';
const root = fileURLToPath(new URL('../..', import.meta.url));
const s = await createServer({ root, configFile: false, server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
const load = (f) => s.ssrLoadModule('/personnage/' + f);
const [{ lireCorps }, { MOUVEMENTS }, { compiler, poseA }, { Etat, hauteurs, resoudre }] = [await load('corps.ts'), await load('mouvements/index.ts'), await load('mouvement.ts'), await load('solveur.ts')];
const b = readFileSync(root + '/personnage/corps.bin'); lireCorps(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
for (const n of process.argv.slice(2)) {
  const c = compiler(MOUVEMENTS[n], 'D'), E = new Etat();
  c.phases.forEach((f, i) => { resoudre(poseA(c, i, 1), E); console.log(n, f.id, Object.entries(hauteurs(E)).filter(([, y]) => y < 0.09).map(([k, y]) => `${k} ${(y * 1000).toFixed(0)}`).join('  ')); });
}
await s.close();
