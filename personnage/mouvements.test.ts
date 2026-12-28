import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import attente from '../exercices/donnees/en-attente.json';
import donnees from '../exercices/donnees/exercices.json';
import { controler } from './controle';
import { lireCorps } from './corps';
import liste from './liste.json';
import { MOUVEMENTS } from './mouvements';

const b = readFileSync(new URL('./corps.bin', import.meta.url));
lireCorps(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer);
type Fiche = { id: string; position: string; phases: { id: string; s: number }[] };
const EXERCICES = donnees as Fiche[], PRETS = (attente as Fiche[]).filter((e) => e.id in MOUVEMENTS); // those waiting only for their voice

describe('movements', () => {
  it('there is one for every exercise, and the light list names them all', () => {
    expect(EXERCICES.map((e) => e.id).filter((id) => !(id in MOUVEMENTS))).toEqual([]);
    expect(liste).toEqual(Object.keys(MOUVEMENTS).filter((id) => id !== 'accueil').sort());
  });
  for (const e of [...EXERCICES, ...PRETS])
    it(e.id, () => {
      const m = MOUVEMENTS[e.id];
      expect(Object.keys(m.phases)).toEqual(e.phases.map((p) => p.id));
      expect(m.position).toBe(e.position);
      // looser than the tool: this only catches what would be seen as broken
      for (const c of ['D', 'G'] as const) expect(controler(m, c, e.phases.map((p) => p.s), { enfonce: 30, flotte: 15, manque: 40, vite: 2 })).toEqual([]);
    });
});
