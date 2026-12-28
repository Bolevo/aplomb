// The exercises and the character, put together: what Nanou holds, keeps or puts down is what is said.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { EXERCICES, accessoiresDe } from '../../exercices';
import { enRoute } from '../../personnage/accessoires';
import { lireCorps } from '../../personnage/corps';
import { adapter, compiler, poseA } from '../../personnage/mouvement';
import { MOUVEMENTS } from '../../personnage/mouvements';
import { OPTIONS } from '../../personnage/mouvements/accessoires';
import { chemin, mainsLibres } from '../../personnage/passage';

type Objet = { quoi: string; mains?: string; entre?: string[]; autour?: string; sens?: string };
/** Each way of holding something: what is said, and what must then be seen. */
const TENUES: [string, RegExp, (o: Objet) => boolean][] = [
  ['poids', /dans chaque main\.$/, (o) => o.mains === 'deux'],
  ['poids', /un seul poids, à deux mains/, (o) => o.mains === 'un'],
  ['poids', /dans la main du dessus/, (o) => o.mains === 'G'], // lying on the right side
  ['elastique', /sous vos pieds, une extrémité dans chaque main/, (o) => o.entre?.join() === 'mainG,pieds,mainD'],
  ['elastique', /entre vos mains/, (o) => o.entre?.join() === 'mainG,mainD'],
  ['elastique', /autour des cuisses, au-dessus des genoux/, (o) => o.autour === 'genoux'],
  ['coussin', /en long, sous le dos/, (o) => o.sens === 'long'],
  ['coussin', /en travers, sous les omoplates|sous vos genoux|sous le bassin/, (o) => o.sens === 'travers'],
];

describe('what she holds', () => {
  const cas = Object.values(EXERCICES).flatMap((e) => Object.entries(e.accessoires ?? {}).map(([m, phrase]) => [e.id, m, phrase] as const));
  it.each(cas)('%s, %s: %s', (ex, m, phrase) => {
    const objets = [...(MOUVEMENTS[ex]?.accessoires ?? []), ...(OPTIONS[ex]?.[m as 'poids']?.objets ?? [])].filter((o) => o.quoi === m) as Objet[];
    expect(objets).toHaveLength(1);
    const tenue = TENUES.filter(([quoi, dit]) => quoi === m && dit.test(phrase));
    expect(tenue).toHaveLength(1);
    expect(tenue[0][2](objets[0])).toBe(true);
  });

  /** An exercise as the scene shows it, with what it is done with. */
  const fiche = (ex: string, m: string, cote: 'D' | 'G') => {
    const x = OPTIONS[ex]?.[m as 'poids'];
    const sans = MOUVEMENTS[ex];
    return { ...compiler({ ...(x?.pose ? adapter(sans, x.pose) : sans), accessoires: [...(sans.accessoires ?? []), ...(x?.objets ?? [])] }, cote), position: sans.position };
  };

  it('« Gardez » is said when she never lets go, a sentence of taking when she does', () => {
    const b = readFileSync(fileURLToPath(new URL('../../personnage/corps.bin', import.meta.url)));
    lireCorps(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer);
    const faux: string[] = [];
    let gardes = 0;
    for (const [de, m] of cas) for (const [vers, n] of cas) {
      if (m !== n) continue;
      const deux = EXERCICES[de].bilateral;
      if (de === vers && !deux) continue;
      const a = fiche(de, m, de !== vers && deux ? 'G' : 'D');
      const z = fiche(vers, m, de === vers ? 'G' : 'D');
      const c = chemin({ ...a, p: poseA(a, a.phases.length - 1, 1) }, { ...z, p: poseA(z, 0, 0) });
      const lache = Array.from({ length: 41 }, (_, i) => enRoute(a.objets, z.objets, i / 40, mainsLibres(c, i / 40))).some((l) => l.length !== 1 || l[0].k < 0.5);
      const dit = accessoiresDe({ ex: vers, avec: [m] }, { ex: de, avec: [m] });
      const autrement = EXERCICES[de].accessoires![m] !== EXERCICES[vers].accessoires![m];
      if (lache && !dit.prendre.length) faux.push(`${de} > ${vers}, ${m}: put down on the way, « Gardez » said`);
      if (!lache && !autrement && dit.prendre.length) faux.push(`${de} > ${vers}, ${m}: kept, « Prenez » said`);
      if (dit.garder.length) gardes++;
    }
    expect(faux).toEqual([]);
    expect(gardes).toBeGreaterThan(200);
  });
});
