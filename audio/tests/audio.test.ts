import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const racine = join(import.meta.dirname, '..');
const lire = (...c: string[]) => JSON.parse(readFileSync(join(racine, ...c), 'utf8'));
type Son = { s: number; f: string; autres?: Son[] };
type Mesure = { empreinte: string; s: number; lufs: number; crete: number; format: [number, number]; couture?: number; temps?: number };
type Plage = Son & { id: string; boucle: [number, number]; ambiance?: string; bloc?: string; couche?: string };
/** Deux notes tenues, une par oreille, que l'app produit elle-même : pas de fichier. */
type Notes = { id: string; couche: string; blocs: string[]; notes: [number, number]; gain: number };

type Fiche = { id: string; nom: string; paroles: { position: string; action: string; conseils: string[] }; phases: { id: string; dire?: string }[]; accessoires?: Record<string, string> };

/** Tout ce que l'app publiée peut avoir à dire. */
function textes(): Record<string, string> {
  const t: Record<string, string> = {};
  for (const [k, v] of Object.entries(lire('..', 'app', 'paroles.json'))) if (typeof v === 'string') t[`app.${k}`] = v;
  for (const { id, nom, paroles, phases, accessoires } of lire('..', 'exercices', 'donnees', 'exercices.json') as Fiche[]) {
    Object.assign(t, { [`${id}.nom`]: nom, [`${id}.position`]: paroles.position, [`${id}.action`]: paroles.action });
    paroles.conseils.forEach((c, i) => (t[`${id}.conseil.${i}`] = c));
    for (const p of phases) if (p.dire) t[`${id}.phase.${p.id}`] = p.dire;
    for (const [quoi, texte] of Object.entries(accessoires ?? {})) t[`${id}.avec.${quoi}`] = texte;
  }
  return t;
}

describe('audio', () => {
  it('dit tous les textes publiés, tels qu’ils sont écrits aujourd’hui', () => {
    const voix: Record<string, { texte: string }> = lire('voix', 'index.json');
    const muets = Object.entries(textes()).filter(([cle, texte]) => voix[cle]?.texte !== texte);
    // l'app se tait plutôt que de dire un ancien texte : relancer audio/outils/voix/voix.py (audio/LISEZMOI.md)
    expect(muets.map(([cle, texte]) => `${cle} : ${texte}`)).toEqual([]);
  });

  it('ne cite que des fichiers présents, et ne garde aucun fichier que rien ne cite', () => {
    for (const dossier of ['voix', 'sons', 'musique']) {
      const cites = new Set(Object.values(lire(dossier, 'index.json') as Record<string, Partial<Son>>).flatMap((e) => [e, ...(e.autres ?? [])].flatMap((x) => x.f ?? [])));
      const presents = readdirSync(join(racine, dossier)).filter((f) => f.endsWith('.mp3'));
      expect([...cites].filter((f) => !presents.includes(f)), dossier).toEqual([]);
      expect(presents.filter((f) => !cites.has(f)), dossier).toEqual([]);
    }
  });

  it('fournit tous les signaux du contrat', () => {
    expect(Object.keys(lire('sons', 'index.json'))).toEqual(
      expect.arrayContaining(['debut', 'fin', 'change', 'cote', 'phase-a', 'phase-b', 'tic',
        ...[3, 2, 1].map((n) => `depart-${n}`), ...[5, 4, 3, 2, 1].map((n) => `compte-${n}`)]),
    );
  });

  it('a quatre plages par ambiance, avec une boucle en secondes entières contenue dans le fichier', () => {
    const tout: (Plage | Notes)[] = lire('musique', 'index.json');
    const plages = tout.filter((p): p is Plage => !('notes' in p));
    const blocs: Record<string, string[]> = {};
    for (const p of plages) {
      const [a, b] = p.boucle;
      expect(b, p.id).toBeLessThan(p.s);
      expect(Number.isInteger(b - a), p.id).toBe(true);
      if (!p.couche) (blocs[p.ambiance!] ??= []).push(p.bloc!);
    }
    // les noms que les réglages gardent sur les appareils
    expect([...new Set(tout.flatMap((p) => p.couche ?? []))]).toEqual(['brun', 'battements']);
    for (const b of Object.values(blocs)) expect(b.sort()).toEqual(['corps', 'elan', 'eveil', 'retour']);
  });

  it('a deux notes par battement, d’un écart lent, une seule paire à la fois', () => {
    const l = (lire('musique', 'index.json') as (Plage | Notes)[]).filter((p): p is Notes => 'notes' in p);
    for (const { id, notes, gain } of l) {
      expect(Math.abs(notes[1] - notes[0]), id).toBeLessThan(20);
      expect(Math.min(...notes), id).toBeGreaterThan(200);
      expect(gain, id).toBeLessThan(-30);
    }
    expect(l.flatMap((p) => p.blocs).sort()).toEqual(['corps', 'elan', 'eveil', 'retour']);
  });

  it('a plusieurs souffles de chaque sens pour chaque durée, et les fichiers cités', () => {
    const souffles: (Son & { sens: string })[] = lire('souffles', 'index.json');
    expect(readdirSync(join(racine, 'souffles')).filter((f) => f.endsWith('.mp3')).sort()).toEqual(souffles.map((e) => e.f).sort());
    for (const sens of ['inspire', 'expire'])
      for (const s of [1, 1.5, 2, 3, 4, 5, 6]) expect(souffles.filter((e) => e.sens === sens && e.s === s).length, `${sens} ${s}`).toBeGreaterThan(2);
  });

  it('n’a que des sons mesurés, au bon niveau et au bon format', () => {
    const mesures: Record<string, Mesure> = lire('mesures.json');
    const presents = ['voix', 'sons', 'souffles', 'musique'].flatMap((d) => readdirSync(join(racine, d)).filter((f) => f.endsWith('.mp3')).map((f) => `${d}/${f}`));
    const empreinte = (f: string) => createHash('sha256').update(readFileSync(join(racine, f))).digest('hex').slice(0, 12);
    // un son changé depuis sa mesure : relancer audio/outils/mesurer.py
    expect(presents.filter((f) => mesures[f]?.empreinte !== empreinte(f))).toEqual([]);
    expect(Object.keys(mesures).sort()).toEqual(presents.sort());

    // sonie permise, crête permise, format : ce que supposent les volumes de l'app (app/src/son/moteur.ts)
    const regles: Record<string, [number, number, number, [number, number]]> = {
      voix: [-21, -18.5, -1, [24000, 1]], sons: [-26, -19, -1, [44100, 2]], souffles: [-43.5, -40.5, -20, [44100, 1]],
      musique: [-27, -26, -3, [44100, 2]], 'musique/brun.mp3': [-39, -37.5, -20, [44100, 2]],
    };
    const fautes = Object.entries(mesures).flatMap(([f, m]) => {
      const [bas, haut, crete, format] = regles[f] ?? regles[f.split('/')[0]!]!;
      return m.lufs < bas || m.lufs > haut || m.crete > crete || `${m.format}` !== `${format}` ? [`${f} : ${m.lufs} LUFS, crête ${m.crete} dB, ${m.format}`] : [];
    });
    expect(fautes).toEqual([]);
  });

  it('annonce les vraies durées, referme ses boucles et garde le temps sur la seconde', () => {
    const mesures: Record<string, Mesure> = lire('mesures.json');
    for (const dossier of ['voix', 'sons', 'souffles', 'musique'])
      for (const e of Object.values(lire(dossier, 'index.json') as Record<string, Son>).flatMap((x) => [x, ...(x.autres ?? [])]))
        if (e.f) expect(Math.abs(mesures[`${dossier}/${e.f}`]!.s - e.s), e.f).toBeLessThan(0.1);
    for (const p of (lire('musique', 'index.json') as (Plage | Notes)[]).filter((x): x is Plage => 'f' in x)) {
      const m = mesures[`musique/${p.f}`]!;
      expect(m.couture, p.id).toBeLessThan(p.couche ? -12 : -25); // un bruit supporte un raccord moins exact
      if (m.temps !== undefined) expect(Math.abs(m.temps), p.id).toBeLessThan(20);
    }
  });

  it('a le son de référence de la voix', () => {
    expect(existsSync(join(racine, 'voix', lire('voix', 'reglages.json').voix.reference))).toBe(true);
  });
});
