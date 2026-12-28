// Writes personnage/durees.json, the seconds she needs from one exercise to the next: npx vite-node personnage/outils/durees.ts
// One line for each exercise that is left (and for `accueil`), towards each exercise of liste.json, in that order. An exercise
// towards itself is its change of side; otherwise a two-sided one is left on the left side and taken on the right one.
import { readFileSync, writeFileSync } from 'node:fs';
import attente from '../../exercices/donnees/en-attente.json';
import exercices from '../../exercices/donnees/exercices.json';
import { lireCorps } from '../corps';
import liste from '../liste.json';
import { compiler, deBiais, poseA } from '../mouvement';
import { MOUVEMENTS } from '../mouvements';
import { chemin } from '../passage';
import type { Cote } from '../pose';

const b = readFileSync(new URL('../corps.bin', import.meta.url));
lireCorps(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer);

const ECRANS = [0, 1]; // wide, upright
const deuxCotes = new Set([...exercices, ...(attente as typeof exercices)].filter((e) => e.bilateral).map((e) => e.id));
const bout = (id: string, cote: Cote, fin: boolean) => {
  const m = MOUVEMENTS[id], c = compiler(m, cote), p = fin ? poseA(c, c.phases.length - 1, 1) : poseA(c, 0, 0);
  return ECRANS.map((debout) => ({ p, ...deBiais(m, c, debout), position: m.position }));
};
/** The longest of the two: on an upright screen the mat is turned otherwise, and does not turn as much on the way. */
const temps = (a: ReturnType<typeof bout>, b: ReturnType<typeof bout>) => Math.max(...ECRANS.map((_, i) => chemin(a[i], b[i]).s));
/** Rounded up to the tenth. `un`: one way in `un` only, null for the others. */
export function durees(un = 1): Record<string, (number | null)[]> {
  const debuts = liste.map((z) => bout(z, 'D', false));
  return Object.fromEntries(['accueil', ...liste].map((a, l) => {
    const fin = bout(a, deuxCotes.has(a) ? 'G' : 'D', true);
    return [a, liste.map((z, i) => {
      if ((i + l) % un) return null;
      const s = a === z && deuxCotes.has(a) ? temps(bout(a, 'D', true), bout(a, 'G', false)) : temps(fin, debuts[i]);
      return Math.ceil(10 * s - 1e-6) / 10;
    })];
  }));
}
if (!process.env.VITEST) writeFileSync(new URL('../durees.json', import.meta.url), `{\n${Object.entries(durees()).map(([a, l]) => `${JSON.stringify(a)}: ${JSON.stringify(l)}`).join(',\n')}\n}\n`);
