// The exercises and the character, put together: « Sans tête en bas » leaves out all that puts Nanou's head well below her heart.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';
import { EXERCICES } from '../../exercices';
import { lireCorps } from '../../personnage/corps';
import { compiler, poseVivante } from '../../personnage/mouvement';
import { MOUVEMENTS } from '../../personnage/mouvements';
import { NOMS, resoudre } from '../../personnage/solveur';

const b = readFileSync(fileURLToPath(new URL('../../personnage/corps.bin', import.meta.url)));
lireCorps(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer);

/** Metres. The nine that count go from 0.17 to 0.30, the next one to 0.10. */
const BAS = 0.15;
const TETE = NOMS.indexOf('head'), COEUR = [NOMS.indexOf('spine01'), NOMS.indexOf('spine02')];

/** How far the head goes below the heart, at the lowest of a repetition. */
const sousLeCoeur = (ex: string) => {
  const c = compiler(MOUVEMENTS[ex], 'D');
  return Math.max(...c.phases.flatMap((_, i) => [0, 0.25, 0.5, 0.75, 1].map((k) => {
    const { p } = resoudre(poseVivante(c, i, k));
    return (p[COEUR[0]][1] + p[COEUR[1]][1]) / 2 - p[TETE][1];
  })));
};

it.each(Object.values(EXERCICES).map((e) => [e.id, e] as const))('%s: the head well below the heart is something to spare', (ex, e) => {
  expect(sousLeCoeur(ex) > BAS).toBe(e.sollicite.includes('tete-en-bas'));
});
