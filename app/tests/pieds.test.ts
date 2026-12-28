// The exercises and the character, put together: feet on the floor, or in the air, is said as Nanou shows it.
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

/** Metres above the floor: the top of a foot lying flat shows its toes at 0.03, and a foot on the other one is at 0.09. */
const SOL = 0.05, EMPILES = 0.11;
const AU_SOL = /pieds (au sol|à plat)|pieds bien écartés|talons au sol/;
/** One foot in the air, then both. */
const LEVE = /lev[ez]|décoll|vers le ciel|sans l[ae]s? poser|sans vous reposer|hauteur de hanche|attrapez|sur le genou|par-dessus|du dessus|du dessous/i;
const LEVES = /jambes (tendues, )?levées|jambes (vers|en)|pieds décollés|sans (les|se) poser|au-dessus du sol|les talons|genoux (vers|ouverts)|les genoux|ramenez la cuisse|bras et jambes/i;

const AU_TAPIS = ['ventre', 'dos', 'cote', 'assis', 'quatre-pattes'];
const cas = Object.values(EXERCICES).filter((e) => AU_TAPIS.includes(e.position)).map((e) => [e.id, e] as const);

/** The height of both feet all along a repetition. */
const pieds = (ex: string) => {
  const c = compiler(MOUVEMENTS[ex], 'D');
  return c.phases.flatMap((_, i) => [0, 0.25, 0.5, 0.75, 1].map((k) => hauteurs(resoudre(poseVivante(c, i, k))))).map((h) => [h.piedG, h.piedD]);
};

describe('where the feet are', () => {
  it.each(cas.filter(([, e]) => e.position === 'ventre'))('%s: lying on the belly, it is always said', (_, e) => {
    expect(e.paroles.position).toMatch(/pieds (au sol|décollés du sol)/);
  });

  it.each(cas.filter(([, e]) => AU_SOL.test(e.paroles.position)))('%s: said on the floor, seen on the floor', (ex, e) => {
    const h = pieds(ex), haut = e.position === 'cote' ? EMPILES : SOL;
    const bouge = /jambe|un (pied|genou)/.test(e.paroles.action); // then only before and after the movement
    for (const deux of bouge ? [h[0], h[h.length - 1]] : h) expect(Math.max(...deux)).toBeLessThan(haut);
  });

  it.each(cas)('%s: a foot that never touches the floor is said in the air', (ex, e) => {
    const h = pieds(ex), haut = e.position === 'cote' ? EMPILES : SOL;
    const dit = `${e.paroles.position} ${e.paroles.action}`.replace(/un bras vers le ciel/g, '');
    const enAir = [0, 1].filter((i) => Math.min(...h.map((x) => x[i])) > haut).length;
    if (enAir === 1) expect(dit).toMatch(LEVE);
    if (enAir === 2) expect(dit).toMatch(LEVES);
  });
});
