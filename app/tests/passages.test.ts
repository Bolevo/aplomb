// The exercises and the character, put together: does each session leave the time to change position?
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
import { simuler } from '../../exercices/outils/simuler';
import { lireCorps } from '../../personnage/corps';
import { compiler, poseA } from '../../personnage/mouvement';
import { MOUVEMENTS, NEUTRE } from '../../personnage/mouvements';
import { chemin } from '../../personnage/passage';
import type { Pose } from '../src/contrat';
import { exercices } from '../src/modules';
import { friseDe, passageVers, posesA } from '../src/seance/frise';

const bout = (p: Pose) => {
  const m = MOUVEMENTS[p.ex] ?? NEUTRE;
  const c = compiler(m, p.cote ?? 'D');
  return { p: poseA(c, p.phase, p.avance), tour: c.tour, oeil: c.oeil, position: m.position };
};
const connus = new Map<string, number>();
const besoin = (a: Pose, b: Pose) => {
  const k = [a.ex, a.cote, b.ex, b.cote].join();
  let s = connus.get(k);
  if (s === undefined) connus.set(k, (s = chemin(bout(a), bout(b)).s));
  return s;
};

describe('from one exercise to the next', () => {
  beforeAll(() => {
    const b = readFileSync(fileURLToPath(new URL('../../personnage/corps.bin', import.meta.url)));
    lireCorps(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer);
  });
  it.each([
    [-1, 10, true],
    [0, 15, true],
    [1, 20, true],
    [2, 15, true],
    [0, 15, false],
  ])('leaves the time to get in place, calmly (level %i, %i min, a mat: %s)', (niveau, minutes, tapis) => {
    const { seances } = simuler({ niveau, minutes, tapis, assiduite: 1, materiel: ['poids', 'elastique', 'coussin'], echec: 0.05 }, 30, minutes);
    const presses: string[] = [];
    for (const { s } of seances) {
      const f = friseDe(s);
      f.segments.forEach((x, i) => {
        const [a, b] = passageVers(f, i);
        const long = besoin(a, b);
        const debut = x.t0 + (i ? 0.4 : 3);
        if (posesA(f, debut + long + 0.01, long).depuis || debut + long > x.te - 0.5) presses.push(`${a.ex} > ${b.ex}: ${long.toFixed(1)} s, ${x.etape.prep} s given`);
      });
    }
    expect(presses).toEqual([]);
  });
  it('leaves the time to change sides when an exercise is tried on its own', () => {
    for (const e of Object.values(exercices.EXERCICES).filter((e) => e.bilateral)) {
      const f = friseDe({ ...exercices.seul(e.id), seule: true });
      const [a, b] = passageVers(f, 1);
      expect(besoin(a, b) + 0.9, e.id).toBeLessThanOrEqual(f.segments[1].etape.prep);
    }
  });
});
