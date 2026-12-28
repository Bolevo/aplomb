// Montre des séances et résume plusieurs mois simulés.
//   npx vite-node exercices/outils/rapport.ts [jours=180] [assiduité=0.85] [niveau=0] [minutes=15] [accent=equilibre]
import { partMuscle } from '../commun';
import { composer, dureeTotale } from '../composer';
import reglages from '../donnees/reglages.json';
import { EXERCICES, parcours } from '../index';
import type { Seance } from '../types';
import { simuler } from './simuler';

const [jours = '180', assiduite = '0.85', niveau = '0', minutes = '15', accent] = process.argv.slice(2);
const { seances, fin } = simuler(
  { niveau: +niveau, assiduite: +assiduite, materiel: ['poids', 'elastique', 'coussin'], minutes: +minutes, accent, echec: 0.05 }, +jours,
);

function montrer(n: number, s: Seance) {
  console.log(`\nJour ${n + 1} · ${s.titre} · ${Math.round(dureeTotale(s.etapes))} s`);
  let bloc = '';
  for (const e of s.etapes) {
    const x = EXERCICES[e.ex]!;
    const plus = [e.cote, e.avec?.join('+'), e.variante].filter(Boolean).join(' ');
    console.log(`  ${(e.bloc === bloc ? '' : e.bloc).padEnd(7)}${x.position.padEnd(14)}+${String(e.prep).padStart(2)}  ${String(e.duree).padStart(3)} s  ${x.nom} ${plus}`);
    bloc = e.bloc;
  }
}
for (const i of [0, 1, 2, Math.floor(seances.length / 2), seances.length - 1]) if (seances[i]) montrer(seances[i].n, seances[i].s);

const semaines = +jours / 7;
const somme = (o: Record<string, number>, k: string, v: number) => (o[k] = (o[k] ?? 0) + v);
const volume: Record<string, number> = {}, etire: Record<string, number> = {}, vus: Record<string, number> = {}, titres: Record<string, number> = {}, blocs: Record<string, number> = {};
let prep = 0, postures = 0;
for (const { s } of seances) {
  somme(titres, s.titre, 1);
  s.etapes.forEach((e, i) => {
    const x = EXERCICES[e.ex]!;
    const part = x.bilateral ? 0.5 : 1;
    prep += e.prep;
    somme(blocs, e.bloc, (e.prep + e.duree) / 60 / seances.length);
    if (x.position !== EXERCICES[s.etapes[i - 1]?.ex ?? '']?.position) postures++;
    if (e.cote !== 'G') somme(vus, e.ex, 1);
    if (x.effort >= 2) {
      const series = Math.min(1.5, e.duree / 35) * part * partMuscle(x);
      x.muscles.principaux.forEach((m) => somme(volume, m, series));
      x.muscles.secondaires.forEach((m) => somme(volume, m, series / 2));
    }
    x.etire.forEach((m) => somme(etire, m, e.duree * part));
  });
}
const contre = (o: Record<string, number>, cible: Record<string, number>, d: number) =>
  Object.entries(cible).map(([m, c]) => `${m} ${((o[m] ?? 0) / semaines).toFixed(d)}/${c}`).join(', ');
const arrondir = (o: Record<string, number>) => Object.entries(o).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(', ');

console.log(`\n${seances.length} séances. Placement : ${(prep / seances.length).toFixed(0)} s. Changements de posture : ${(postures / seances.length).toFixed(1)}.`);
console.log('Minutes par bloc :', arrondir(blocs));
console.log('Titres :', titres);
console.log('Séries par semaine (faites/visées) :', contre(volume, reglages.volume, 1));
console.log('Secondes d’étirement par semaine :', contre(etire, reglages.etirement, 0));
console.log('Jamais proposés :', Object.keys(EXERCICES).filter((x) => !vus[x]).join(', '));
console.log('Où en est chaque lignée :', parcours(fin).filter((x) => x.avancee < 1).map((x) => `${x.ex} ${x.avancee.toFixed(2)}`).join(', '));
console.log('Prochaine séance :', composer(fin).titre);
