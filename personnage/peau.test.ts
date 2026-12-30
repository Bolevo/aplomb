import { readFileSync } from 'node:fs';
import { beforeAll, expect, test } from 'vitest';
import { resoudrePassage, tenir } from './chair';
import { type Corps, lireCorps } from './corps';
import { qinv, rot, sub, len, type V3 } from './maths';
import { compiler, poseA, poseVivante } from './mouvement';
import { MOUVEMENTS } from './mouvements';
import { chemin, surChemin } from './passage';
import { Etat, NOMS, REPOS } from './solveur';

let C: Corps, os: Uint8Array, mains: number[][], corps: number[];
beforeAll(() => {
  const b = readFileSync(new URL('./corps.bin', import.meta.url));
  C = lireCorps(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer);
  const n = C.positions.length / 3, tous = Array.from({ length: n }, (_, i) => i);
  os = Uint8Array.from(tous, (i) => { let m = i * 4; for (let j = m + 1; j < i * 4 + 4; j++) if (C.poids[j] > C.poids[m]) m = j; return C.os[m]; });
  mains = ['.L', '.R'].map((s) => tous.filter((i) => /^(wrist|finger|metacarpal)/.test(NOMS[os[i]]) && NOMS[os[i]].endsWith(s)).filter((_, k) => k % 6 === 0));
  corps = tous.filter((i) => !/^(wrist|finger|metacarpal|lowerarm|upperarm)/.test(NOMS[os[i]])); // hands that hold each other are crossed on purpose
});

/** A point of the model in this pose, and its normal: the whole mesh, not the sample that peau.ts works with. */
function point(E: Etat, i: number): [V3, V3] {
  const p: V3 = [0, 0, 0], n: V3 = [0, 0, 0]; let s = 0; for (let j = i * 4; j < i * 4 + 4; j++) s += C.poids[j];
  for (let j = i * 4; j < i * 4 + 4; j++) {
    const w = C.poids[j] / s, k = C.os[j]; if (!w) continue;
    const a = rot(E.q[k], sub([C.positions[i * 3], C.positions[i * 3 + 1], C.positions[i * 3 + 2]], REPOS[k])), b = rot(E.q[k], [C.normales[i * 3], C.normales[i * 3 + 1], C.normales[i * 3 + 2]]);
    for (let c = 0; c < 3; c++) { p[c] += w * (E.p[k][c] + a[c]); n[c] += w * b[c]; }
  }
  return [p, n];
}
/** How deep each hand is in the body (mm). */
function fond(E: Etat): number[] {
  const peau = corps.map((i) => point(E, i));
  return mains.map((l) => {
    const pts = l.map((i) => point(E, i)[0]), bas = [0, 1, 2].map((c) => Math.min(...pts.map((p) => p[c])) - 0.05), haut = [0, 1, 2].map((c) => Math.max(...pts.map((p) => p[c])) + 0.05);
    const pres = peau.filter(([p]) => p.every((x, c) => x > bas[c] && x < haut[c])); let pire = 0;
    for (const q of pts) {
      let d = Infinity, f = 0;
      for (const [p, n] of pres) { const x = q[0] - p[0], y = q[1] - p[1], z = q[2] - p[2], e = x * x + y * y + z * z; if (e < d) { d = e; f = -(x * n[0] + y * n[1] + z * n[2]) / Math.hypot(...n); } }
      pire = Math.max(pire, f);
    }
    return pire * 1000;
  });
}

test.each(Object.keys(MOUVEMENTS))('%s: the hands rest on the skin, they do not go into it', (ex) => {
  const c = compiler(MOUVEMENTS[ex], 'D'), E = new Etat();
  c.phases.forEach((f, i) => { const l = fond(tenir(poseA(c, i, 1), E)); if (Math.max(...l) > 14) expect.fail(`${f.id}: left hand ${l[0].toFixed(0)} mm deep, right hand ${l[1].toFixed(0)}`); });
});

/** Finger tips seen from the wrist, 60 images a second: none may jump from one side of what it meets to the other. */
function suivre(images: number, pose: (k: number) => Etat, ou: string): void {
  const i = (n: string) => NOMS.indexOf(n), bouts = (E: Etat) => ['.L', '.R'].flatMap((s) => [1, 2, 3, 4, 5].map((f) => rot(qinv(E.q[i('wrist' + s)]), sub(E.p[i(`finger${f}-3${s}`)], E.p[i('wrist' + s)]))));
  let avant: V3[] | null = null;
  for (let k = 0; k <= images; k++) {
    const l: V3[] = bouts(pose(k / images)), a: V3[] | null = avant, v: number = a ? Math.max(...l.map((x, j) => len(sub(x, a[j])))) * 1000 : 0; avant = l;
    if (v > 50) expect.fail(`${ou}: a finger jumps by ${v.toFixed(0)} mm at ${((100 * k) / images).toFixed(0)} %`);
  }
}
test('no finger jumps while a hand slides along the body', () => {
  const E = new Etat();
  for (const ex of ['planche-debout-epaules', 'double-jambe', 'fente-genou', 'bucheron', 'fente-rotation', 'fente-sautee', 'crabe', 'squat-saute']) {
    const c = compiler(MOUVEMENTS[ex], 'D'); c.phases.forEach((f, n) => suivre(120, (k) => tenir(poseVivante(c, n, k), E), `${ex}/${f.id}`));
  }
  for (const [a, z] of [['cote-debout', 'bateau-creux'], ['coups-talon', 'talon-devant'], ['equilibre-v', 'mollet-debout'], ['planche-inversee', 'papillon']]) {
    const f = compiler(MOUVEMENTS[a], 'D'), g = compiler(MOUVEMENTS[z], 'D');
    const c = chemin({ p: poseA(f, f.phases.length - 1, 1), tour: f.tour, oeil: f.oeil, position: MOUVEMENTS[a].position }, { p: poseA(g, 0, 0), tour: g.tour, oeil: g.oeil, position: MOUVEMENTS[z].position });
    suivre(Math.round(c.s * 60), (k) => { const q = surChemin(c, k); return resoudrePassage(q.p, q.sol, E); }, `${a} > ${z}`);
  }
});
