// The exercises and the character, put together: what comes without a mat asks nothing of a hard floor.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { EXERCICES } from '../../exercices';
import { lireCorps } from '../../personnage/corps';
import { compiler, poseVivante } from '../../personnage/mouvement';
import { MOUVEMENTS } from '../../personnage/mouvements';
import { hauteurs, resoudre } from '../../personnage/solveur';

const b = readFileSync(fileURLToPath(new URL('../../personnage/corps.bin', import.meta.url)));
lireCorps(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer);

/** Metres above the floor: what rests on it is at 0, the lowest that only passes by (a knee, stepping back to a plank) at 0.019. */
const LIBRE = 0.01;
const debout = Object.values(EXERCICES).filter((e) => e.position === 'debout').map((e) => e.id);

describe('without a mat', () => {
  it.each(debout)('%s: only the feet and the hands touch the floor', (ex) => {
    const c = compiler(MOUVEMENTS[ex], 'D');
    const h = c.phases.flatMap((_, i) => [0, 0.25, 0.5, 0.75, 1].flatMap((k) => Object.entries(hauteurs(resoudre(poseVivante(c, i, k))))));
    const touche = h.filter(([quoi, y]) => /^(tronc|bassin|tete|cuisse|tibia|bras)/.test(quoi) && y < LIBRE).map(([quoi]) => quoi);
    expect([...new Set(touche)]).toEqual([]);
  });
});
