// Le programme d'une routine. Chaque séance reste complète ; un thème, différent chaque jour, y prend plus de place.
// Rien n'est stocké : le thème du jour se lit dans l'historique. Un jour manqué ne fait donc rien perdre,
// et une séance demandée pour une fois compte pour ce qu'elle a travaillé.
import { type Accent, accentDe, COEUR, empreinte, estCardio, hasard, jourNumero, LIGNEES, NIVEAU, PAR_ID, PAR_THEME, partDe, type Recette, REGLAGES, type Rythme, rythmeDe, themeDuGroupe } from './commun';
import type { Demande, Exercice, SeanceFaite } from './types';

/** Le thème des jours légers. */
const LEGER = 'mobilite';

/** Une séance passée, réduite à ce que le programme regarde. */
interface Passee { jour: number; theme: string | undefined; fort: boolean }

/** Le thème d'une séance passée : celui qu'on lui a donné ou, pour les plus anciennes, ce que ses exercices disent. */
export function themeDe(s: SeanceFaite): string | undefined {
  if (s.theme && PAR_THEME.has(s.theme)) return s.theme;
  const accent = accentDe(s.accent);
  let total = 0, intensite = 0, travail = 0;
  const zones: Record<string, number> = {};
  for (const x of s.etapes) {
    const e = PAR_ID.get(x.ex);
    const t = e ? x.duree * x.fait : 0;
    if (!e || !(t > 0)) continue;
    total += t;
    intensite += t * e.effort;
    const theme = themeDuGroupe(e.groupe);
    if (!PAR_THEME.get(theme)?.zone) continue;
    travail += t;
    zones[theme] = (zones[theme] ?? 0) + t;
  }
  if (!total) return undefined;
  // Une routine a ses jours légers ; une séance choisie pour une fois, jamais.
  if (accent.rythme && intensite / total < REGLAGES.progression.seanceForte) return LEGER;
  if (accent.theme) return accent.theme;
  const [zone, duree] = Object.entries(zones).sort((a, b) => b[1] - a[1])[0] ?? ['', 0];
  return duree > travail / 2 ? zone : 'force';
}

function passees(d: Demande): Passee[] {
  const jour = jourNumero(d.jour);
  const l: Passee[] = [];
  const ordre = [...d.historique].sort((a, b) => a.jour.localeCompare(b.jour) || a.debut - b.debut);
  for (const s of ordre) {
    const j = jourNumero(s.jour);
    // Horloge changée, donnée abîmée, ou séance que la personne n'a pas voulu compter.
    if (!Number.isFinite(j) || j > jour || s.compte === false || !s.etapes.some((x) => x.fait > 0)) continue;
    const theme = themeDe(s);
    l.push({ jour: j, theme, fort: theme !== LEGER });
  }
  return l;
}

/** Léger ou exigeant ? Quelques jours exigeants de suite appellent un jour léger ; un jour sans séance repose aussi.
 *  Dans une routine à plusieurs thèmes, la mobilité revient aussi après un tour complet, même pour qui vient de temps en temps. */
function estLeger(l: Passee[], jour: number, rythme: Rythme, niveau: number | undefined): boolean {
  const forts = new Set(l.filter((x) => x.fort).map((x) => x.jour));
  let suite = 0;
  while (forts.has(jour - 1 - suite)) suite++;
  if (forts.has(jour) || suite >= NIVEAU(niveau).joursForts + rythme.enPlus) return true;
  return !!rythme.tour && l.length - 1 - l.findLastIndex((x) => x.theme === LEGER) >= rythme.tour.length;
}

const routineDe = (d: Demande) => accentDe(d.routine ?? d.accent);
/** Un type de séance hors du programme de la routine : pour une fois. Deux types au même rythme suivent le même programme,
 *  passer de l'un à l'autre n'y change rien. */
export function pourUneFois(a: Accent, d: Demande): boolean {
  const routine = routineDe(d);
  return a !== routine && (!a.rythme || a.rythme !== routine.rythme);
}

/** Ce qui est prévu, sachant ce qui a été fait. À qui le tour ? Au thème travaillé il y a le plus longtemps ; au départ,
 *  à l'ordre de la liste. Une séance pour une fois est donnée pleinement, sans jour léger. */
function suivant(l: Passee[], jour: number, a: Accent, d: Demande): { recette: string; theme: string } {
  const rythme = rythmeDe(a);
  if (rythme && !pourUneFois(a, d) && estLeger(l, jour, rythme, d.niveau)) return { recette: rythme.doux, theme: LEGER };
  const dernier = (t: string) => l.findLastIndex((x) => x.theme === t);
  return { recette: a.recette, theme: a.theme ?? rythme!.tour!.reduce((x, y) => (dernier(y) < dernier(x) ? y : x)) };
}

export const prevu = (d: Demande) => suivant(passees(d), jourNumero(d.jour), accentDe(d.accent), d);

/** Les thèmes à venir, si la personne vient chaque jour : le type demandé aujourd'hui, puis la routine. Une prévision :
 *  elle suit ce qui est vraiment fait. Commence aujourd'hui ou, si la séance du jour est faite, demain. */
export function programme(d: Demande, jours: number): { jour: string; theme: string }[] {
  const l = passees(d);
  const debut = jourNumero(d.jour);
  const premier = debut + (l.some((x) => x.jour === debut) ? 1 : 0);
  return Array.from({ length: Math.max(0, jours) }, (_, i) => {
    const jour = premier + i;
    const { theme } = suivant(l, jour, jour === debut ? accentDe(d.accent) : routineDe(d), d);
    l.push({ jour, theme, fort: theme !== LEGER });
    return { jour: new Date(jour * 86_400_000).toISOString().slice(0, 10), theme };
  });
}

/** La recette de la routine, penchée vers le thème du jour. */
export function orienter(r: Recette, accent: Accent, theme: string | undefined): Recette {
  const t = PAR_THEME.get(theme ?? '');
  if (!t || theme === LEGER || accent.theme) return r;
  const parts = Object.fromEntries(Object.entries(r.parts).map(([p, x]) => [p, x * (t.parts?.[p] ?? t.autres ?? 1)]));
  return {
    ...r, parts,
    ...(t.places ? { places: t.places } : {}), ...(t.etire ? { etire: t.etire } : {}),
    styles: { ...r.styles, ...t.styles }, mouvements: { ...r.mouvements, ...t.mouvements },
  };
}

/** Les exercices repères du thème : gardés pendant un cycle d'environ quatre semaines, pour y progresser vraiment,
 *  puis renouvelés. Ceux où il reste à progresser passent d'abord. Le reste de la séance continue de varier. */
export function reperes(d: Demande, accent: Accent, theme: string | undefined, choix: (lignee: string) => { e: Exercice; acquis: boolean } | null): Set<string> {
  const t = PAR_THEME.get(theme ?? '');
  if (!t?.parts || accent.theme || theme === LEGER) return new Set();
  const { seances, nombre } = REGLAGES.progression.cycle;
  const cycle = Math.floor(passees(d).filter((x) => x.fort).length / seances);
  const { vise } = NIVEAU(d.niveau);
  const styles = Object.entries(t.styles ?? {}).filter(([, x]) => x > 0).map(([style]) => style);
  const vus = new Set<string>();
  return new Set([...LIGNEES.keys()]
    .flatMap((lignee) => {
      const { e, acquis } = choix(lignee) ?? {};
      // Un repère demande un effort à la mesure de la personne, et ne dépend pas d'un accessoire.
      if (!e || !COEUR.includes(e.famille) || estCardio(e) || e.materiel.length || e.lot > cycle + 1 || Math.abs(e.effort - vise) > 1.5) return [];
      const auTheme = (t.parts?.[partDe(e)] ?? 0) > 1 && (!styles.length || styles.includes(e.style));
      return auTheme ? [{ e, note: hasard(empreinte(`${lignee}|${theme}|${cycle}`))() + (acquis ? 0.6 : 0) }] : [];
    })
    .sort((a, b) => a.note - b.note)
    // Des gestes différents : pas deux squats ni deux pompes parmi les repères.
    .filter(({ e }) => !vus.has(e.mouvement) && vus.add(e.mouvement))
    .slice(0, nombre).map(({ e }) => e.lignee));
}
