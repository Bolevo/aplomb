import { readFileSync } from 'node:fs';
import { beforeAll, expect, test } from 'vitest';
import { tenir } from './chair';
import { lireCorps } from './corps';
import { compiler, poseVivante } from './mouvement';
import { MOUVEMENTS } from './mouvements';
import type { Cote } from './pose';
import { articulations, Etat } from './solveur';

beforeAll(() => {
  const b = readFileSync(new URL('./corps.bin', import.meta.url));
  lireCorps(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer);
});

/** What a supple person can do, in degrees. A pose says where the hand and the foot go: nothing else keeps it from breaking a joint. */
const POSSIBLE = {
  tour: [-90, 91, 'forearm turned (0: the palm to the body)'],
  paume: [-103, 80, 'wrist bent towards the palm'],
  pouce: [-40, 40, 'wrist bent towards the thumb'],
  pointe: [-46, 70, 'foot pointed'],
  tord: [0, 36, 'ankle twisted'],
} as const;

test.each(Object.keys(MOUVEMENTS))('%s: no elbow, wrist or ankle goes where a real one cannot', (ex) => {
  const c = compiler(MOUVEMENTS[ex], 'D'), E = new Etat();
  c.phases.forEach((f, i) => {
    for (let k = 0; k <= 8; k++) {
      tenir(poseVivante(c, i, k / 8), E);
      for (const cote of ['G', 'D'] as Cote[]) for (const [n, x] of Object.entries(articulations(E, cote))) {
        const [min, max, quoi] = POSSIBLE[n as keyof typeof POSSIBLE];
        if (x < min || x > max) expect.fail(`${f.id} at ${k}/8, side ${cote}: ${quoi} by ${x.toFixed(0)} degrees, out of ${min} to ${max}`);
      }
    }
  });
});
