import { expect, test } from 'vitest';
import ecrites from './durees.json';
import liste from './liste.json';
import { durees } from './outils/durees';

// after a change of the ways or of a movement: npx vite-node personnage/outils/durees.ts
test('durees.json is up to date (one way in twelve)', () => {
  const l = ecrites as Record<string, number[]>, faux: string[] = [];
  expect(Object.keys(l)).toEqual(['accueil', ...liste]);
  for (const [a, vers] of Object.entries(durees(12))) {
    expect(l[a].length).toBe(liste.length);
    vers.forEach((s, i) => { if (s !== null && s !== l[a][i]) faux.push(`${a} > ${liste[i]}: ${s} s, written ${l[a][i]}`); });
  }
  expect(faux).toEqual([]);
}, 60_000);
