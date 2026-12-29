import { readFileSync } from 'node:fs';
import { beforeAll, expect, test } from 'vitest';
import { resoudrePassage, tenir } from './chair';
import { lireCorps } from './corps';
import { dot, clamp, qinv, qmul, RAD, rot, sub, unit, type V3 } from './maths';
import { compiler, poseA, poseVivante } from './mouvement';
import { MOUVEMENTS } from './mouvements';
import { chemin, surChemin } from './passage';
import { Etat, NOMS, REPOS } from './solveur';

beforeAll(() => {
  const b = readFileSync(new URL('./corps.bin', import.meta.url));
  lireCorps(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer);
});

/** In degrees: how far the thigh is folded from the pelvis, and how far the buttock follows it. */
function hanche(E: Etat, s: '.L' | '.R'): [number, number] {
  const i = (n: string) => NOMS.indexOf(n + s), o = unit(sub(REPOS[i('lowerleg01')], REPOS[i('upperleg01')])), g = qinv(E.q[0]);
  const vers = (n: string): V3 => rot(qmul(g, E.q[i(n)]), o), angle = (a: V3, b: V3) => Math.acos(clamp(dot(a, b), -1, 1)) / RAD;
  return [angle(o, vers('upperleg02')), angle(o, vers('upperleg00'))];
}
/** The buttock turned with the whole thigh once: folded hips then looked cut off, flat underneath. */
function verifier(E: Etat, ou: string) {
  for (const s of ['.L', '.R'] as const) {
    const [cuisse, fesse] = hanche(E, s);
    if (Math.abs(fesse - cuisse / 2) > 1) expect.fail(`${ou}, side ${s}: the thigh folds by ${cuisse.toFixed(0)} degrees, the buttock by ${fesse.toFixed(0)}`);
  }
}

test.each(Object.keys(MOUVEMENTS))('%s: each buttock stays half-way between the pelvis and the thigh', (ex) => {
  const c = compiler(MOUVEMENTS[ex], 'D'), E = new Etat();
  c.phases.forEach((f, i) => { for (let k = 0; k <= 4; k++) verifier(tenir(poseVivante(c, i, k / 4), E), `${f.id} at ${k}/4`); });
});

test.each([['accueil', 'enroulement-debout'], ['enroulement-debout', 'accueil'], ['chat-vache', 'papillon'], ['pont', 'planche-longue']])('%s > %s: so it does on the way, even when a leg is bent again', (a, z) => {
  const f = compiler(MOUVEMENTS[a], 'D'), g = compiler(MOUVEMENTS[z], 'D');
  const c = chemin({ p: poseA(f, f.phases.length - 1, 1), tour: f.tour, oeil: f.oeil, position: MOUVEMENTS[a].position }, { p: poseA(g, 0, 0), tour: g.tour, oeil: g.oeil, position: MOUVEMENTS[z].position });
  for (let k = 0; k <= 40; k++) { const q = surChemin(c, k / 40); verifier(resoudrePassage(q.p, q.sol), `at ${k}/40`); }
});
