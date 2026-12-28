// Numbers on every movement: what sinks into the mat, what floats, limbs asked too far, jumps.
//   npx vite-node is not needed: node runs the TypeScript sources through Vite's module runner.
//   node personnage/outils/verifier.mjs [exercise …]
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';
const root = fileURLToPath(new URL('../..', import.meta.url));
const s = await createServer({ root, configFile: false, server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
const load = (f) => s.ssrLoadModule('/personnage/' + f);
const { controler } = await load('controle.ts'), { lireCorps } = await load('corps.ts'), { MOUVEMENTS } = await load('mouvements/index.ts');
const b = readFileSync(root + '/personnage/corps.bin');
lireCorps(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
const names = process.argv.length > 2 ? process.argv.slice(2).map((a) => a.replace(/[:@].*/, '')) : Object.keys(MOUVEMENTS);
const lire = (f) => JSON.parse(readFileSync(root + '/exercices/donnees/' + f, 'utf8')), list = [...lire('exercices.json'), ...lire('en-attente.json')], durees = (n) => list.find((e) => e.id === n)?.phases.map((p) => p.s);
let bad = 0;
for (const n of names) {
  const d = controler(MOUVEMENTS[n], 'D', durees(n)), g = controler(MOUVEMENTS[n], 'G', durees(n));
  if (d.length || g.length) { bad++; console.log(`${n}: ` + d.join(' | ')); if (g.length !== d.length) console.log(`   on the G side: ` + g.join(' | ')); }
}
console.log(`${names.length} movements, ${bad} with remarks`);
await s.close();
