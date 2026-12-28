// The ways really met: months of sessions are made as the app makes them, and every way from one exercise to the next is
// played at the speed the app gives it. What is seen every day weighs more than what is seen once.
//   node personnage/outils/seances.mjs                 the figures, and the worst ways
//   node personnage/outils/seances.mjs avion torsion   only the ways from or to these exercises
//   … --tout=30   how many ways are listed under each title
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
const root = fileURLToPath(new URL('../..', import.meta.url)), IPS = 30;
const s = await createServer({ root, configFile: false, server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
const L = (f) => s.ssrLoadModule(f);
const [{ lireCorps }, { MOUVEMENTS, NEUTRE }, { compiler, poseA }, { chemin, surChemin }, { Etat, hauteurs, NOMS }, { resoudrePassage }, { brasDedans }, { simuler }, F] = [await L('/personnage/corps.ts'), await L('/personnage/mouvements/index.ts'), await L('/personnage/mouvement.ts'), await L('/personnage/passage.ts'), await L('/personnage/solveur.ts'), await L('/personnage/chair.ts'), await L('/personnage/controle.ts'), await L('/exercices/outils/simuler.ts'), await L('/app/src/seance/frise.ts')];
const b = readFileSync(root + '/personnage/corps.bin'); lireCorps(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
const arg = process.argv.slice(2), noms = arg.filter((a) => !a.startsWith('--')), liste = +(arg.find((a) => a.startsWith('--tout='))?.slice(7) ?? 12);
const bout = (p) => { const m = MOUVEMENTS[p.ex] ?? NEUTRE, c = compiler(m, p.cote ?? 'D'); return { p: poseA(c, p.phase, p.avance), tour: c.tour, oeil: c.oeil, position: m.position }; };
const JOINTS = ['head', 'root', 'wrist.L', 'wrist.R', 'foot.L', 'foot.R', 'lowerleg01.L', 'lowerleg01.R', 'lowerarm01.L', 'lowerarm01.R'].map((n) => NOMS.indexOf(n));
const E = new Etat(), vus = new Map(); let nSeances = 0, nPassages = 0, enRoute = 0, enTout = 0;
/** Level, minutes, what there is at home. */
const PROFILS = [[0, 15, []], [1, 15, []], [1, 15, ['poids', 'elastique', 'coussin']], [2, 15, []], [-1, 10, []], [1, 20, []]];
function mesurer(de, a, vers, temps) {
  const besoin = chemin(bout(de), bout(a)).s, ch = chemin(bout(de), bout(vers)), long = Math.min(besoin, temps), N = Math.round(long * IPS), nom = (p) => p.ex + (p.cote ? ':' + p.cote : '');
  const r = { nom: `${nom(de)} > ${nom(vers)}`, besoin, long, n: 0, bras: 0, ouBras: '', duree: 0, vol: 0, ouVol: 0, sous: 0, vite: 0, ouVite: '', coup: 0, ouCoup: '' };
  let avant = null, vAvant = null;
  for (let q = 0; q <= N; q++) {
    const u = q / N, t = (u * long).toFixed(1), p = surChemin(ch, u); resoudrePassage(p.p, p.sol, E);
    const d = brasDedans(E); if (d.fond > r.bras) { r.bras = d.fond; r.ouBras = `${d.ou} at ${t} s`; } if (d.fond > 0.045) r.duree += 1 / IPS;
    const h = hauteurs(E), bas = Math.min(...Object.values(h)); if (bas > r.vol) { r.vol = bas; r.ouVol = t; }
    for (const [part, y] of Object.entries(h)) if (!/bras|main/.test(part) && -y > r.sous) r.sous = -y;
    const ici = JOINTS.map((j) => [...E.p[j]]), v = avant && ici.map((x, j) => x.map((c, w) => (c - avant[j][w]) * IPS));
    v?.forEach((x, j) => {
      const m = Math.hypot(...x); if (m > r.vite) { r.vite = m; r.ouVite = `${NOMS[JOINTS[j]]} at ${t} s`; }
      const c = vAvant ? Math.hypot(...x.map((y, w) => y - vAvant[j][w])) : 0; if (c > r.coup) { r.coup = c; r.ouCoup = `${NOMS[JOINTS[j]]} at ${t} s`; }
    });
    avant = ici; vAvant = v;
  }
  return r;
}
for (const [niveau, minutes, materiel] of PROFILS) for (const { s: seance } of simuler({ niveau, minutes, assiduite: 1, materiel, echec: 0.05 }, 30, minutes + niveau + materiel.length).seances) {
  const f = F.friseDe(seance); nSeances++; enTout += f.total;
  f.segments.forEach((x, i) => {
    const [de, a] = F.passageVers(f, i), montre = F.posesA(f, x.t0 + 0.41).pose, vers = { ...a, phase: montre.phase, avance: montre.avance }; // a hold is shown as it is held
    if (noms.length && !noms.some((n) => de.ex.includes(n) || vers.ex.includes(n))) return;
    const k = [de.ex, de.cote, de.phase, vers.ex, vers.cote, vers.avance].join(' '), temps = Math.max(0.5, x.te - x.t0 - (i === 0 ? F.OUVERTURE * 0.5 : 0.4) - 0.6);
    let r = vus.get(k); if (!r) vus.set(k, (r = mesurer(de, a, vers, temps)));
    r.n++; nPassages++; enRoute += r.long;
  });
}
const R = [...vus.values()], mm = (x) => Math.round(x * 1000), joues = (f) => R.reduce((a, r) => a + (f(r) ? r.n : 0), 0), dits = (titre, f) => console.log(`${titre}: ${joues(f)} played, ${R.filter(f).length} different`);
console.log(`${nSeances} sessions, ${nPassages} ways, ${R.length} different; ${(enRoute / nSeances).toFixed(0)} s on the way in a session of ${(enTout / nSeances / 60).toFixed(1)} min`);
dits('an arm deeper than 60 mm in the body', (r) => r.bras > 0.06); dits('  than 50 mm', (r) => r.bras > 0.05);
dits('the whole body more than 20 mm above the floor', (r) => r.vol > 0.02); dits('  more than 40 mm', (r) => r.vol > 0.04);
dits('legs or trunk more than 20 mm in the floor', (r) => r.sous > 0.02);
dits('a joint faster than 3.5 m/s', (r) => r.vite > 3.5); dits('a jolt: a speed that changes by more than 1.2 m/s from one image to the next', (r) => r.coup > 1.2);
dits('less time than needed', (r) => r.long < r.besoin - 0.05); dits('  under 85 %', (r) => r.long < 0.85 * r.besoin);
const top = (titre, f, g) => { console.log('== ' + titre); for (const r of R.filter((r) => f(r) > 0).sort((x, y) => f(y) - f(x)).slice(0, liste)) console.log(`  ${r.nom} x${r.n}: ${g(r)}`); };
top('arms in the body', (r) => (r.bras > 0.05 ? r.bras : 0), (r) => `${mm(r.bras)} mm, ${r.ouBras}, ${r.duree.toFixed(2)} s beyond 45 mm`);
top('in the air', (r) => (r.vol > 0.015 ? r.vol : 0), (r) => `${mm(r.vol)} mm at ${r.ouVol} s of ${r.long.toFixed(1)}`);
top('in the floor', (r) => (r.sous > 0.015 ? r.sous : 0), (r) => `${mm(r.sous)} mm`);
top('fastest', (r) => (r.vite > 3 ? r.vite : 0), (r) => `${r.vite.toFixed(1)} m/s, ${r.ouVite} of ${r.long.toFixed(1)}`);
top('jolts', (r) => (r.coup > 0.9 ? r.coup : 0), (r) => `${r.coup.toFixed(2)} m/s, ${r.ouCoup} of ${r.long.toFixed(1)}`);
top('most hurried', (r) => (r.long < r.besoin - 0.05 ? r.besoin / r.long : 0), (r) => `${r.long.toFixed(1)} s for ${r.besoin.toFixed(1)} (${Math.round((100 * r.long) / r.besoin)} %)`);
await s.close();
