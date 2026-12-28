// The guides for whoever changes the app, people or AIs, say what is true today: the files they name exist, they all
// give the same address, and the help credits what the app is made with.
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ZONES } from '../../exercices';
import fiches from '../../exercices/donnees/exercices.json';
import paquet from '../../package.json';

const racine = new URL('../../', import.meta.url);
const lire = (f: string) => readFileSync(new URL(f, racine), 'utf8');
const GUIDES = ['AGENTS.md', 'README.md', 'NOTICE.md', 'docs/IA.md', 'docs/EXERCICE.md', 'docs/CONTRAT.md'];
const depot = paquet.repository.replace('github:', ''), [compte, nom] = depot.split('/');

describe('the guides', () => {
  it.each(GUIDES)('%s names files that exist', (guide) => {
    const chemins = lire(guide).match(/(?<![\w./-])(?:app|audio|docs|encyclopedie|exercices|personnage)\/[\w./-]*\w/g) ?? [];
    const du_depot = [...lire(guide).matchAll(/\/main\/([\w./-]*\w)/g)].map((m) => m[1]);
    expect([...new Set([...chemins, ...du_depot])].filter((f) => !existsSync(new URL(f, racine)))).toEqual([]);
  });

  it('give one address, the one of package.json', () => {
    for (const f of [...GUIDES, 'encyclopedie/README.md', 'exercices/README.md', 'personnage/README.md', 'audio/LISEZMOI.md']) {
      const la = [...lire(f).matchAll(new RegExp(`(?:github|githubusercontent)\\.com/(${compte}/[\\w-]+)|${compte}\\.github\\.io/([\\w-]+)`, 'gi'))];
      expect([...new Set(la.map((m) => m[1] ?? `${compte}/${m[2]}`))].filter((x) => x !== depot), f).toEqual([]);
    }
    // the pages take it from the build (vite.config.ts)
    for (const f of ['app/aide.html', 'app/encyclopedie.html']) expect(lire(f), f).not.toMatch(new RegExp(`${compte}[./][\\w.]*/?${nom}`, 'i'));
  });

  it('list every field of an exercise', () => {
    const guide = lire('docs/EXERCICE.md');
    const champs = new Set((fiches as object[]).flatMap((e) => Object.keys(e)));
    expect([...champs].filter((c) => !guide.includes(`\`${c}`))).toEqual([]);
    expect(ZONES.filter((z) => !guide.includes(`\`${z.id}\``))).toEqual([]);
  });
});

describe('the help', () => {
  const aide = lire('app/aide.html');
  const ids = new Set([...aide.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));

  it('leads to its own parts', () => {
    const vers = [...aide.matchAll(/(?:href="#|data-copier=")([^"]+)"/g)].map((m) => m[1]);
    expect(vers.filter((x) => !ids.has(x))).toEqual([]);
  });
  it('never leaves a mark alone on a line', () => {
    expect(aide.match(/.{0,30}(?:« | »| [:;?!](?=[\s<"])).{0,10}/g) ?? []).toEqual([]);
  });
  it('names the part of the guide it sends an AI to', () => {
    const partie = /suis la partie « ([^»]+) »/.exec(aide.replace(/\u00a0/g, ' '))![1].replace('’', "'");
    expect(lire('docs/IA.md')).toMatch(new RegExp(`^## \\d\\. ${partie}$`, 'm'));
  });
  it('credits every library the app is delivered with, as NOTICE.md does', () => {
    for (const texte of [aide, lire('NOTICE.md')])
      for (const lib of Object.keys(paquet.dependencies)) expect(texte.toLowerCase()).toContain(lib.split('/').at(-1)!);
  });
});
