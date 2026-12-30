// Ce que la page fait en plus d'être lue : chercher, filtrer, ouvrir le bon exercice, imprimer, montrer Nanou en mouvement.
// Sans ce script, tout le contenu est là et se déplie.
import type { Scene } from '../personnage/index';
import type { Exercice } from '../exercices/types';

const $ = <T extends Element>(s: string, de: ParentNode = document) => de.querySelector<T>(s)!;
const $$ = <T extends Element>(s: string, de: ParentNode = document) => [...de.querySelectorAll<T>(s)];
const racine = document.documentElement;
const formulaire = $<HTMLFormElement>('form');
const articles = $$<HTMLElement>('main article');
const lignes = $$<HTMLElement>('#tableau tbody tr');
const volet = (a: Element) => $<HTMLDetailsElement>(':scope > details', a);
const nom = (a: Element) => $('h4', a).textContent!;
const nu = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/[’']/g, ' ').toLowerCase().trim();
const mots = new Map(articles.map((a) => [a, nu(a.dataset.q!)]));

// ───────────── Chercher et filtrer

type Critere = (a: HTMLElement, v: string) => boolean;
const contient = (liste: string | undefined, v: string) => !!liste && liste.split(' ').includes(v);
const CRITERES: Record<string, Critere> = {
  q: (a, v) => nu(v).split(/\s+/).every((m) => mots.get(a)!.includes(m)),
  muscle: (a, v) => contient(a.dataset.muscles, v),
  position: (a, v) => a.dataset.position === v,
  materiel: (a, v) => contient(a.dataset.materiel, v) || contient(a.dataset.option, v),
  niveau: (a, v) => a.dataset.niveau === v,
  menager: (a, v) => !contient(a.dataset.zones, v),
  doc: (a, v) => a.dataset.doc === v,
};
/** Les champs de la page : « Documentation » n'y est que s'il en manque. */
const champs = Object.keys(CRITERES).map((k) => formulaire.elements.namedItem(k) as HTMLInputElement | HTMLSelectElement | null).filter((c) => !!c);
/** Les exercices que les filtres laissent passer. */
let passe = new Set(articles);

/** Applique ce que disent les champs, et le dit : le nombre, les filtres actifs, le sommaire. */
function trier() {
  const actifs = champs.filter((c) => c.value.trim());
  passe = new Set(articles.filter((a) => actifs.every((c) => CRITERES[c.name]!(a, c.value))));
  const n = passe.size;
  (formulaire.elements.namedItem('compte') as HTMLOutputElement).value = n === articles.length ? `${n} exercices` : n ? `${n} sur ${articles.length}` : 'Aucun exercice';
  $('[data-resultat]').textContent = n > 1 ? `Voir les ${n} exercices` : n ? 'Voir l’exercice' : 'Aucun exercice';
  formulaire.classList.toggle('filtre', actifs.length > 0);
  champs.forEach((c) => c.toggleAttribute('data-actif', actifs.includes(c)));
  // panneau fermé, chaque filtre se voit encore, et se retire d'un geste
  const choix = actifs.filter((c) => c instanceof HTMLSelectElement), l = $<HTMLElement>('.actifs');
  l.hidden = !choix.length;
  l.replaceChildren(...choix.map((c) => {
    const b = Object.assign(document.createElement('button'), { type: 'button', title: 'Retirer ce filtre', textContent: `${c.labels[0]!.firstChild!.textContent} : ${c.selectedOptions[0]!.text.toLowerCase()} ×` });
    b.addEventListener('click', () => { c.value = ''; filtrer(); });
    return b;
  }));
  for (const li of $$<HTMLElement>('#sommaire li')) {
    const la = document.getElementById($<HTMLAnchorElement>('a', li).hash.slice(1))!, m = $$<HTMLElement>('article', la).filter((a) => passe.has(a)).length;
    li.hidden = !m;
    const nombre = li.querySelector(':scope > small');
    if (nombre) nombre.textContent = String(m);
  }
}
/** La hauteur où la liste commence, sous la barre ; un demi-pixel plus haut, la barre se décolle. */
const debut = () => Math.ceil($('.page').getBoundingClientRect().top + scrollY) - haut();
/** Un champ vient de changer : la liste repart de son début, sous la barre, qui ne bouge pas. */
function filtrer() {
  const p = new URLSearchParams(champs.filter((c) => c.value.trim()).map((c) => [c.name, c.value.trim()]));
  if (vue === 'tout') p.set(TOUT, '1');
  aller(adresse(p), true, () => scrollY > debut() && scrollTo(0, debut()));
}
/** On demande à voir le résultat : depuis le haut de la page, il est encore plus bas que l'écran. */
const voirListe = () => scrollY < debut() && scrollTo(0, debut());
formulaire.addEventListener('input', filtrer);
formulaire.addEventListener('reset', () => setTimeout(filtrer));
formulaire.addEventListener('submit', (e) => { e.preventDefault(); (document.activeElement as HTMLElement).blur(); voirListe(); }); // le clavier se range
$('[data-resultat]').addEventListener('click', voirListe);

// ───────────── Où l'on est. Tout se lit dans l'adresse, et la page s'y conforme : les filtres et « tout déplié » avant
// le #, un exercice ou un endroit après. Un lien s'envoie donc tel quel, et le bouton Retour ramène où l'on était.

type Vue = 'liste' | 'tout' | 'un'; // les exercices repliés, dépliés l'un sous l'autre, ou un seul à l'écran
/** Gardé par le navigateur avec chaque étape : son rang, et celui de la dernière liste. */
interface Etape { n: number; liste?: number }
const TOUT = 'tout', TITRE = document.title;
const large = matchMedia('(min-width: 1000px)');
const cote = $<HTMLElement>('aside'), seul = $<HTMLElement>('.seul');
let vue: Vue = 'liste', etape: Etape = { n: -1 }, places: number[] = []; // la hauteur où l'on était, à chaque étape
let dernier: HTMLElement | undefined; // l'exercice ouvert, ou celui qu'on vient de quitter

const adresse = (p: URLSearchParams, ancre = '') => location.pathname + (p.size ? `?${p}` : '') + ancre;
/** `remplacer` : la même étape continue, Retour ne s'y arrêtera pas deux fois. */
function aller(url: string, remplacer = false, placer?: () => void) {
  if (remplacer) history.replaceState(etape, '', url);
  else history.pushState(null, '', url);
  afficher(true, placer);
}
/** Revenir à la liste d'où l'on est parti ; ou la montrer, si l'on est venu par un lien. */
function lister() {
  if (etape.liste !== undefined && etape.liste < etape.n) history.go(etape.liste - etape.n);
  else aller(adresse(new URLSearchParams(location.search)), true);
}

/** `neuf` : on arrive ici pour la première fois. Sinon, on y revient, à la même hauteur. */
function afficher(neuf: boolean, placer?: () => void) {
  if (history.state) etape = history.state;
  else {
    etape = { n: etape.n + 1, liste: etape.liste };
    places = places.slice(0, etape.n);
  }
  const p = new URLSearchParams(location.search), quitte = vue === 'un' ? dernier : undefined;
  const but = location.hash ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null;
  const a = but?.closest<HTMLElement>('main article') ?? undefined;
  vue = p.has(TOUT) ? 'tout' : a ? 'un' : 'liste';
  for (const c of champs) if (c.value.trim() !== (p.get(c.name) ?? '').trim()) c.value = p.get(c.name) ?? '';
  trier();
  // un lien vers ce que les filtres cachent : le lien gagne
  if (vue !== 'un' && (a ? !passe.has(a) : but?.matches('main .groupe, main .theme') && !$$<HTMLElement>('article', but).some((x) => passe.has(x)))) {
    champs.forEach((c) => (c.value = ''));
    history.replaceState(null, '', adresse(new URLSearchParams(vue === 'tout' ? { [TOUT]: '1' } : {}), location.hash));
    trier();
  }
  if (vue !== 'un') etape = { n: etape.n, liste: etape.n };
  history.replaceState(etape, '');

  racine.dataset.vue = vue;
  for (const x of articles) {
    x.hidden = vue === 'un' ? x !== a : !passe.has(x);
    const ouvert = vue === 'tout' || x === a;
    if (volet(x).open !== ouvert) volet(x).open = ouvert;
  }
  for (const s of $$<HTMLElement>('main .groupe, main .theme')) s.hidden = !s.querySelector('article:not([hidden])');
  for (const l of lignes) l.hidden = !passe.has(document.getElementById(l.dataset.de!)!);
  if (but?.id === 'tableau') volet(but).open = true;
  $('[data-ouvrir]').textContent = vue === 'tout' ? 'Tout replier' : 'Tout déplier';
  if (vue === 'un') situer(a!);
  seul.hidden = vue !== 'un';
  document.title = vue === 'un' ? `${nom(a!)}, encyclopédie d’Aplomb` : TITRE;
  articles.forEach((x) => x.toggleAttribute('data-dernier', vue === 'liste' && x === dernier));
  rangerNanou();
  mesurer();

  if (placer) placer();
  else if (!neuf) scrollTo(0, places[etape.n] ?? 0);
  else if (but && (but !== a || vue === 'tout')) but.scrollIntoView({ block: 'start' });
  else if (vue === 'un') scrollTo(0, 0);
  if (vue === 'un') return void (a !== quitte && $<HTMLElement>('p', seul).focus({ preventScroll: true }));
  // de retour dans la liste : la ligne de l'exercice quitté est à l'écran
  if (!quitte || quitte.hidden || but || placer) return;
  const r = quitte.getBoundingClientRect();
  if (r.top < barre() || r.bottom > innerHeight) quitte.scrollIntoView({ block: 'center' });
  $<HTMLElement>('summary', quitte).focus({ preventScroll: true });
}
/** La liste filtrée, ou toute la liste si l'exercice n'en est pas. */
const voisins = (a: HTMLElement) => (passe.has(a) ? articles.filter((x) => passe.has(x)) : articles);
const voisin = (a: HTMLElement, b: HTMLElement) => voisins(a)[voisins(a).indexOf(a) + Number(b.dataset.saut)];
function situer(a: HTMLElement) {
  dernier = a;
  $('b', seul).textContent = nom(a);
  $('small', seul).textContent = `${voisins(a).indexOf(a) + 1} sur ${voisins(a).length}`;
  $$<HTMLButtonElement>('[data-saut]', seul).forEach((b) => (b.disabled = !voisin(a, b)));
}
/** La bande de retour, quand elle reste (app installée) ; puis tout ce qui est collé en haut : le contenu s'arrête dessous. */
const haut = () => parseFloat(getComputedStyle(seul).top);
const barre = () => haut() + (vue === 'un' ? seul.offsetHeight : large.matches ? 0 : cote.offsetHeight);
const mesurer = () => racine.style.setProperty('--barre', `${barre()}px`);
for (const x of [cote, seul]) new ResizeObserver(mesurer).observe(x);

$('[data-retour]').addEventListener('click', lister);
$$<HTMLElement>('[data-saut]').forEach((b) => b.addEventListener('click', () => aller(`#${voisin(dernier!, b)!.id}`, true)));
// un exercice s'ouvre seul ; dépliés tous ensemble, chacun se replie sur place
$('main').addEventListener('click', (e) => {
  const s = (e.target as Element).closest('article > details > summary');
  if (!s || vue === 'tout') return;
  e.preventDefault();
  if (vue === 'un') lister();
  else aller(`#${s.closest('article')!.id}`);
});
$('[data-ouvrir]').addEventListener('click', () => {
  const p = new URLSearchParams(location.search);
  if (vue === 'tout') p.delete(TOUT);
  else p.set(TOUT, '1');
  // l'exercice qu'on avait sous les yeux y reste : le premier dont la moitié de la ligne dépasse de la barre
  const a = articles.find((x) => !x.hidden && x.getBoundingClientRect().bottom > barre() + 40), y = a?.getBoundingClientRect().top ?? 0;
  aller(adresse(p), vue !== 'un', () => a && scrollBy(0, a.getBoundingClientRect().top - Math.max(y, barre())));
});

// ───────────── Boutons

// sur un téléphone, les filtres et le sommaire sont des panneaux ; un navigateur ancien les montre dans la page
const fermerPanneaux = () => $$<HTMLElement>('[popover]').forEach((x) => x.hidePopover?.());
large.addEventListener('change', fermerPanneaux);
$('#sommaire').addEventListener('click', (e) => void ((e.target as Element).closest('a') && fermerPanneaux()));
/** Un bouton change de mot : ses voisins ne bougent pas. */
function dire(b: HTMLElement, texte: string) {
  b.style.minWidth ||= `${b.getBoundingClientRect().width}px`;
  b.textContent = texte;
}
/** Imprime ce qui est montré ; `choisi` : un exercice, ou le tableau, et rien d'autre. */
async function imprimer(choisi?: HTMLElement) {
  const l = choisi ? [choisi] : articles.filter((a) => !a.hidden);
  const avant = l.map((a) => volet(a).open);
  racine.toggleAttribute('data-seul', !!choisi);
  choisi?.toggleAttribute('data-choisi', true);
  l.forEach((a) => (volet(a).open = true));
  // les images attendent d'être vues : une page imprimée ne défile pas
  await Promise.all(l.flatMap((a) => $$<HTMLImageElement>('img', a)).map((i) => ((i.loading = 'eager'), i.complete ? null : i.decode().catch(() => null))));
  print();
  l.forEach((a, i) => (volet(a).open = avant[i]!));
  choisi?.removeAttribute('data-choisi');
  racine.removeAttribute('data-seul');
}
$('[data-tout-imprimer]').addEventListener('click', () => void imprimer());
$('[data-imprimer-tableau]').addEventListener('click', () => void imprimer($('#tableau')));
// un titre de colonne trie, puis dans l'autre sens
$$<HTMLElement>('#tableau thead th').forEach((th, i, tous) => {
  const trierColonne = (e: Event) => {
    e.preventDefault();
    const sens = th.ariaSort === 'ascending' ? -1 : 1;
    tous.forEach((x) => x.removeAttribute('aria-sort'));
    th.ariaSort = sens > 0 ? 'ascending' : 'descending';
    const mot = (l: HTMLElement) => l.children[i]!.textContent!;
    $('#tableau tbody').append(...[...lignes].sort((a, b) => Number(!mot(a)) - Number(!mot(b)) || sens * mot(a).localeCompare(mot(b), 'fr', { numeric: true })));
  };
  th.addEventListener('click', trierColonne);
  th.addEventListener('keydown', (e) => { if (e.key === ' ') trierColonne(e); });
});
document.addEventListener('click', (e) => {
  const b = (e.target as Element).closest<HTMLElement>('[data-copier],[data-imprimer],[data-voir]');
  if (!b) return;
  const a = b.closest<HTMLElement>('article')!;
  if ('voir' in b.dataset) return void montrer(a);
  e.preventDefault();
  if ('imprimer' in b.dataset) return void imprimer(a);
  navigator.clipboard?.writeText(`${location.origin}${location.pathname}#${a.id}`).then(() => {
    dire(b, 'Lien copié');
    setTimeout(() => dire(b, 'Copier le lien'), 1600);
  }, () => {});
});
// une image pas encore prise : son texte suffit
document.addEventListener('error', (e) => e.target instanceof HTMLImageElement && e.target.classList.add('absente'), true);

// ───────────── Nanou en mouvement : une seule scène, posée dans l'exercice qu'on regarde

interface Theatre { boite: HTMLElement; toile: HTMLCanvasElement; scene: Scene; exercices: Record<string, Exercice>; materiel: Record<string, string>; ex: string; t: number; joue: boolean; avec: string[]; dernier: number; raf: number }
let theatre: Promise<Theatre> | undefined;

function animerTheatre(x: Theatre) {
  if (x.raf) return;
  x.dernier = performance.now();
  const image = (ms: number) => {
    if (!x.boite.isConnected) { x.raf = 0; return; }
    x.raf = requestAnimationFrame(image);
    const dt = Math.min(0.1, (ms - x.dernier) / 1000);
    x.dernier = ms;
    if (!x.boite.offsetParent || document.hidden) return;
    if (x.joue) x.t += dt;
    dessiner(x, ms / 1000);
  };
  x.raf = requestAnimationFrame(image);
}

async function ouvrirTheatre(): Promise<Theatre> {
  const boite = Object.assign(document.createElement('div'), { className: 'theatre' });
  boite.innerHTML = '<canvas role="img" aria-label="Animation 3D de Nanou"></canvas><p><button type="button" class="pause">Pause</button><span class="phase" aria-live="off"></span></p><p><span class="avec"></span><small>Glissez sur l’image pour tourner autour.</small></p>';
  const toile = $<HTMLCanvasElement>('canvas', boite);
  const [{ creerScene }, { PAR_ID, REGLAGES }] = await Promise.all([import('../personnage/index'), import('../exercices/commun')]);
  const materiel = Object.fromEntries(REGLAGES.materiel.map((m) => [m.id, m.court.toLowerCase()]));
  const x: Theatre = { boite, toile, scene: await creerScene(toile, true), exercices: Object.fromEntries(PAR_ID), materiel, ex: '', t: 0, joue: true, avec: [], dernier: 0, raf: 0 };
  let de: { x: number; y: number } | null = null;
  toile.addEventListener('pointerdown', (e) => { de = { x: e.clientX, y: e.clientY }; toile.setPointerCapture(e.pointerId); });
  toile.addEventListener('pointermove', (e) => { if (!de) return; x.scene.tourner(e.clientX - de.x, e.clientY - de.y); de = { x: e.clientX, y: e.clientY }; });
  toile.addEventListener('pointerup', () => (de = null));
  toile.addEventListener('pointercancel', () => (de = null));
  const pause = $<HTMLButtonElement>('.pause', boite);
  pause.addEventListener('click', () => { x.joue = !x.joue; pause.textContent = x.joue ? 'Pause' : 'Reprendre'; });
  $('.avec', boite).addEventListener('change', (e) => { const c = e.target as HTMLInputElement; x.avec = c.checked ? [...x.avec, c.value] : x.avec.filter((m) => m !== c.value); });
  return x;
}
/** Où en est le mouvement à l'instant `t` : les phases de la fiche, l'une après l'autre, à leur vraie durée. */
function dessiner(x: Theatre, vie: number) {
  const e = x.exercices[x.ex]!, [i, s] = e.phases[0]!.respiration ?? [3, 4];
  const total = e.phases.reduce((n, p) => n + p.s, 0);
  let phase = 0, avance = 1, reste = x.t % total;
  if (e.mode === 'cycles') {
    while (phase < e.phases.length - 1 && reste >= e.phases[phase]!.s) reste -= e.phases[phase++]!.s;
    avance = reste / e.phases[phase]!.s;
  }
  const u = x.t % (i + s), souffle = 0.5 - 0.5 * Math.cos(Math.PI * (u < i ? u / i : 1 + (u - i) / s));
  const p = e.phases[phase]!;
  x.scene.cadrer(x.toile.clientWidth, x.toile.clientHeight, { haut: 14, droite: 14, bas: 14, gauche: 14 });
  x.scene.montrer({ ex: x.ex, cote: 'D', phase, avance, souffle, t: vie, avec: x.avec });
  x.scene.rendre();
  const mot = e.mode === 'tenue' ? 'Tenue' : `${phase + 1} sur ${e.phases.length} : ${p.dire ?? p.id.replace(/-[dg]$/, (c) => (c === '-d' ? ', droite' : ', gauche'))}`;
  const ou = $('.phase', x.boite);
  if (ou.textContent !== mot) ou.textContent = mot;
}
/** La scène quitte l'exercice `de`, ou celui qui n'est plus à l'écran. */
function rangerNanou(de?: Element): boolean {
  const boite = document.querySelector('.theatre'), a = boite?.closest<HTMLElement>('article');
  if (!boite || !a || (de ? a !== de : !a.hidden && volet(a).open)) return false;
  boite.remove();
  void theatre?.then((x) => { if (x.raf) { cancelAnimationFrame(x.raf); x.raf = 0; } });
  dire($('[data-voir]', a), 'Voir Nanou bouger');
  return true;
}
/** Sous les boutons, qui restent en place. Un second toucher la range. */
async function montrer(a: HTMLElement) {
  if (rangerNanou(a)) return;
  const b = $<HTMLButtonElement>('[data-voir]', a);
  b.disabled = true;
  try {
    const x = await (theatre ??= ouvrirTheatre());
    const e = x.exercices[a.id]!, ailleurs = x.boite.closest('article');
    if (ailleurs) rangerNanou(ailleurs);
    Object.assign(x, { ex: a.id, t: 0, joue: true, avec: [...e.materiel] });
    $('.pause', x.boite).textContent = 'Pause';
    $('.avec', x.boite).innerHTML = e.option.map((m) => `<label><input type="checkbox" value="${m}"> ${x.materiel[m] ?? m}</label>`).join('');
    $('.outils', a).after(x.boite);
    animerTheatre(x);
    x.boite.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    dire(b, 'Fermer');
  } catch {
    theatre = undefined;
    b.textContent = 'Cet appareil ne peut pas afficher Nanou en 3D';
    return;
  }
  b.disabled = false;
}

// ───────────── À l'ouverture. Revenir de l'app, ou recharger, ramène aussi à la même hauteur.

history.scrollRestoration = 'manual';
addEventListener('scroll', () => (places[etape.n] = scrollY), { passive: true });
addEventListener('popstate', (e) => afficher(!e.state));
// un navigateur réglé pour ne rien garder refuse : on repart alors du haut
const garder = (faire: () => void) => { try { faire(); } catch { /* voir ci-dessus */ } };
addEventListener('pagehide', () => garder(() => sessionStorage.setItem('places', JSON.stringify(places))));
if (history.state) garder(() => (places = JSON.parse(sessionStorage.getItem('places') ?? '[]')));
afficher(!history.state);
