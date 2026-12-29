// The one screen: the sun (start, countdown, resume), the exercise, the strip of the session.
import { computed } from '@preact/signals';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { faiteAujourdhui, historique, jour, retouchee } from '../choix';
import type { Ressenti } from '../contrat';
import { semaineDe } from '../donnees/jour';
import { allonger, apercu, basculer, cote, demanderArret, direRessenti, elan, enLecture, enSeance, essai, finie, frise, index, lancer, ouvrirExercices, panneau, partie, pause, precedent, remplacer, reste, retablir, seance, seule, suivant, varier } from '../etat';
import { exercices } from '../modules';
import { lignesDe } from '../seance/frise';
import { Icone } from './Icone';
import { motActuel } from './mots';
import { tirerVersLeBas, tirerVersLeHaut } from './glisser';
import { commentFaire, dureeDe, INITIALES, insecable, majuscule, minutesDe, nomDuType, secondes } from './textes';
import { nomDuTheme, Point, themeDe, themeDeExercice } from './Theme';
import { suivreSouffle } from './Toile';

const segment = computed(() => frise.value?.segments[index.value] ?? null);
const ex = computed(() => (segment.value ? exercices.EXERCICES[segment.value.etape.ex] : undefined));

const DOUBLE_MS = 400;
/** With a sheet open on the session, paused or not begun yet, it spreads into the button that goes on
 *  with what the sheet shows, and says so. */
export function Soleil() {
  const joue = enLecture.value;
  const prepare = panneau.value === 'seance';
  const compte = joue && partie.value !== 'fin';
  const s = elan.value || reste.value;
  // it comes where the plate that opens the panel was: the second of two quick touches is not for it
  const venu = useRef(0);
  useLayoutEffect(() => void (venu.current = performance.now()), [prepare]);
  const toucher = () => (prepare && performance.now() - venu.current < DOUBLE_MS ? undefined : basculer());
  const creux = joue ? partie.value !== 'effort' || elan.value > 0 : !enSeance.value && !prepare && faiteAujourdhui.value;
  return (
    <button class={`soleil${creux ? ' creux' : ''}`} onClick={toucher} aria-label={joue ? 'Pause' : enSeance.value || prepare ? undefined : 'Lancer la séance'}>
      <span class="halo" ref={suivreSouffle} />
      <span class="disque">
        {compte ? <b class={s >= 60 ? 'long' : ''}>{secondes(s)}</b> : <Icone n={joue ? 'fait' : 'lire'} />}
        {!joue && enSeance.value && <span>Reprendre</span>}
        {prepare && (
          <span>
            Lancer <small>{seance.value!.minutes} min</small>
          </span>
        )}
      </span>
      {compte && <span class="barres" />}
    </button>
  );
}

/** While the session plays: the exercise, the words of the moment, and the sound. */
export function Consigne() {
  if (!enLecture.value || !segment.value) return null;
  const c = segment.value.etape.cote;
  const suite = frise.value!.segments[index.value + 1]?.etape;
  const bientot = !elan.value && partie.value === 'effort' && reste.value <= 7 && suite && suite.ex !== segment.value.etape.ex ? exercices.EXERCICES[suite.ex]?.nom : null;
  const mot = bientot ? null : motActuel.value;
  return (
    <>
      <div class="consigne">
        <div class="titre">
          <h1>{partie.value === 'fin' ? '' : ex.value?.nom}</h1>
          {c && partie.value !== 'fin' && <p>{cote(c)}</p>}
        </div>
        {/* one plate, that opens on the exercise in detail; its edge is where touching it stops */}
        <button class="mot" {...tirerVersLeHaut(pause)} aria-label="Pause et détail de l’exercice">
          <Icone n="haut" />
          <span class={bientot ? 'suite' : ''} key={bientot ?? mot ?? ''}>
            {bientot ? `puis ${bientot}` : insecable(mot ?? '')}
          </span>
        </button>
      </div>
      <button class="icone coin" onClick={() => (panneau.value = 'son')} aria-label="Son">
        <Icone n="son" />
      </button>
    </>
  );
}

/** How far the session has come: one piece per exercise, as wide as it is long, filled as it is done.
 *  Not shown before it begins, when it would only be a riddle. */
export function Bande() {
  const f = frise.value;
  if (!f) return null;
  const lignes = lignesDe(f.seance);
  const pieces = lignes.map((l) => {
    const a = f.segments[l.debut];
    const b = f.segments[l.debut + l.n - 1];
    const etat = b.i < index.value || a.i > index.value ? '' : ' ici';
    const faite = b.i < index.value;
    return (
      <i key={l.debut} data-theme={themeDeExercice(l.ex)} class={`${faite ? 'faite' : ''}${etat}`} style={{ flexGrow: b.t1 - a.t0 }}>
        {etat && <Avance a={a.t0} b={b.t1} />}
      </i>
    );
  });
  return <div class="bande">{pieces}</div>;
}
function Avance({ a, b }: { a: number; b: number }) {
  const s = segment.value!;
  const t = partie.value === 'effort' ? s.t1 - reste.value : partie.value === 'prep' ? s.te - reste.value : s.t1;
  return <em style={{ transform: `scaleX(${Math.max(0, Math.min(1, (t - a) / (b - a)))})` }} />;
}

const VOIX: [Ressenti, string][] = [
  [-1, 'Trop facile'],
  [0, 'Juste'],
  [1, 'Trop dur'],
];
/** At rest: the week, the day's session. */
export function Accueil() {
  if (enSeance.value || !seance.value) return null;
  const f = finie.value;
  const s = seance.value;
  return (
    <>
      <header class="haut">
        <Semaine />
        <span class="pousse" />
        {peutPlein() && (
          <button class="icone plein-ecran" onClick={pleinEcran} aria-label="Plein écran">
            <Icone n="plein" />
          </button>
        )}
        <button class="icone" onClick={ouvrirExercices} aria-label="Les exercices">
          <Icone n="livre" />
        </button>
        <button class="icone" onClick={() => (panneau.value = 'reglages')} aria-label="Réglages">
          <Icone n="reglages" />
        </button>
      </header>
      {f && f.ressenti == null ? (
        <div class="ressenti" role="group" aria-label="Comment était la séance ?">
          {VOIX.map(([v, nom]) => (
            <button key={v} onClick={() => direRessenti(v)}>
              {nom}
            </button>
          ))}
        </div>
      ) : (
        <button class="dujour" {...tirerVersLeHaut(() => (panneau.value = 'seance'))}>
          <span>
            <b>{s.minutes} min</b> <span>{nomDuType(s.accent)}</span>
          </span>
          <small>{retouchee.value ? 'Séance personnalisée' : 'Personnaliser'}</small>
          <Icone n="haut" />
        </button>
      )}
    </>
  );
}
/** This week, as on a calendar. */
function Semaine() {
  const j = jour.value;
  const faits = new Map(historique.value.filter((s) => s.compte).map((s) => [s.jour, s]));
  const jours = semaineDe(j);
  const n = jours.filter((d) => faits.has(d)).length;
  return (
    <button class="semaine" onClick={() => (panneau.value = 'parcours')} aria-label={`${n} jour${n > 1 ? 's' : ''} cette semaine. Voir le calendrier`}>
      {jours.map((d, k) => (
        <i key={d} data-theme={faits.has(d) ? themeDe(faits.get(d)!) : undefined} class={`${faits.has(d) ? 'fait' : ''}${d === j ? ' auj' : ''}`}>
          {INITIALES[k]}
        </i>
      ))}
    </button>
  );
}

/** The same movement, one step easier or harder: what it will be, and how to do it when it is only
 *  the dose that changes. */
export function Degres({ i }: { i: number }) {
  const e = exercices.EXERCICES[seance.value!.etapes[i].ex];
  return (
    <div class="degres">
      {([-1, 1] as const).map((sens) => {
        const nom = sens < 0 ? 'Plus facile' : 'Plus dur';
        const vers = apercu(i, sens);
        const conseil = sens < 0 ? e.detail.plusFacile : e.detail.plusDur;
        return (
          <button key={sens} disabled={!vers} onClick={() => varier(i, sens)}>
            <b>{nom}</b>
            <small>{vers?.nom ?? majuscule([vers?.dose, conseil].filter(Boolean).join(', '))}</small>
          </button>
        );
      })}
    </div>
  );
}
/** Paused: how to do the exercise, and what can be changed in the session. What the sheet shows is what
 *  goes on, whichever way it is closed (the sun, pulled down, the back button); the changes are
 *  cancelled by their own button. */
export function Pause() {
  if (!enSeance.value || enLecture.value || !segment.value || !ex.value) return null;
  const e = ex.value;
  const f = frise.value!;
  const { etape } = segment.value;
  return (
    <div class="pause" data-feuille>
      <button class="poignee" tabIndex={-1} onClick={() => void lancer()} {...tirerVersLeBas(() => void lancer())} aria-label="Fermer la fiche" />
      <div class="feuille">
        <div class="fiche" tabIndex={0}>
          <h1>{e.nom}</h1>
          <p class="cote">
            {[etape.cote && cote(etape.cote), dureeDe(etape.duree)].filter(Boolean).join(', ')}
            {nomDuTheme(themeDeExercice(e.id)) && (
              <small>
                <Point t={themeDeExercice(e.id)} />
                {nomDuTheme(themeDeExercice(e.id))}
              </small>
            )}
          </p>
          <p>
            {insecable(commentFaire(e, etape.avec))}
          </p>
          <ul>
            <li>{insecable(`But : ${e.detail.but}`)}</li>
            <li>{insecable(`À éviter : ${e.detail.eviter}`)}</li>
          </ul>
        </div>
        <Degres i={index.value} />
        {!seule.value && <div class="passer">
          <button class="rond" onClick={precedent} aria-label="Exercice précédent">
            <Icone n="precedent" />
          </button>
          <button onClick={() => remplacer(index.value)}>Autre exercice</button>
          <button onClick={suivant} disabled={index.value === f.segments.length - 1}>
            Passer <Icone n="suivant" />
          </button>
        </div>}
      </div>
      <div class="actions">
        {!seule.value && <div class="duree">
          <button class="rond" onClick={() => allonger(-5)} aria-label="Cinq minutes de moins">
            <Icone n="moins" />
          </button>
          <span>Encore {minutesDe(f.total - segment.value.t0)}</span>
          <button class="rond" onClick={() => allonger(5)} aria-label="Cinq minutes de plus">
            <Icone n="plus" />
          </button>
        </div>}
        <div class="sorties">
          {/* its place is kept when there is nothing to cancel: the other one does not move */}
          <button class="contour" disabled={!essai.value} onClick={retablir}>
            <Icone n="annuler" /> Annuler les changements
          </button>
          <button class="contour" onClick={demanderArret}>{seule.value ? 'Quitter l’exercice' : 'Quitter la séance'}</button>
        </div>
      </div>
      <Bande />
    </div>
  );
}

const installee = () => matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || (navigator as { standalone?: boolean }).standalone === true;
const peutPlein = () => document.fullscreenEnabled && !installee();
export function pleinEcran() {
  if (document.fullscreenElement) void document.exitFullscreen();
  else void document.documentElement.requestFullscreen().catch(() => {});
}
