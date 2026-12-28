// Numbers on the ways between exercises: jumps, bodies off the floor or through it.
//   node personnage/outils/verifier-passages.mjs            a spread of pairs, every position to every other
//   node personnage/outils/verifier-passages.mjs a>b a:G>b  these ones
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';
const root = fileURLToPath(new URL('../..', import.meta.url));
const s = await createServer({ root, configFile: false, server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
const load = (f) => s.ssrLoadModule('/personnage/' + f);
const [{ lireCorps }, { MOUVEMENTS }, { compiler, poseA }, { chemin, surChemin }, { Etat, hauteurs, resoudre, NOMS }, { resoudrePassage }] = [await load('corps.ts'), await load('mouvements/index.ts'), await load('mouvement.ts'), await load('passage.ts'), await load('solveur.ts'), await load('chair.ts')];
const b = readFileSync(root + '/personnage/corps.bin');
lireCorps(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));

const groups = {};
for (const [n, m] of Object.entries(MOUVEMENTS)) (groups[m.position] ??= []).push(n);
let pairs = process.argv.slice(2).map((a) => a.split('>'));
if (!pairs.length) {
  let r = 7; const pick = (l) => l[(r = (r * 1103515245 + 12345) & 0x7fffffff) % l.length];
  for (const A of Object.values(groups)) for (const B of Object.values(groups)) for (let i = 0; i < 4; i++) pairs.push([`${pick(A)}:${i & 1 ? 'G' : 'D'}`, `${pick(B)}:${i & 2 ? 'G' : 'D'}`]);
}
const JOINTS = ['head', 'root', 'wrist.L', 'wrist.R', 'foot.L', 'foot.R', 'lowerleg01.L', 'lowerleg01.R', 'lowerarm01.L', 'lowerarm01.R', 'finger3-2.L', 'finger3-2.R', 'toes.L', 'toes.R'].map((n) => [n, NOMS.indexOf(n)]);
const bout = (x, first) => {
  const [n, cote = 'D'] = x.split(':'), m = MOUVEMENTS[n], c = compiler(m, cote);
  return { p: first ? poseA(c, c.phases.length - 1, 1) : poseA(c, 0, 0), tour: c.tour, oeil: c.oeil, position: m.position };
};
const E = new Etat(), all = [];
for (const [a, z] of pairs) {
  const c = chemin(bout(a, true), bout(z, false)), n = Math.ceil(c.s * 30), w = { vite: [0], flotte: [0], enfonce: [0], monte: [0] };
  const note = (k, v, t, what) => { if (v > w[k][0]) w[k] = [v, `${t.toFixed(1)} s`, what]; };
  let last = null;
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * c.s; resoudre(surChemin(c, i / n).p, E);
    const y0 = E.p[0][1], sunk = Object.entries(hauteurs(E)).sort((x, y) => x[1] - y[1])[0][0]; const q = surChemin(c, i / n); resoudrePassage(q.p, q.sol, E);
    note('monte', (E.p[0][1] - y0) * 1000, t, sunk); // the whole body had to rise
    const h = Object.entries(hauteurs(E)), legs = h.filter(([k]) => !/bras|main/.test(k)), low = Math.min(...legs.map((x) => x[1]));
    note('flotte', low * 1000, t, 'body');
    for (const [k, y] of h) note('enfonce', -y * 1000, t, k);
    const now = JOINTS.map(([, j]) => [...E.p[j]]);
    if (last) now.forEach((p, j) => note('vite', Math.hypot(...p.map((x, q) => x - last[j][q])) * 30 * 100, t, JOINTS[j][0]));
    last = now;
  }
  all.push({ n: `${a}>${z}`, w });
}
for (const [k, max, unit] of [['vite', 220, 'cm/s'], ['flotte', 40, 'mm'], ['enfonce', 30, 'mm'], ['monte', 40, 'mm']]) {
  const l = all.filter((x) => x.w[k][0] > max || process.argv.length > 2).sort((x, y) => y.w[k][0] - x.w[k][0]);
  console.log(`${k}: ${l.length} of ${all.length} over ${max} ${unit}`);
  for (const x of l.slice(0, process.argv.length > 2 ? 99 : 24)) console.log(`   ${x.n}  ${x.w[k][0].toFixed(0)} at ${x.w[k].slice(1).join(' ')}`);
}
await s.close();
