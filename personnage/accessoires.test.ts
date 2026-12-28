// What she holds stays with her from one exercise to the next.
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { charge, enRoute } from './accessoires';
import { resoudrePassage, volumes } from './chair';
import { lireCorps } from './corps';
import { add, dot, len, mad, mix, sub } from './maths';
import { type Accessoire, adapter, compiler, poseA } from './mouvement';
import { MOUVEMENTS } from './mouvements';
import { OPTIONS } from './mouvements/accessoires';
import { chemin, mainsLibres, surChemin } from './passage';
import type { Cote } from './pose';
import { Etat, prise } from './solveur';

const b = readFileSync(new URL('./corps.bin', import.meta.url)); lireCorps(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer);
/** An exercise done with its accessory. */
const avec = (id: string, quoi: 'poids' | 'elastique', cote: Cote = 'D') => {
  const m = MOUVEMENTS[id], o = OPTIONS[id]?.[quoi], c = compiler(o?.pose ? adapter(m, o.pose) : m, cote);
  return { ...c, position: m.position, objets: [...(m.accessoires ?? []), ...(o?.objets ?? [])] };
};
type Fiche = ReturnType<typeof avec>;
const passage = (a: Fiche, z: Fiche) => chemin({ ...a, p: poseA(a, a.phases.length - 1, 1) }, { ...z, p: poseA(z, 0, 0) });
const DEBOUT = [...new Set([...Object.keys(OPTIONS), ...Object.keys(MOUVEMENTS)])].filter((id) => MOUVEMENTS[id].position === 'debout' && avec(id, 'poids').objets.some((o) => o.quoi === 'poids' && o.mains === 'deux'));

test('standing, the weights stay in the hands all the way, and out of the body', () => {
  expect(DEBOUT.length).toBeGreaterThan(12); const E = new Etat(), faux: string[] = [];
  for (const [i, j] of DEBOUT.flatMap((_, n) => [[n, (n + 1) % DEBOUT.length], [n, (n + 5) % DEBOUT.length]])) {
    const a = avec(DEBOUT[i], 'poids', 'G'), z = avec(DEBOUT[j], 'poids'), c = passage(a, z), n = Math.round(c.s * 10); let fond = 0;
    c.charge = (u) => charge(enRoute(a.objets, z.objets, u, mainsLibres(c, u)), u);
    for (let q = 0; q <= n; q++) {
      const u = q / n, l = enRoute(a.objets, z.objets, u, mainsLibres(c, u)); if (l.length !== 1 || l[0].k < 1) faux.push(`${DEBOUT[i]} > ${DEBOUT[j]}: put down at ${u.toFixed(2)}`);
      const x = surChemin(c, u); resoudrePassage(x.p, x.sol, E);
      if (u > 0.2 && u < 0.8) for (const s of ['G', 'D'] as Cote[]) for (const w of [-0.08, 0.08]) {
        const h = prise(E, s), p = mad(h.p, h.axe, w);
        for (const v of volumes(E)) if (/thigh|shin|hips|belly|chest/.test(v.nom)) { const d = sub(v.b, v.a), t = Math.min(1, Math.max(0, dot(sub(p, v.a), d) / dot(d, d))); fond = Math.max(fond, mix(v.ra, v.rb, t) + 0.032 - len(sub(p, add(v.a, [d[0] * t, d[1] * t, d[2] * t])))); }
      }
    }
    if (fond > 0.045) faux.push(`${DEBOUT[i]} > ${DEBOUT[j]}: a weight ${Math.round(fond * 1000)} mm in the body`);
  }
  expect(faux).toEqual([]);
});

test('they are put down only while her hands are on the floor', () => {
  const a = avec('rowing-penche', 'poids'), z = avec('insecte', 'poids'), c = passage(a, z), k = (u: number) => enRoute(a.objets, z.objets, u, mainsLibres(c, u))[0]?.k ?? 0;
  const vus = Array.from({ length: 101 }, (_, i) => k(i / 100)), au = c.cles.filter((q) => (['G', 'D'] as Cote[]).some((s) => q.p[s].bras.m === 'cible:sol' && q.p[s].bras.v[3])).map((q) => q.u);
  expect(au.length).toBeGreaterThan(0); expect(vus[0]).toBe(1); expect(vus[100]).toBe(1); for (const u of au) expect(k(u)).toBeLessThan(0.05);
  for (let i = 1; i <= 100; i++) expect(Math.abs(vus[i] - vus[i - 1])).toBeLessThan(0.6);
});

test('what both exercises share is kept, the rest changes', () => {
  const p = (mains: 'deux' | 'un' | Cote): Accessoire => ({ quoi: 'poids', mains }), bande = (...entre: string[]): Accessoire => ({ quoi: 'elastique', entre }), garde = (a: Accessoire, z: Accessoire) => enRoute([a], [z], 0.5, 1).length === 1;
  expect(garde(p('deux'), p('un'))).toBe(true); expect(garde(p('G'), p('G'))).toBe(true); expect(garde(p('G'), p('D'))).toBe(false);
  expect(garde(bande('mainG', 'pieds', 'mainD'), bande('mainG', 'mainD'))).toBe(true); expect(garde(bande('mainG', 'piedG'), bande('mainG', 'mainD'))).toBe(false);
  expect(garde({ quoi: 'elastique', autour: 'genoux' }, { quoi: 'elastique', autour: 'genoux' })).toBe(true); expect(garde(p('deux'), bande('mainG', 'mainD'))).toBe(false);
});
