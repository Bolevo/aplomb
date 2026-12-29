// Écrit la page : tout le contenu d'encyclopedie.html, à partir des fiches de exercices/ et de leur documentation.
// Appelé à chaque construction (vite.config.ts). Aucune donnée n'est écrite ici, seulement la façon de la montrer.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { marked } from 'marked';
import { dureeCycle, LIGNEES, PAR_ID, REGLAGES } from '../exercices/commun';
import { CATEGORIES, EXERCICES, MATERIEL, NIVEAUX, themeDeExercice, ZONES } from '../exercices/index';
import { simuler } from '../exercices/outils/simuler';
import { decouverte, degreInitial, plafond, rangDe } from '../exercices/progression';
import type { Etape, Exercice } from '../exercices/types';
import { HAUTEUR, imagesDe, LARGEUR, phasesDe, vignette } from './images';
import MUSCLES from './muscles.json';
import PRECAUTIONS from './precautions.json';
import RELIRE from './relire.json';
import SOURCES from './sources.json';
import type { Fiche, Precautions, Source } from './types';

const ici = (f: string) => new URL(f, import.meta.url);
const lire = (f: string) => readFileSync(ici(f), 'utf8');
const SOURCE = SOURCES as Record<string, Source>;
const PRUDENCE = PRECAUTIONS as Precautions;
const MUSCLE = MUSCLES as Record<string, { nom: string; ou: string; parties: string; role: string }>;

/** La documentation de chaque exercice qui en a une. */
export const fiches = (): Record<string, Fiche> =>
  Object.fromEntries((existsSync(ici('./fiches/')) ? readdirSync(ici('./fiches/')) : []).filter((f) => f.endsWith('.json')).map((f) => [f.slice(0, -5), JSON.parse(lire(`./fiches/${f}`)) as Fiche]));

// ───────────── Écrire

const h = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
/** Comme dans un livre : aucune ligne ne commence par une ponctuation, apostrophes courbes. */
const t = (s: string) => h(s).replace(/'/g, '’').replace(/ ([:;?!»%])/g, '\u00a0$1').replace(/« /g, '«\u00a0').replace(/(\d) (?=\d{3}\b)/g, '$1\u202f');
const maj = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const min = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
const et = (l: string[]) => (l.length < 2 ? (l[0] ?? '') : `${l.slice(0, -1).join(', ')} et ${l.at(-1)}`);
const nombre = (x: number, d = 1) => x.toLocaleString('fr-FR', { maximumFractionDigits: d });
const lien = (id: string) => `<a href="#${id}">${t(PAR_ID.get(id)!.nom)}</a>`;
const muscle = (m: string) => `<a href="#muscle-${m}">${t(min(MUSCLE[m]!.nom))}</a>`;
const jauge = (n: number, sur: number, quoi: string) => `<span class="jauge" role="img" aria-label="${quoi} ${n} sur ${sur}">${'<i class="oui"></i>'.repeat(n)}${'<i></i>'.repeat(sur - n)}</span>`;
const ligne = (nom: string, valeur: string) => (valeur ? `<div><dt>${nom}</dt><dd>${valeur}</dd></div>` : '');

// ───────────── Ce qui se calcule

const POSITION: Record<string, string> = { debout: 'debout', 'quatre-pattes': 'à quatre pattes', ventre: 'sur le ventre', cote: 'sur le côté', dos: 'sur le dos', assis: 'position assise', tailleur: 'en tailleur' };
const STYLE = { pilates: 'Pilates', renfo: 'Renforcement', yoga: 'Yoga', mobilite: 'Mobilité' };
const materiel = (m: string) => min(MATERIEL.find((x) => x.id === m)!.nom);
const travaille = (e: Exercice) => [...e.muscles.principaux, ...e.muscles.secondaires];
const etirement = (e: Exercice) => e.famille === 'souplesse' || e.famille === 'calme';
const communs = (a: string[], b: string[]) => a.filter((m) => b.includes(m)).length;

/** Les exercices d'autres lignées qui ressemblent le plus à celui-ci, le meilleur de chaque lignée. */
function voisins(e: Exercice, garder: (x: Exercice) => boolean, note: (x: Exercice) => number, n: number): string[] {
  const l = Object.values(EXERCICES).filter((x) => x.lignee !== e.lignee && garder(x)).map((x) => ({ x, s: note(x) - 0.01 * Math.abs(x.niveau - e.niveau) }));
  const vues = new Set<string>();
  return l.filter(({ s }) => s > 0.5).sort((a, b) => b.s - a.s).filter(({ x }) => !vues.has(x.lignee) && vues.add(x.lignee)).slice(0, n).map(({ x }) => x.id);
}
function associations(e: Exercice): [string, string[]][] {
  const P = e.muscles.principaux;
  if (etirement(e))
    return e.etire.length ? [['Étire ce que travaillent', voisins(e, (x) => !etirement(x) && x.famille !== 'eveil', (x) => communs(x.muscles.principaux, e.etire), 5)], ['Étire la même zone', voisins(e, etirement, (x) => communs(x.etire, e.etire), 5)]] : [];
  return [
    ['Travaillent les mêmes muscles', P.length ? voisins(e, (x) => !etirement(x) && x.famille !== 'eveil', (x) => (2 * communs(x.muscles.principaux, P)) / (x.muscles.principaux.length + P.length), 5) : []],
    ['Pour étirer ces muscles ensuite', P.length ? voisins(e, etirement, (x) => communs(x.etire, P) / Math.sqrt(x.etire.length || 1), 4) : []],
  ];
}

/** Part des séances « Complet » de 15 minutes où l'exercice revient, pour chaque niveau : six mois simulés, tous les accessoires.
 *  Un exercice qui tient lieu des gestes au sol ne vient que sans tapis : il se mesure sur six mois sans tapis. */
interface Mesure { nom: string; part: Record<string, number>; lignee: Record<string, number>; blocs: Record<Etape['bloc'], number>; ex: number }
const mesures: Record<string, Mesure[]> = {};
const mesurer = (tapis = true) =>
  (mesures[String(tapis)] ??= NIVEAUX.map(({ id, nom }) => {
    const { seances } = simuler({ niveau: id, assiduite: 0.85, materiel: MATERIEL.map((m) => m.id), tapis, minutes: 15, echec: 0.05 }, 180);
    const m: Mesure = { nom, part: {}, lignee: {}, blocs: { eveil: 0, corps: 0, retour: 0 }, ex: 0 };
    const compter = (dans: Record<string, number>, x: Iterable<string>) => { for (const k of new Set(x)) dans[k] = (dans[k] ?? 0) + 1 / seances.length; };
    for (const { s } of seances) {
      const ex = s.etapes.map((e) => e.ex);
      compter(m.part, ex);
      compter(m.lignee, ex.map((x) => PAR_ID.get(x)!.lignee));
      for (const e of s.etapes) m.blocs[e.bloc] += (e.prep + e.duree) / seances.length;
      m.ex += new Set(ex).size / seances.length;
    }
    return m;
  }));
const minutes = (s: number) => `${Math.floor(Math.round(s / 5) / 12)} min ${String((Math.round(s / 5) % 12) * 5).padStart(2, '0')}`;
/** L'échauffement de l'app, du plus court au plus long selon le niveau. */
function echauffement(): string {
  const l = [...new Set(mesurer().map((m) => m.blocs.eveil).sort((a, b) => a - b).map(minutes))];
  return l.length > 1 ? `de ${l[0]} à ${l.at(-1)}` : l[0]!;
}
const souvent = (p = 0) => (!p ? 'jamais' : p > 0.67 ? 'presque chaque séance' : `1 séance sur ${Math.round(1 / p)}`);

/** Quand l'app propose d'elle-même cet exercice, niveau par niveau. Les réponses pareilles sont réunies. */
const PAS = REGLAGES.progression.ouverture.seances, ETAPES = [0, 1, 2, 3].map((n) => n * PAS);
const ouvert = (e: Exercice, niveau: number) => ETAPES.find((s) => e.rang <= plafond(e.lignee, niveau, s));
const depart = (e: Exercice, niveau: number) => rangDe(degreInitial(e.lignee, niveau));
/** Le nombre de séances faites avant lequel il ne vient jamais ; rien, si l'app ne le propose jamais d'elle-même. */
export const attente = (e: Exercice, niveau: number) => {
  const s = ouvert(e, niveau);
  return s === undefined ? s : Math.max(s, e.rang > depart(e, niveau) ? 0 : decouverte(e, niveau));
};
function propose(e: Exercice): string {
  const l = new Map<string, string[]>(), sans = e.sansTapis ? 'Seulement dans les séances sans tapis<br>' : '';
  for (const { id, nom } of NIVEAUX) {
    const s = attente(e, id), d = depart(e, id);
    const x = s === undefined ? 'seulement si la personne le demande'
      : e.rang < d ? 'les jours doux, après un arrêt, ou si la suite est trop dure'
      : s ? `après ${s} séances${e.rang > d ? ' au moins' : ''}`
      : e.rang > d ? 'après la variante précédente'
      : 'dès le départ';
    l.set(x, [...(l.get(x) ?? []), nom]);
  }
  return sans + [...l].map(([x, n]) => (l.size === 1 ? maj(x) : `${t(n.join(', '))} : ${x}`)).join('<br>');
}
/** La même règle d'un coup d'œil : la difficulté que chaque niveau atteint de lui-même, et le nombre d'exercices que cela ouvre. */
function niveaux(): string {
  const cellule = (niveau: number, s: number) => {
    const l = Object.values(EXERCICES).filter((e) => e.rang <= plafond(e.lignee, niveau, s));
    return `<td>${Math.max(...l.map((e) => e.niveau))} <small>(${l.length})</small></td>`;
  };
  const etapes = ETAPES.filter((s, i) => !i || NIVEAUX.some((n) => Object.values(EXERCICES).some((e) => ouvert(e, n.id) === s)));
  return `<div class="large"><table><thead><tr>${['Niveau choisi', ...etapes.map((s) => (s ? `Après ${s} séances` : 'Au début'))].map((x) => `<th scope="col">${x}</th>`).join('')}</tr></thead><tbody>
${REGLAGES.niveaux.map((n) => `<tr><th scope="row">${t(n.nom)}<br><small>${t(n.detail)}</small></th>${etapes.map((s) => cellule(n.id, s)).join('')}</tr>`).join('\n')}</tbody></table></div>`;
}

/** Les réglages de l'app pour cet exercice : ce qu'un relecteur peut contester. */
function reglages(e: Exercice): string {
  const cycle = dureeCycle(e), seul = LIGNEES.get(e.lignee)!.length < 2;
  const quoi = e.mode === 'tenue' ? 'respirations' : 'répétitions';
  const s = e.doses.map((n) => `${Math.round(n * cycle)}`);
  const zones = e.sollicite.filter((z) => z !== 'equilibre').map((z) => min(ZONES.find((x) => x.id === z)!.nom));
  const theme = CATEGORIES.find((c) => c.id === themeDeExercice(e.id))!;
  return `<dl class="reglages">
${ligne('Difficulté', `${jauge(e.niveau, 5, 'Difficulté')} ${e.niveau} sur 5`)}
${ligne('Effort', `${jauge(e.effort, 5, 'Effort')} ${e.effort} sur 5`)}
${ligne('Souffle', e.cardio ? `${jauge(e.cardio, 3, 'Souffle')} ${['monte un peu', 'monte nettement', 'monte beaucoup'][e.cardio - 1]}` : '')}
${ligne('Rythme', e.mode === 'tenue' ? `tenue, ${nombre(cycle)} s par respiration` : `${nombre(cycle)} s par répétition${e.cotes === 'alterne' ? ', les deux côtés compris' : ''}`)}
${ligne('Série', `${e.doses.join(', ')} ${quoi}${e.bilateral ? ' par côté' : ''} selon le palier, soit ${s.join(', ')} s`)}
${ligne('Rangé dans', `${t(theme.nom)}, ${t(min(theme.groupes.find((g) => g.id === e.groupe)!.nom))}`)}
${ligne('Style', STYLE[e.style])}
${ligne('À ménager', zones.length ? `écarté si l’on ménage : ${t(zones.join(', '))}` : 'jamais écarté')}
${ligne('Équilibre', e.sollicite.includes('equilibre') ? 'le fait travailler' : '')}
${ligne('Proposé', propose(e))}
${ligne(`Fréquence simulée${e.sansTapis ? ', sans tapis' : ''}`, mesurer(!e.sansTapis).map((f) => `${t(f.nom)} : ${seul ? souvent(f.part[e.id]) : `${souvent(f.lignee[e.lignee])}, celui-ci ${souvent(f.part[e.id])}`}`).join('<br>') + (seul ? '' : '<br><small>D’abord toutes ses variantes ensemble.</small>'))}
${ligne('Identifiant', `<code>${e.id}</code>`)}
</dl>`;
}

// ───────────── Un exercice

function corps(e: Exercice): string {
  const c = (l: string[], v: string) => l.map((m) => `--${m}:var(--${v})`);
  const style = [...c(e.etire, 'etire'), ...c(e.muscles.secondaires, 'secondaire'), ...c(e.muscles.principaux, 'principal')].join(';');
  if (!style) return '';
  const l = (nom: string, cle: string, x: string[]) => (x.length ? `<div><dt><i style="background:var(--${cle})"></i>${nom}</dt><dd>${x.map(muscle).join(', ')}</dd></div>` : '');
  return `<h5>Muscles</h5>
<div class="anatomie" style="${style}">
<svg viewBox="0 0 602 1460" aria-hidden="true"><use href="#corps-face"/></svg><svg viewBox="0 0 602 1460" aria-hidden="true"><use href="#corps-dos"/></svg>
<dl>${l('Travaillent surtout', 'principal', e.muscles.principaux)}${l('Aident', 'secondaire', e.muscles.secondaires)}${l('S’étirent', 'etire', e.etire)}</dl>
</div>`;
}

function poses(e: Exercice): string {
  const images = imagesDe(e);
  const souffle = (s: string | null | undefined) => (s === 'inspire' ? 'inspirez' : s === 'expire' ? 'soufflez' : '');
  const vues = phasesDe(e).map(({ p }, i) => {
    const r = p.respiration;
    const quand = r ? `inspirez ${nombre(r[0])} s, soufflez ${nombre(r[1])} s` : [`${nombre(p.s)} s`, souffle(p.souffle)].filter(Boolean).join(', ');
    return figure(images[i]!.f, `${e.nom}, ${p.pose ?? ''}`, `<b>${e.mode === 'tenue' ? 'Tenue' : `${i + 1}. ${t((p.dire ?? '').replace(/\.$/, ''))}`}</b> <small>${t(quand)}</small><br>${t(p.pose ?? '')}`);
  });
  const avec = images.filter((i) => i.option).map((i) => figure(i.f, `${e.nom}, ${materiel(i.option!)}`, `<b>${t(maj(materiel(i.option!)))}</b> <small>facultatif</small><br>${t(e.accessoires![i.option!]!)}`));
  return `<div class="poses">${[...vues, ...avec].join('')}</div>`;
}
const figure = (f: string, alt: string, legende: string) => `<figure><img loading="lazy" src="./nanou/${f}" width="${LARGEUR}" height="${HAUTEUR}" alt="${t(alt)}"><figcaption>${legende}</figcaption></figure>`;

function variantes(e: Exercice): string {
  const l = LIGNEES.get(e.lignee)!;
  const departs = new Map<string, string[]>();
  for (const n of NIVEAUX) {
    const x = l[Math.min(l.length, rangDe(degreInitial(e.lignee, n.id))) - 1]!;
    departs.set(x.id, [...(departs.get(x.id) ?? []), n.nom]);
  }
  const suite = l.length < 2 ? '' : `<ol class="lignee">${l.map((x) => `<li${x === e ? ' class="ici"' : ''}>${x === e ? `<b>${t(x.nom)}</b>` : lien(x.id)}<small>difficulté ${x.niveau}${departs.has(x.id) ? `. Point de départ de : ${departs.get(x.id)!.map((n) => t(`« ${n} »`)).join(', ')}` : ''}</small></li>`).join('')}</ol>`;
  const phrase = (m: string, quand: string) => `<li><b>${t(maj(materiel(m)))}</b>, ${quand} : ${t(e.accessoires![m]!)}</li>`;
  const accessoires = [...e.materiel.map((m) => phrase(m, 'nécessaire')), ...e.option.map((m) => phrase(m, 'facultatif'))];
  return `<h5>Variantes</h5>${suite}
<ul><li><b>Plus facile</b> : ${t(e.detail.plusFacile)}</li><li><b>Plus dur</b> : ${t(e.detail.plusDur)}</li>${accessoires.join('')}</ul>`;
}

// ───────────── Sa documentation

/** Numérote les sources dans l'ordre où le texte les cite. `[nous]` : notre jugement. */
function citer(id: string) {
  const l: string[] = [];
  const texte = (s: string) =>
    t(s).replace(/ ?\[([a-z0-9-]+)\]/g, (_, k: string) => {
      if (k === 'nous') return ' <span class="avis">avis de l’équipe</span>';
      if (!l.includes(k)) l.push(k);
      const n = l.indexOf(k) + 1;
      return `<sup><a href="#${id}-source-${n}" aria-label="Source ${n}">${n}</a></sup>`;
    });
  return { l, texte };
}
const LU = { page: 'lu', resume: 'résumé lu', titre: 'titre et chaîne vérifiés, contenu non regardé' };
const LANGUE = { fr: '', en: 'en anglais', de: 'en allemand', ja: 'en japonais', zh: 'en chinois', es: 'en espagnol' };
const reference = (k: string) => {
  const s = SOURCE[k]!;
  return `<a href="${h(s.url)}" rel="noreferrer">${t(s.titre)}</a>, ${t([s.auteur, s.annee, LANGUE[s.langue]].filter(Boolean).join(', '))}. ${s.note ? `${t(s.note)} ` : ''}<small>(${LU[s.lu]})</small>`;
};

function documentation(e: Exercice, F: Record<string, Fiche>): string {
  const { l, texte } = citer(e.id);
  const groupes = (partie?: 'anatomie') => PRUDENCE.groupes.filter((g) => g.partie === partie && (g.position === e.position || g.famille === e.famille || g.ex?.includes(e.id))).map((g) => g.texte);
  const partagees = () => [...groupes(), ...e.sollicite.map((z) => PRUDENCE.zones[z]!)].map(texte);
  const communes = '<a href="#precautions">Précautions communes à tous les exercices</a>';
  const sources = () => (l.length ? `<h5>Sources</h5><ol class="sources">${l.map((k, i) => `<li id="${e.id}-source-${i + 1}">${reference(k)}</li>`).join('')}</ol>` : '');
  const f = F[e.id];
  if (!f)
    return `<div class="doc"><h5>À adapter ou à éviter</h5><ul>${partagees().map((z) => `<li>${z}</li>`).join('')}<li>${communes}</li></ul>${sources()}
<p class="attente">Anatomie, technique et risques propres à cet exercice : pas encore écrits.</p></div>`;
  const liste = (x: string[]) => `<ul>${x.map((s) => `<li>${texte(s)}</li>`).join('')}</ul>`;
  const partie = (titre: string, x: string[], dessin: (x: string[]) => string = liste) => (x.length ? `<h5>${titre}</h5>${dessin(x)}` : '');
  const paragraphes = (x: string[]) => x.map((s) => `<p>${texte(s)}</p>`).join('');
  const erreurs = f.erreurs.length ? `<h5>Erreurs courantes</h5><table><thead><tr><th>Ce qu’on voit</th><th>Comment corriger</th></tr></thead><tbody>${f.erreurs.map((x) => `<tr><td>${texte(x.quoi)}</td><td>${texte(x.corriger)}</td></tr>`).join('')}</tbody></table>` : '';
  const doc = [
    f.comme ? `<p class="comme">Ce qui est dit de ${lien(f.comme)} vaut aussi ici. En plus :</p>` : '',
    partie('Anatomie', [...f.anatomie, ...groupes('anatomie')], paragraphes),
    partie('Technique', f.technique),
    erreurs,
    partie('Ce qu’il charge', f.risques),
    `<h5>À adapter ou à éviter</h5><ul>${[...f.prudence.map(texte), ...partagees(), communes].map((s) => `<li>${s}</li>`).join('')}</ul>`,
  ].join('');
  return `<div class="doc">${doc}
${f.videos.length ? `<h5>En vidéo</h5><ul>${f.videos.map((k) => `<li>${reference(k)}</li>`).join('')}</ul>` : ''}
${sources()}
<p class="relu">${f.relu?.length ? f.relu.map((r) => `Relu par ${t(r.par)}, ${t(r.le)}. ${t(r.note ?? '')}`).join(' ') : 'Pas encore relu par un professionnel.'}</p></div>`;
}

/** Ce que cherchent les filtres : les mêmes mots que ceux qu'on lit. */
function article(e: Exercice, F: Record<string, Fiche>): string {
  const [un, deux] = [e.muscles.principaux, e.muscles.secondaires];
  const avec = [...e.materiel.map(materiel), ...e.option.map((m) => `${materiel(m)} en option`)];
  const cherche = [e.nom, e.id, ...(F[e.id]?.noms ?? []), ...[...travaille(e), ...e.etire].map((m) => MUSCLE[m]!.nom), e.detail.but, STYLE[e.style], POSITION[e.position]].join(' ');
  const liens = associations(e).filter(([, l]) => l.length).map(([nom, l]) => `<li><b>${nom}</b> : ${l.map(lien).join(', ')}</li>`);
  const noms = F[e.id]?.noms ?? [];
  return `<article id="${e.id}" data-q="${t(cherche)}" data-position="${e.position}" data-niveau="${e.niveau}" data-materiel="${e.materiel.join(' ') || 'aucun'}" data-option="${e.option.join(' ')}" data-muscles="${[...un, ...deux, ...e.etire].join(' ')}" data-zones="${e.sollicite.join(' ')}" data-doc="${F[e.id] ? 'oui' : 'non'}">
<details><summary>
<img loading="lazy" src="./nanou/${vignette(e.id)}" width="160" height="120" alt="">
<span class="titre"><h4>${t(e.nom)}</h4><small>${t([POSITION[e.position], ...avec].join(', '))}</small></span>
<span class="resume">${t(et((un.length ? un : e.etire.length ? e.etire : deux).map((m) => min(MUSCLE[m]!.nom))))}</span>
${jauge(e.niveau, 5, 'Difficulté')}
</summary>
<div class="fiche">
<p class="but">${t(maj(e.detail.but))}${noms.length ? ` <small>Autres noms : ${t(noms.join(', '))}.</small>` : ''}</p>
<h5>Ce que montre Nanou</h5>
${poses(e)}
<div class="outils"><button type="button" data-voir="${e.id}">Voir Nanou bouger</button><a href="./#exercice=${e.id}">Ouvrir dans l’app</a><a href="#${e.id}" data-copier>Copier le lien</a><a href="#${e.id}" data-imprimer>Imprimer cette fiche</a></div>
<div class="colonnes"><div>
<h5>Consignes de l’app</h5>
<p>${t(e.paroles.position)} ${t(e.paroles.action)}${e.cotes === 'separes' ? ' <small>Décrit du côté droit ; l’autre côté est son miroir.</small>' : ''}</p>
<ul>${e.paroles.conseils.map((c) => `<li>${t(c)}</li>`).join('')}<li><b>À éviter</b> : ${t(e.detail.eviter)}</li></ul>
${variantes(e)}
${liens.length ? `<h5>Exercices liés</h5><ul>${liens.join('')}</ul>` : ''}
</div><div>
${corps(e)}
<h5>Réglages dans l’app <small>notre jugement</small></h5>
${reglages(e)}
</div></div>
${documentation(e, F)}
<div class="relecture"><b>Relecture</b> Nom, qualité, date :<br>Juste, à corriger, à retirer :<br>Remarques :</div>
</div></details></article>`;
}

// ───────────── Les autres parties

/** Les exercices d'une même lignée se suivent, du plus simple au plus dur. */
function parLignee(ids: string[]): Exercice[] {
  const l = ids.map((id) => PAR_ID.get(id)!);
  const rang = new Map<string, number>();
  l.forEach((e, i) => rang.has(e.lignee) || rang.set(e.lignee, i));
  return l.sort((a, b) => rang.get(a.lignee)! - rang.get(b.lignee)! || a.rang - b.rang);
}

function precautions(): string {
  const { l, texte } = citer('precautions');
  return `<dl class="precautions">${PRUDENCE.tous.map((p) => `<div><dt>${t(p.quoi)}</dt><dd>${texte(p.texte.replace('|echauffement|', echauffement()))}</dd></div>`).join('')}</dl>
<h5>Sources</h5><ol class="sources">${l.map((k, i) => `<li id="precautions-source-${i + 1}">${reference(k)}</li>`).join('')}</ol>`;
}

/** Une ligne par exercice, dans l'ordre de la liste : par là se voient les erreurs de classement. */
function tableau(): string {
  // un lien plutôt qu'un bouton : à l'impression, Chrome ne répète pas des titres de colonnes qui contiennent des boutons
  const bouton = (nom: string) => `<th scope="col"><a href="#tableau" role="button">${nom}</a></th>`;
  const lignes = CATEGORIES.flatMap((c) => c.groupes.flatMap((g) => parLignee(g.ex).map((e) => {
    const l = LIGNEES.get(e.lignee)!, i = l.indexOf(e);
    const muscles = e.muscles.principaux.length ? e.muscles.principaux : e.etire;
    const zones = e.sollicite.filter((z) => z !== 'equilibre').map((z) => min(ZONES.find((x) => x.id === z)!.nom));
    return `<tr data-de="${e.id}"><th scope="row"><img loading="lazy" src="./nanou/${vignette(e.id)}" width="160" height="120" alt="">${lien(e.id)}</th><td><i class="point" data-theme="${c.id}"></i>${t(g.nom)}</td><td>${t((muscles === e.etire && muscles.length ? 'étire : ' : '') + muscles.map((m) => min(MUSCLE[m]!.nom)).join(', '))}</td><td>${e.niveau}</td><td>${e.effort}</td><td>${e.cardio ?? ''}</td><td>${t(zones.join(', '))}</td><td>${l[i - 1] ? lien(l[i - 1]!.id) : ''}</td><td>${l[i + 1] ? lien(l[i + 1]!.id) : ''}</td></tr>`;
  })));
  return `<table><thead><tr>${['Exercice', 'Groupe', 'Muscles visés', 'Difficulté', 'Effort', 'Souffle', 'À ménager', 'Plus simple', 'Plus dur'].map(bouton).join('')}</tr></thead><tbody>${lignes.join('\n')}</tbody></table>`;
}

/** Ce que les réglages donnent vraiment, en regard de ce qui est recommandé. */
function seances(): string {
  const avecTapis = Object.values(EXERCICES).filter((e) => !e.sansTapis).length;
  return `<div class="large"><table><thead><tr>${['Niveau', 'Échauffement', 'Corps de séance', 'Retour au calme', 'Exercices par séance', 'Exercices vus en six mois'].map((x) => `<th scope="col">${x}</th>`).join('')}</tr></thead><tbody>
${mesurer().map((m) => `<tr><th scope="row">${t(m.nom)}</th><td>${minutes(m.blocs.eveil)}</td><td>${minutes(m.blocs.corps)}</td><td>${minutes(m.blocs.retour)}</td><td>${nombre(m.ex)}</td><td>${Object.keys(m.part).length} sur ${avecTapis}</td></tr>`).join('\n')}</tbody></table></div>`;
}

function glossaire(): string {
  const tous = Object.values(EXERCICES);
  const volume = REGLAGES.volume as Record<string, number>, etire = REGLAGES.etirement as Record<string, number>;
  return Object.entries(MUSCLE).map(([id, m]) => {
    const l = (nom: string, x: Exercice[]) => (x.length ? `<p><b>${nom}</b> (${x.length}) : ${x.map((e) => lien(e.id)).join(', ')}</p>` : '');
    const vise = [volume[id] && `${volume[id]} séries par semaine`, etire[id] && `${etire[id]} s d’étirement par semaine`].filter(Boolean).join(', ');
    return `<article id="muscle-${id}" class="muscle"><h3>${t(m.nom)}</h3><p>${t(m.ou)}. ${t(m.parties)}. ${t(m.role)}${vise ? ` <small>Visé par l’app : ${vise}.</small>` : ''}</p>
${l('Travaille surtout dans', tous.filter((e) => e.muscles.principaux.includes(id)))}${l('Aide dans', tous.filter((e) => e.muscles.secondaires.includes(id)))}${l('S’étire dans', tous.filter((e) => e.etire.includes(id)))}</article>`;
  }).join('\n');
}

/** Les fiches où une erreur coûterait le plus, dans l'ordre. */
const relire = () => RELIRE.map(({ quoi, ex }) => `<li>${t(quoi)} : ${ex.map(lien).join(', ')}.</li>`).join('');

/** L'échelle des deux notes, telle que l'écrit le mode d'emploi des exercices. */
const echelle = () => deMarkdown(/\n## Noter un exercice\n([\s\S]*?)(?=\n## )/.exec(lire('../exercices/README.md'))![1]!).replace('<code>niveau</code>', '<b>La difficulté</b>').replace('<code>effort</code>', '<b>L’effort</b>');
/** SOURCES.md, tel quel : la méthode est écrite là, et nulle part ailleurs. */
const methode = () => deMarkdown(lire('../exercices/SOURCES.md').replace(/^# .*\n/, ''));
function deMarkdown(texte: string): string {
  const html = marked.parse(texte, { async: false, gfm: true });
  return html.replace(/(?<=\p{L})(?:'|&#39;)(?=[\p{L}\d«])/gu, '’').replace(/<(\/?)h([2-4])/g, (_, f, n) => `<${f}h${+n + 1}`).replace(/<table>/g, '<div class="large"><table>').replace(/<\/table>/g, '</table></div>');
}

const choix = (nom: string, titre: string, sans: string, l: [string, string][]) => `<label>${titre}<select name="${nom}"><option value="">${sans}</option>${l.map(([v, x]) => `<option value="${v}">${t(x)}</option>`).join('')}</select></label>`;

/** Tout ce qui va dans le <main> et la barre de la page. */
export function ecrire(): Record<'silhouette' | 'nombre' | 'filtres' | 'sommaire' | 'tableau' | 'exercices' | 'precautions' | 'seances' | 'muscles' | 'relire' | 'niveaux' | 'echelle' | 'methode' | 'etat', string> {
  const F = fiches();
  const n = Object.keys(EXERCICES).length, faits = Object.keys(EXERCICES).filter((id) => F[id]).length;
  const relus = Object.values(F).filter((f) => f.relu?.length).length;
  return {
    silhouette: lire('./silhouette.svg'),
    nombre: String(n),
    filtres: [
      choix('muscle', 'Muscle', 'Tous', Object.entries(MUSCLE).map(([id, m]): [string, string] => [id, m.nom]).sort((a, b) => a[1].localeCompare(b[1], 'fr'))),
      choix('position', 'Position', 'Toutes', Object.entries(POSITION).map(([id, x]): [string, string] => [id, maj(x)])),
      choix('materiel', 'Accessoire', 'Tous', [['aucun', 'Sans accessoire'], ...MATERIEL.map((m): [string, string] => [m.id, m.nom])]),
      choix('niveau', 'Difficulté', 'Toutes', [1, 2, 3, 4, 5].map((x): [string, string] => [String(x), `${x} sur 5`])),
      choix('menager', 'Zone à ménager', 'Aucune', ZONES.map((z): [string, string] => [z.id, z.nom])),
      faits < n ? choix('doc', 'Documentation', 'Toutes', [['oui', 'Écrite'], ['non', 'À écrire']]) : '',
    ].join(''),
    sommaire: CATEGORIES.map((c) => `<li><a href="#theme-${c.id}"><i class="point" data-theme="${c.id}"></i>${t(c.nom)}</a><ul>${c.groupes.map((g) => `<li><a href="#groupe-${g.id}">${t(g.nom)}</a> <small>${g.ex.length}</small></li>`).join('')}</ul></li>`).join(''),
    tableau: tableau(),
    seances: seances(),
    exercices: CATEGORIES.map((c) => `<section class="theme" id="theme-${c.id}" data-theme="${c.id}"><h2><i class="point"></i>${t(c.nom)}</h2>
${c.groupes.map((g) => `<section class="groupe" id="groupe-${g.id}"><h3>${t(g.nom)}</h3>\n${parLignee(g.ex).map((e) => article(e, F)).join('\n')}</section>`).join('\n')}</section>`).join('\n'),
    precautions: precautions(),
    muscles: glossaire(),
    relire: relire(),
    niveaux: niveaux(),
    echelle: echelle(),
    methode: methode(),
    etat: `${faits === n ? 'Chaque exercice a son anatomie, ses précautions et ses sources.' : faits ? `Anatomie, précautions et sources sont écrites pour ${faits} exercice${faits > 1 ? 's' : ''} sur ${n} ; les autres montrent ce que l’app en sait.` : 'Anatomie, précautions et sources sont en cours d’écriture ; chaque exercice montre déjà tout ce que l’app en sait.'} ${relus ? `${relus} sur ${n} ont été relus par un professionnel.` : 'Rien n’a encore été relu par un professionnel de santé ou du sport.'}`,
  };
}
