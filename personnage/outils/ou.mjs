// Where things are in a pose: node personnage/outils/ou.mjs <ex> [phase] [avance] — bones (x, y, z in cm) and lowest points (mm).
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
registerHooks({
  resolve: (s, c, n) => n(/^\.\.?\//.test(s) && !/\.(ts|js|mjs|json)$/.test(s) ? s + (/mouvements$/.test(s) ? '/index.ts' : '.ts') : s, c),
  load: (u, c, n) => n(u, u.endsWith('.json') ? { ...c, importAttributes: { type: 'json' } } : c),
});
const { lireCorps } = await import('../corps.ts');
const b = readFileSync(new URL('../corps.bin', import.meta.url)); lireCorps(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
const { MOUVEMENTS } = await import('../mouvements/index.ts'), { compiler, poseA } = await import('../mouvement.ts'), { hauteurs, NOMS, resoudre } = await import('../solveur.ts');
const [ex, phase = 0, avance = 1] = process.argv.slice(2), E = resoudre(poseA(compiler(MOUVEMENTS[ex]), +phase, +avance));
for (const n of ['head', 'upperarm01', 'lowerarm01', 'wrist', 'upperleg01', 'lowerleg01', 'foot', 'toes']) console.log(n.padEnd(11), ...(n === 'head' ? [n] : [n + '.L', n + '.R']).map((k) => E.p[NOMS.indexOf(k)].map((v) => (v * 100).toFixed(1)).join(', ').padEnd(24)));
console.log(Object.entries(hauteurs(E)).map(([k, y]) => `${k} ${(y * 1000).toFixed(0)}`).join(', '));
