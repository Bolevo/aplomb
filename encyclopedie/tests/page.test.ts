import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { EXERCICES, NIVEAUX } from '../../exercices/index';
import { simuler } from '../../exercices/outils/simuler';
import aEcrire from '../a-documenter.json';
import { imagesDe, vignette } from '../images';
import muscles from '../muscles.json';
import precautions from '../precautions.json';
import { attente, ecrire, fiches } from '../page';
import sources from '../sources.json';
import type { Source } from '../types';

const F = fiches();
const S = sources as Record<string, Source>;
const lire = (f: string) => readFileSync(new URL(f, import.meta.url), 'utf8');
const COMMUNES = [...precautions.tous.map((p) => p.texte), ...Object.values(precautions.zones), ...precautions.groupes.map((g) => g.texte)];
const marques = (t: string) => [...t.matchAll(/\[([a-z0-9-]+)\]/g)].map((m) => m[1]!);

describe('documentation', () => {
  it('existe pour chaque exercice publié, ou son absence est connue', () => {
    const manquent = Object.keys(EXERCICES).filter((id) => !F[id]);
    // Un exercice nouveau : écrire encyclopedie/fiches/<id>.json, ou l'ajouter à a-documenter.json en attendant.
    expect(manquent.filter((id) => !(aEcrire as string[]).includes(id)), 'sans documentation').toEqual([]);
    expect((aEcrire as string[]).filter((id) => !manquent.includes(id)), 'à retirer de a-documenter.json').toEqual([]);
    expect(Object.keys(F).filter((id) => !EXERCICES[id]), 'fiches sans exercice').toEqual([]);
  });

  it('est complète, et dit d’où vient ce qu’elle affirme', () => {
    for (const [id, f] of Object.entries(F)) {
      expect(Object.keys(f).filter((k) => !['noms', 'comme', 'anatomie', 'technique', 'erreurs', 'risques', 'prudence', 'videos', 'relu'].includes(k)), id).toEqual([]);
      const propres = [f.anatomie, f.technique, f.risques, f.prudence];
      for (const l of propres) expect(Array.isArray(l), id).toBe(true);
      if (f.comme) {
        expect(F[f.comme], `${id} : ${f.comme} n'a pas de documentation`).toBeDefined();
        expect(F[f.comme]!.comme, `${id} : ${f.comme} renvoie lui-même ailleurs`).toBeUndefined();
        expect(f.comme).not.toBe(id);
      } else for (const l of [...propres, f.erreurs]) expect(l.length, id).toBeGreaterThan(0);
      for (const t of [...f.anatomie, ...f.risques, ...f.prudence]) expect(marques(t).length, `${id}, sans source ni [nous] : ${t}`).toBeGreaterThan(0);
      const textes = [...propres.flat(), ...f.erreurs.flatMap((e) => [e.quoi, e.corriger])];
      for (const k of textes.flatMap(marques)) if (k !== 'nous') expect(S[k], `${id}, source inconnue : ${k}`).toBeDefined();
      for (const t of textes) expect(t, id).toMatch(/[.?!](?: ?\[[a-z0-9-]+\])*$/);
      for (const v of f.videos) expect(S[v]?.type, `${id}, ${v}`).toBe('video');
    }
  });

  it('a des précautions pour chaque zone que les exercices sollicitent, sourcées aussi', () => {
    expect(Object.keys(precautions.zones).sort()).toEqual([...new Set(Object.values(EXERCICES).flatMap((e) => e.sollicite))].sort());
    expect(precautions.groupes.flatMap((g) => g.ex ?? []).filter((id) => !EXERCICES[id]), 'exercice inconnu').toEqual([]);
    for (const t of COMMUNES) {
      expect(marques(t).length, `sans source ni [nous] : ${t}`).toBeGreaterThan(0);
      expect(t).toMatch(/[.?!](?: ?\[[a-z0-9-]+\])*$/);
      for (const k of marques(t)) if (k !== 'nous') expect(S[k], `source inconnue : ${k}`).toBeDefined();
    }
  });

  it('a des sources vérifiées, toutes utilisées', () => {
    const cites = new Set([...COMMUNES.flatMap(marques), ...Object.values(F).flatMap((f) => [...f.videos, ...[f.anatomie, f.technique, f.risques, f.prudence, ...f.erreurs.map((e) => [e.quoi, e.corriger])].flat().flatMap(marques)])]);
    expect(Object.keys(S).filter((k) => !cites.has(k)), 'jamais citées').toEqual([]);
    const urls = Object.values(S).map((s) => s.url);
    expect(new Set(urls).size).toBe(urls.length);
    for (const [k, s] of Object.entries(S)) {
      expect(k).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      expect(s.url, k).toMatch(/^https:\/\//);
      expect(s.vu, k).toMatch(/^20\d\d-\d\d-\d\d$/);
      expect(s.titre && s.auteur, k).toBeTruthy();
      if (s.lu === 'titre') expect(s.type, `${k} : une source écrite se lit`).toBe('video');
    }
  });
});

describe('page', () => {
  const page = Object.values(ecrire()).join('\n') + lire('../../app/encyclopedie.html');
  const ids = [...page.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]!);

  it('a une entrée par exercice, à son adresse', () => {
    expect([...page.matchAll(/<article id="([^"]+)" data-q/g)].map((m) => m[1]).sort()).toEqual(Object.keys(EXERCICES).sort());
    expect(new Set(ids).size, 'identifiants en double').toBe(ids.length);
  });
  it('n’a que des liens internes qui mènent quelque part', () => {
    const la = new Set(ids);
    expect([...new Set([...page.matchAll(/href="#([^"]+)"/g)].map((m) => m[1]!))].filter((x) => !la.has(x))).toEqual([]);
  });
  it('ne laisse pas voir un trou dans les données', () => {
    expect(/undefined|NaN|\[object/.exec(page)?.[0]).toBeUndefined();
  });
  it('dit vrai sur le moment où l’app propose un exercice', () => {
    for (const { id: niveau, nom } of NIVEAUX) {
      const { seances } = simuler({ niveau, assiduite: 0.9, materiel: ['poids', 'elastique', 'coussin'], minutes: 20, echec: 0.05 }, 160);
      const trop = seances.flatMap(({ s }, n) => s.etapes.filter((x) => (attente(EXERCICES[x.ex]!, niveau) ?? Infinity) > n).map((x) => `${x.ex}, séance ${n + 1}`));
      expect(trop, nom).toEqual([]);
    }
  });
  it('demande des images aux noms distincts', () => {
    const noms = Object.values(EXERCICES).flatMap((e) => [vignette(e.id), ...imagesDe(e).map((i) => i.f)]);
    expect(new Set(noms).size).toBe(noms.length);
  });
  it('sait nommer et montrer chaque muscle des fiches', () => {
    const [style, dessin] = [lire('../style.css'), lire('../silhouette.svg')];
    for (const m of new Set(Object.values(EXERCICES).flatMap((e) => [...e.muscles.principaux, ...e.muscles.secondaires, ...e.etire]))) expect(Object.keys(muscles)).toContain(m);
    for (const m of Object.keys(muscles)) {
      expect(style.includes(`.m-${m} {`), `${m} dans style.css`).toBe(true);
      expect(new RegExp(`class="(profond )?m-${m}"`).test(dessin), `${m} dans silhouette.svg`).toBe(true);
    }
  });
});
