// Ce que Nanou tient est toujours annoncé : pris, gardé ou posé.
import { describe, expect, it } from 'vitest';
import { EXERCICES, MATERIEL, accessoiresDe } from '../index';
import { simuler } from '../outils/simuler';

const pas = (ex: string, ...avec: string[]) => ({ ex, avec });

describe('accessoires', () => {
  it('se prennent, se gardent et se posent', () => {
    expect(accessoiresDe(pas('squat', 'poids'))).toEqual({ poser: [], prendre: ['poids'], garder: [] });
    expect(accessoiresDe(pas('squat-pause', 'poids'), pas('biceps', 'poids'))).toEqual({ poser: [], prendre: [], garder: ['poids'] });
    expect(accessoiresDe({ ex: 'pont' }, pas('squat', 'poids'))).toEqual({ poser: ['poids'], prendre: [], garder: [] });
    expect(accessoiresDe({ ex: 'pont' }, { ex: 'squat' })).toEqual({ poser: [], prendre: [], garder: [] });
  });

  it('se reprennent quand ils se tiennent autrement', () => {
    expect(accessoiresDe(pas('squat-sumo', 'poids'), pas('squat', 'poids'))).toEqual({ poser: [], prendre: ['poids'], garder: [] });
    expect(accessoiresDe(pas('pont', 'elastique'), pas('biceps-elastique', 'elastique'))).toEqual({ poser: [], prendre: ['elastique'], garder: [] });
  });

  it('se reprennent quand il a fallu les mains pour descendre au sol, pas quand ils y sont restés', () => {
    expect(accessoiresDe(pas('insecte', 'poids'), pas('squat', 'poids')).prendre).toEqual(['poids']);
    expect(accessoiresDe(pas('insecte-double', 'poids'), pas('insecte', 'poids')).garder).toEqual(['poids']);
    expect(accessoiresDe(pas('coquillage', 'elastique'), pas('pont', 'elastique')).garder).toEqual(['elastique']); // autour des cuisses
  });

  it('d’un côté à l’autre, rien à dire, sauf pour un poids qui change de main', () => {
    expect(accessoiresDe(pas('fente-statique', 'poids'), pas('fente-statique', 'poids'))).toEqual({ poser: [], prendre: [], garder: [] });
    expect(accessoiresDe(pas('lateral-rotation', 'poids'), pas('lateral-rotation', 'poids'))).toEqual({ poser: [], prendre: ['poids'], garder: [] });
  });

  it('en suivant les annonces, on a toujours en main ce que montre la séance, et rarement à le ressortir', () => {
    let sorties = 0, plusieurs = 0;
    for (const accent of ['equilibre', 'muscle', 'pilates', 'souplesse'])
      for (const niveau of [0, 2])
        for (const materiel of [['poids'], ['elastique'], MATERIEL.map((m) => m.id)])
          for (const { s } of simuler({ accent, niveau, materiel, assiduite: 1, minutes: 15, echec: 0.05 }, 20).seances) {
            const enMain = new Set<string>();
            let pris = 0;
            s.etapes.forEach((x, i) => {
              const { poser, prendre, garder } = accessoiresDe(x, s.etapes[i - 1]);
              for (const m of garder) expect(enMain).toContain(m);
              for (const m of poser) expect(enMain.delete(m)).toBe(true);
              for (const m of prendre) {
                expect(EXERCICES[x.ex]!.accessoires![m]).toBeTruthy();
                if (!enMain.has(m) && m !== 'coussin') pris++; // sorti de son coin, pas seulement repris
                enMain.add(m);
              }
              expect([...enMain].sort()).toEqual([...(x.avec ?? [])].sort());
            });
            if (pris) sorties++;
            if (pris > 1) plusieurs++;
          }
    expect(plusieurs / sorties).toBeLessThan(0.12);
  });
});
