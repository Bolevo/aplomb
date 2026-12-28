// Could a person be there? Balance, joints and crossing limbs, over every movement or over the ways between them.
//   node personnage/outils/verifier-corps.mjs                 every movement
//   node personnage/outils/verifier-corps.mjs squat pont      these movements
//   node personnage/outils/verifier-corps.mjs --passages      the ways between the seven positions
//   node personnage/outils/verifier-corps.mjs a:G>b c>d       these ways, second by second (--sol: what is near the floor, in mm; --tout: small remarks too)
//   node personnage/outils/verifier-corps.mjs --bras         the arms, on the way from every movement to its other side and to another one: how deep in the body, for how long
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';
const root = fileURLToPath(new URL('../..', import.meta.url));
const s = await createServer({ root, configFile: false, server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
const load = (f) => s.ssrLoadModule('/personnage/' + f);
const [{ lireCorps }, { MOUVEMENTS }, { compiler, poseA, poseVivante }, { chemin, surChemin }, { Etat, hauteurs, NOMS, resoudre }, { resoudrePassage, tenir }, { brasDedans, desequilibre, forces, traverse }, { qinv, rot, sub }] = [await load('corps.ts'), await load('mouvements/index.ts'), await load('mouvement.ts'), await load('passage.ts'), await load('solveur.ts'), await load('chair.ts'), await load('controle.ts'), await load('maths.ts')];
const b = readFileSync(root + '/personnage/corps.bin');
lireCorps(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
const COUDES = ['lowerarm01.L', 'wrist.L', 'lowerarm01.R', 'wrist.R'].map((n) => NOMS.indexOf(n));
/** How far a hand is behind the back, seen from the chest (m). */
const derriere = (E) => { const i = NOMS.indexOf('spine01'); return Math.max(...[1, 3].map((j) => -rot(qinv(E.q[i]), sub(E.p[COUDES[j]], E.p[i]))[2] - 0.05)); };
const E = new Etat(), arg = process.argv.slice(2), fin = arg.some((a) => a.includes('>')), noms = arg.filter((a) => !a.startsWith('--')).map((a) => a.replace(/:.*/, ''));
const mm = (o, k = 1000) => Object.entries(o).map(([n, v]) => [n, Math.round(v * k)]);
/** Worst value of each remark over a course. */
const suivre = () => {
  const w = new Map(), note = (n, v, at) => { const x = w.get(n); if (!x || v > x[0]) w.set(n, [v, at]); };
  return { w, voir(at, eq = 0.03) {
    const d = desequilibre(E); if (d > eq) note('balance', Math.round(d * 1000), at);
    for (const [n, v] of mm(forces(E), 1)) if (v > 2) note(n, v, at);
    for (const [n, v] of mm(traverse(E))) note(n, v, at);
  } };
};
/** Under these, it is only flesh against flesh or a step under way. */
const petit = (k, v) => !arg.includes('--tout') && (k === 'balance' ? v < 80 : k.includes('|') ? v < 58 : v < 25);
const dire = (n, w) => [...w].some(([k, [v]]) => !petit(k, v)) && console.log(`${n}: ${[...w].filter(([k, [v]]) => !petit(k, v)).sort((x, y) => y[1][0] - x[1][0]).map(([k, [v, at]]) => `${k} ${v} (${at})`).join(' | ')}`);
const bout = (x, first) => {
  const [n, cote = 'D'] = x.split(':'), m = MOUVEMENTS[n], c = compiler(m, cote);
  return { p: first ? poseA(c, c.phases.length - 1, 1) : poseA(c, 0, 0), tour: c.tour, oeil: c.oeil, position: m.position };
};
if (arg.includes('--bras')) {
  const noms = Object.keys(MOUVEMENTS), L = [], ips = 30;
  const voies = fin ? arg.filter((a) => a.includes('>')) : noms.flatMap((n, i) => [`${n}>${n}:G`, `${n}>${noms[(i * 37 + 11) % noms.length]}`]);
  for (const v of voies) {
    const [n, z] = v.split('>'), c = chemin(bout(n, true), bout(z, false)), N = Math.round(c.s * ips); let w = { fond: 0 }, s = 0, saut = 0, dos = 0, x = [];
    for (let k = 0; k <= N; k++) {
      const q = surChemin(c, k / N); resoudrePassage(q.p, q.sol, E); const b = brasDedans(E); if (b.fond > w.fond) w = { ...b, t: k / ips }; if (b.fond > 0.045) s += 1 / ips;
      dos = Math.max(dos, k && k < N ? derriere(E) : 0);
      x.push(COUDES.map((j) => [...E.p[j]])); if (k > 1) COUDES.forEach((_, j) => { saut = Math.max(saut, Math.hypot(...[0, 1, 2].map((a) => x[k][j][a] - 2 * x[k - 1][j][a] + x[k - 2][j][a]))); });
    }
    tenir(bout(n, true).p, E); const d0 = derriere(E); tenir(bout(z, false).p, E); L.push({ n: v, ...w, s, saut, dos: Math.max(0, dos - Math.max(0, d0, derriere(E))) });
  }
  console.log('hands behind the back on the way:', L.filter((l) => l.dos > 0.1).sort((a, b) => b.dos - a.dos).slice(0, 12).map((l) => `${l.n} ${(l.dos * 1000).toFixed(0)}`).join(', ') || 'none');
  const de = (m) => L.filter((l) => l.fond > m).length;
  console.log(`${L.length} ways; deeper than 80 mm: ${de(0.08)}, 60: ${de(0.06)}, 45: ${de(0.045)}; sum of the seconds beyond 45 mm: ${L.reduce((a, l) => a + l.s, 0).toFixed(1)}; worst jerk ${(1000 * Math.max(...L.map((l) => l.saut))).toFixed(0)} mm, mean ${(1000 * L.reduce((a, l) => a + l.saut, 0) / L.length).toFixed(1)}`);
  for (const l of L.sort((a, b) => b.fond - a.fond).slice(0, 24)) console.log(`${l.n}: ${l.ou ?? '-'} ${(l.fond * 1000).toFixed(0)} mm at ${(l.t ?? 0).toFixed(1)} s, ${l.s.toFixed(2)} s, jerk ${(l.saut * 1000).toFixed(0)}`);
} else if (!fin && !arg.includes('--passages')) for (const [n, m] of Object.entries(MOUVEMENTS).filter(([n]) => !noms.length || noms.includes(n))) {
  const c = compiler(m, 'D'), S = suivre();
  c.phases.forEach((f, i) => { for (let k = 0; k <= 8; k++) { tenir(poseVivante(c, i, k / 8), E); S.voir(`${f.id} ${(k / 8).toFixed(1)}`); } });
  dire(n, S.w);
}
// one plain exercise for each position, so that what is seen is the way itself
const TYPES = { debout: 'squat', 'quatre-pattes': 'chat-vache', ventre: 'cobra', cote: 'coquillage', dos: 'pont', assis: 'papillon', tailleur: 'respiration-assise' };
const pairs = fin ? arg.filter((a) => a.includes('>')) : arg.includes('--passages') ? Object.values(TYPES).flatMap((a) => Object.values(TYPES).filter((z) => z !== a).map((z) => `${a}>${z}`)) : [];
if (!arg.includes('--bras')) for (const p of pairs) {
  const [a, z] = p.split('>'), c = chemin(bout(a, true), bout(z, false)), n = Math.ceil(c.s * 12), S = suivre();
  for (let i = 0; i <= n; i++) {
    const q = surChemin(c, i / n); resoudrePassage(q.p, q.sol, E);
    const t = ((i / n) * c.s).toFixed(1) + ' s';
    if (fin && arg.includes('--sol')) console.log(t, Object.entries(hauteurs(E)).filter(([, y]) => y < 0.12).map(([k, y]) => `${k} ${(y * 1000).toFixed(0)}`).join('  '));
    if (fin) { const L = suivre(); L.voir(t); if (L.w.size) dire('  ', L.w); } else S.voir(t);
  }
  if (!fin) dire(`${p} (${c.s} s)`, S.w);
}
await s.close();
