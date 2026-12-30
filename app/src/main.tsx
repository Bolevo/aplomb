import { computed, effect } from '@preact/signals';
import { render } from 'preact';
import { useEffect } from 'preact/hooks';
import '@fontsource-variable/gabarito';
import './themes.css';
import './styles.css';
import { basculer, enLecture, enSeance, estDuJour, fermer, finie, lancer, lien, ouvrir, panneau, partie, pause, precedent, pret, sonsDuJour, suivant, veiller } from './etat';
import { garderSons } from './son/horsLigne';
import { Accueil, Bande, Consigne, Pause, pleinEcran, Soleil } from './ui/Ecran';
import { allerVers, estFleche } from './ui/fleches';
import { Panneaux } from './ui/Panneaux';
import { validerProfil } from './ui/Profil';
import { Toile } from './ui/Toile';
import { suivreVersion } from './version';

/** At rest, with nothing open. */
const auRepos = computed(() => pret.value && !enSeance.value && !panneau.value && (!finie.value || finie.value.ressenti != null));

/** The back button goes one level up: it closes the panel, then the sheet of the exercise, which goes
 *  on with the session; from the session, it pauses. At rest it leaves the app. */
function suivreRetour() {
  // one entry of ours in the history: what « back » consumes. The browser keeps it when the page is loaded again
  const garde = () => !!history.state?.garde;
  let notre = false; // the next step back is ours
  addEventListener('popstate', () => {
    if (lien()) return; // a link followed, not a step back
    if (notre) notre = false;
    else if (panneau.value) fermer();
    else if (enLecture.value) pause();
    else if (enSeance.value) void lancer();
    regler();
  });
  const besoin = () => !!panneau.value || enSeance.value;
  const regler = () => {
    if (!pret.value) return; // what is open is not known yet
    if (besoin() && !garde()) history.pushState({ garde: true }, '');
    // given back on the next turn only: the state may change several times in this one
    setTimeout(() => {
      if (besoin() || !garde() || notre) return;
      notre = true;
      history.back();
    });
  };
  return effect(() => {
    void pret.value;
    void panneau.value;
    void enSeance.value;
    regler();
  });
}

function touches(e: KeyboardEvent) {
  const cible = e.target as HTMLElement;
  if (e.ctrlKey || e.altKey || e.metaKey) return;
  // a slider takes left and right for itself; a list opens with Enter and lets left/right move focus
  if (cible.closest('input, select')) {
    if (e.key === 'Enter' && cible instanceof HTMLSelectElement) {
      if (typeof cible.showPicker === 'function') {
        cible.showPicker();
        return e.preventDefault();
      }
      return;
    }
    if (cible.closest('input') && e.key !== 'Escape' && e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    if (cible.closest('select') && e.key !== 'Escape' && e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
  }
  const bouton = !!cible.closest('button, a, summary');
  const k = e.key;
  // while the session plays, left and right are the exercise before and the one after
  const passer = enLecture.value && !panneau.value && (k === 'ArrowLeft' || k === 'ArrowRight');
  if (estFleche(k) && !passer) {
    const zone = panneau.value ? '.tapis, .prepare .soleil' : 'body';
    if (!allerVers(k, zone, panneau.value ? null : document.querySelector('.soleil'))) return;
  } else if (k === 'Escape') {
    if (panneau.value) fermer();
    else if (enLecture.value) pause();
    else if (enSeance.value) void lancer();
  } else if (panneau.value === 'profil' && k === 'Enter' && !bouton) validerProfil();
  else if (panneau.value) return;
  else if (k === ' ' || k === 'k' || k === 'MediaPlayPause' || (k === 'Enter' && !bouton)) {
    if (k === ' ' && bouton && !cible.closest('.soleil')) return;
    basculer();
  } else if (k === 'ArrowRight' && passer) suivant();
  else if (k === 'ArrowLeft' && passer) precedent();
  else if (k === 'f') pleinEcran();
  else return;
  e.preventDefault();
}

function App() {
  useEffect(() => {
    void ouvrir();
    const offs = [suivreRetour(), veiller(), suivreVersion(auRepos)];
    addEventListener('keydown', touches);
    garderSons(estDuJour, sonsDuJour);
    return () => {
      offs.forEach((o) => o());
      removeEventListener('keydown', touches);
    };
  }, []);
  const etat = !pret.value ? 'attente' : enLecture.value ? `joue ${partie.value}` : enSeance.value ? 'arrete' : 'repos';
  return (
    <div class={`app ${etat}${panneau.value === 'exercices' ? ' montre' : panneau.value === 'seance' ? ' prepare' : ''}`}>
      <Toile />
      {pret.value && (
        <>
          <Pause />
          <Accueil />
          <Consigne />
          {enLecture.value && <Bande />}
          <Panneaux />
          <Soleil />
        </>
      )}
    </div>
  );
}

render(<App />, document.getElementById('app')!);
