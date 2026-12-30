// Rouvre chaque lien de la bibliographie : npx vite-node encyclopedie/liens.ts
// Une vidéo se vérifie par son titre et sa chaîne, tels que YouTube les donne. Une étude, par PubMed : une revue retire
// parfois un article, et son adresse s'ouvre toujours.
import SOURCES from './sources.json';
import type { Source } from './types';

const agent = { 'user-agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/140 Safari/537.36' };
const simple = (s: string) => s.normalize('NFD').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().toLowerCase();

async function verifier(s: Source): Promise<string> {
  const signal = AbortSignal.timeout(20_000);
  if (/youtube\.com|youtu\.be/.test(s.url)) {
    const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(s.url)}`, { signal });
    if (!r.ok) return `vidéo introuvable (${r.status})`;
    const v = (await r.json()) as { title: string; author_name: string };
    if (simple(v.title) !== simple(s.titre)) return `titre différent : « ${v.title} »`;
    return simple(v.author_name) === simple(s.auteur) ? '' : `chaîne différente : ${v.author_name}`;
  }
  const r = await fetch(s.url, { headers: agent, signal });
  // Certains éditeurs refusent les robots : le lien peut être bon, à ouvrir à la main.
  return r.ok ? '' : [401, 403, 405, 429].includes(r.status) ? `à ouvrir à la main (${r.status})` : `perdu (${r.status})`;
}

const l = Object.entries(SOURCES as Record<string, Source>);
let perdus = 0;
for (let i = 0; i < l.length; i += 8) {
  await Promise.all(l.slice(i, i + 8).map(async ([k, s]) => {
    const mal = await verifier(s).catch((e: Error) => `pas de réponse (${e.message})`);
    if (!mal) return;
    if (!mal.startsWith('à ouvrir')) perdus++;
    console.log(`${k} : ${mal}\n  ${s.url}`);
  }));
}
const revues = l.map(([, s]) => /pubmed\.ncbi\.nlm\.nih\.gov\/(\d+)/.exec(s.url)?.[1]?.concat('[uid]') ?? /PMC\d+/.exec(s.url)?.[0]?.concat('[pmc]')).filter((x) => !!x);
const chercher = async (filtre = '') => {
  const body = new URLSearchParams({ db: 'pubmed', retmode: 'json', retmax: '500', term: `(${revues.join(' OR ')})${filtre}` });
  const r = await fetch('https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi', { method: 'POST', body, signal: AbortSignal.timeout(30_000) });
  return ((await r.json()) as { esearchresult: { idlist: string[] } }).esearchresult.idlist;
};
const connues = await chercher(), retirees = await chercher(' AND retracted publication[pt]');
if (connues.length < revues.length) {
  console.log(`PubMed ne retrouve que ${connues.length} études sur ${revues.length}.`);
  perdus += revues.length - connues.length;
}
for (const id of retirees) console.log(`étude retirée par sa revue : https://pubmed.ncbi.nlm.nih.gov/${id}/`);
perdus += retirees.length;
console.log(`${l.length} liens et ${revues.length} études, ${perdus} à corriger.`);
process.exitCode = perdus ? 1 : 0;
