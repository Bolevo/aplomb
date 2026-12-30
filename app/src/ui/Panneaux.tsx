// The panels: a mat unrolled over the picture. One at a time; the picture, the back button or
// Escape closes it.
import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { annulerRetouches, demande, effacee, effacerSeance, historique, importer, jour, modifierSeance, nonGardees, pourAujourdhui, programme, regler, reglages, reinitialiser, rendreSeance, retouchee, voulu } from '../choix';
import type { SeanceFaite } from '../contrat';
import { fusionner, lireHistorique } from '../donnees/historique';
import { moisDe } from '../donnees/jour';
import { lireReglages, MINUTES } from '../donnees/reglages';
import { AMBIANCES, arreter, fermer, gouterSon, lancer, panneau, passe, remplacer, retirer, seance, toutEffacer } from '../etat';
import { exercices, souffle } from '../modules';
import { lignesDe } from '../seance/frise';
import { Accessoires, bascule, Cartes, Choix } from './Choix';
import { Degres } from './Ecran';
import { Exercices } from './Exercices';
import { fluidite } from './finesse';
import { Icone } from './Icone';
import { Profil, resumeProfil } from './Profil';
import { Accent, enUnMot, Point, themeDe, themeDeExercice } from './Theme';
import { tirerVersLeBas } from './glisser';
import { tenir } from './tenir';
import { commentFaire, dateDe, dureeDe, heuresDe, INITIALES, insecable, minutesDe, nomDuMois, nomDuType, nomsCourts, versionDe } from './textes';

export function Panneaux() {
  const p = panneau.value;
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!p) return;
    const avant = document.activeElement as HTMLElement | null;
    ref.current?.focus({ preventScroll: true });
    // back to what opened it; when a touch in the panel has started something, to the sun
    return () => (avant?.isConnected ? avant : document.querySelector<HTMLElement>('.soleil'))?.focus({ preventScroll: true });
  }, [p]);
  const contenu = useRef<HTMLDivElement>(null);
  useEffect(() => (contenu.current ? tenir(contenu.current) : undefined), [p]);
  if (!p) return null;
  return (
    <>
      {/* above the exercises, the character shows the one chosen, and can be turned round */}
      {p !== 'exercices' && <div class={`voile${p === 'son' ? ' clair' : ''}`} onClick={p === 'profil' ? undefined : fermer} />}
      {/* the session: the sun, beside the panel, is its button too */}
      <div key={p} class={`tapis p-${p}`} data-feuille role="dialog" aria-modal={p !== 'seance'} aria-label={NOMS[p]} tabIndex={-1} ref={ref}>
        <div class="contenu" ref={contenu}>{p === 'seance' ? <LaSeance /> : p === 'exercices' ? <Exercices /> : p === 'parcours' ? <Parcours /> : p === 'reglages' ? <LesReglages /> : p === 'son' ? <LeSon /> : p === 'profil' ? <Profil premier /> : <Arret />}</div>
        {p !== 'profil' && <div class="poignee" {...tirerVersLeBas(fermer)} />}
        {/* a cross would seem to give up what has just been changed there: that has its own button, as during a pause */}
        {p === 'seance' ? (
          <>
            <button class="contour annuler" disabled={!retouchee.value} onClick={annulerRetouches}>
              <Icone n="annuler" /> Annuler les changements
            </button>
            <button class="icone fermer" onClick={fermer}>
              <b>OK</b>
            </button>
          </>
        ) : (
          p !== 'profil' && (
            <button class="icone fermer" onClick={fermer} aria-label="Fermer">
              <Icone n="fermer" />
            </button>
          )
        )}
      </div>
    </>
  );
}
const NOMS = { seance: 'La séance', exercices: 'Les exercices', parcours: 'Le calendrier', reglages: 'Réglages', son: 'Le son', arret: 'Quitter la séance', profil: 'Votre profil' };

// ------------------------------------------------------------------ the session
function LaSeance() {
  const v = voulu.value;
  const s = seance.value;
  const [ouvert, setOuvert] = useState<number | null>(null);
  if (!s) return null;
  const lignes = lignesDe(s);
  return (
    <>
      <p class="etiquette">Minutes</p>
      <Choix nom="Minutes" large valeurs={MINUTES.map((m) => [m, String(m)] as [number, string])} choisi={(m) => m === v.minutes} choisir={(minutes) => pourAujourdhui({ minutes })} />
      <p class="etiquette">Type de séance</p>
      <Choix nom="Type de séance" valeurs={exercices.ACCENTS.map((a) => [a.id, a.nom, a.theme] as [string, string, string?])} choisi={(a) => a === v.accent} choisir={(accent) => pourAujourdhui({ accent })} />
      <p class="etiquette">Accessoires sous la main</p>
      <Accessoires nom="Accessoires sous la main" a={v} choisir={pourAujourdhui} />
      <p class="etiquette intitule">
        Exercices <Accent s={s} />
      </p>
      <ul class="liste">
        {lignes.map((l) => {
          const e = exercices.EXERCICES[l.ex];
          return (
            <li key={`${l.debut}-${l.ex}`} class={s.etapes[l.debut].bloc}>
              <button class="ligne" aria-expanded={ouvert === l.debut} onClick={() => setOuvert(ouvert === l.debut ? null : l.debut)}>
                <span>
                  <Point t={themeDeExercice(l.ex)} />
                  {e?.nom ?? l.ex}
                </span>
                <small>
                  {[...nomsCourts(s.etapes[l.debut].avec), l.n > 1 ? `${l.n} × ${dureeDe(l.duree / l.n)}` : dureeDe(l.duree)].join(', ')}
                </small>
              </button>
              {ouvert === l.debut && e && (
                <div class="plus">
                  <p>
                    {insecable(commentFaire(e, s.etapes[l.debut].avec))}
                  </p>
                  <Degres i={l.debut} />
                  <div class="choix">
                    <button onClick={() => remplacer(l.debut)}>Remplacer</button>
                    <button
                      disabled={lignes.length < 2}
                      onClick={() => {
                        retirer(l.debut);
                        setOuvert(null);
                      }}
                    >
                      Retirer
                    </button>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}

// ------------------------------------------------------------------ the days gone by
/** The button that appears under the finger, or the remote, that has just made another one go. */
const viser = (b: HTMLElement | null) => b?.focus({ preventScroll: true });
/** A month as on any calendar: its days done filled in, what they leaned to and what the next ones
 *  will, and its sessions below. */
function Parcours() {
  const h = historique.value;
  const j = jour.value;
  const [n, setN] = useState(0); // months from this one
  const [ouverte, setOuverte] = useState<string | null>(null);
  const { premier, jours, vide } = moisDe(j, n);
  const mois = premier.slice(0, 7);
  const parJour = new Map<string, SeanceFaite>();
  for (const s of h) if (s.compte || !parJour.get(s.jour)?.compte) parJour.set(s.jour, s);
  const prevu = useMemo(programme, [h, j, seance.value]);
  // from the month of the first session to the last one there is something in; this one always among them
  const connus = [...h.map((s) => s.jour), j, ...prevu.keys()].map((d) => d.slice(0, 7)).sort();
  // the one just erased keeps its line, where it can be taken back
  const perdue = effacee.value;
  useEffect(() => () => void (effacee.value = null), []);
  const duMois = h.filter((s) => s.jour.startsWith(mois)).reverse();
  const lignes = perdue?.jour.startsWith(mois) ? [...duMois, perdue].sort((a, b) => b.debut - a.debut) : duMois;
  // the movements that have come the furthest
  const gestes = h.length ? exercices.parcours(demande()).sort((a, b) => b.avancee - a.avancee).slice(0, 6) : [];
  const total = (l: SeanceFaite[]) => `${l.length} séance${l.length > 1 ? 's' : ''}, ${heuresDe(l.reduce((a, s) => a + s.duree, 0))}`;
  return (
    <>
      <div class="mois">
        <button class="rond" onClick={() => setN(n - 1)} disabled={mois <= connus[0]} aria-label="Mois précédent">
          <Icone n="avant" />
        </button>
        <h2>{nomDuMois(premier)}</h2>
        <button class="rond" onClick={() => setN(n + 1)} disabled={mois >= connus.at(-1)!} aria-label="Mois suivant">
          <Icone n="apres" />
        </button>
      </div>
      <div class="calendrier">
        {INITIALES.map((l, k) => (
          <small key={k}>{l}</small>
        ))}
        {jours.map((d, k) => {
          const f = parJour.get(d);
          const s = f ?? (d === j ? seance.value : null);
          const t = s ? themeDe(s) : prevu.get(d);
          return (
            <span key={d} data-theme={t} class={d > j ? 'futur' : ''} style={k ? undefined : { gridColumnStart: vide + 1 }}>
              <i class={`${f ? (f.compte ? 'fait' : 'partiel') : ''}${d === j ? ' auj' : ''}`}>{k + 1}</i>
              <small>{enUnMot(t, s?.accent)}</small>
            </span>
          );
        })}
      </div>
      {duMois.length > 0 && <p class="total">{total(duMois)}</p>}
      {nonGardees.value && (
        <p class="total" role="status">
          Cet appareil refuse de garder les dernières séances : exportez-les depuis les réglages.
        </p>
      )}
      {lignes.length > 0 && (
        <ul class="liste">
          {lignes.map((s) =>
            s === perdue ? (
              <li key={s.id}>
                <div class="ligne">
                  <span role="status">Effacée : {dateDe(s.jour)}</span>
                  <button class="texte" ref={viser} onClick={rendreSeance}>
                    Annuler
                  </button>
                </div>
              </li>
            ) : (
              <li key={s.id} class={s.compte ? '' : 'passe'}>
                <button class="ligne" aria-expanded={ouverte === s.id} onClick={() => setOuverte(ouverte === s.id ? null : s.id)}>
                  <span>
                    <Point t={themeDe(s)} />
                    {dateDe(s.jour)}
                  </span>
                  <small>
                    {nomDuType(s.accent)} {Math.max(1, Math.round(s.duree / 60))} min
                  </small>
                </button>
                {ouverte === s.id && (
                  <div class="plus">
                    <p>{[...new Set(s.etapes.map((e) => exercices.EXERCICES[e.ex]?.nom ?? e.ex))].join(', ')}</p>
                    <div class="choix">
                      <button aria-pressed={s.compte} onClick={() => modifierSeance(s.id, { compte: !s.compte })}>
                        Séance du jour
                      </button>
                      <button onClick={() => effacerSeance(s.id)}>Effacer</button>
                    </div>
                  </div>
                )}
              </li>
            ),
          )}
        </ul>
      )}
      {gestes.length > 0 && (
        <>
          <p class="etiquette">Ce qui progresse</p>
          <ul class="gestes">
            {gestes.map((g) => (
              <li key={g.lignee} data-theme={themeDeExercice(g.ex)}>
                <span>
                  <Point t={themeDeExercice(g.ex)} />
                  {exercices.EXERCICES[g.ex]?.nom ?? g.ex}
                </span>
                <meter value={g.avancee} aria-label="Avancée" style={{ '--v': g.avancee }} />
              </li>
            ))}
          </ul>
          {h.length > duMois.length && <p class="total">Depuis le début : {total(h)}</p>}
        </>
      )}
    </>
  );
}

// ------------------------------------------------------------------ settings
function Volume({ nom, cle }: { nom: string; cle: 'voix' | 'sons' | 'musique' }) {
  const v = reglages.value[cle];
  return (
    <label class="volume">
      <span>{nom}</span>
      <input type="range" min="0" max="1" step="0.05" value={v} style={{ '--v': v }} onInput={(e) => regler({ [cle]: Number(e.currentTarget.value) })} onChange={() => gouterSon(cle)} />
    </label>
  );
}
const FONDS: [string, string][] = [
  ...(souffle('inspire', 4, 0) ? [['respiration', 'Respiration'] as [string, string]] : []),
  ['brun', 'Souffle grave'],
  ['battements', 'Battements'],
];
/** How it sounds: in the settings, and by itself during a session, where it is heard at once. */
function LeSon() {
  const r = reglages.value;
  return (
    <>
      <div class="volumes">
        <Volume nom="Voix" cle="voix" />
        <Volume nom="Tempo" cle="sons" />
        <Volume nom="Musique" cle="musique" />
      </div>
      {AMBIANCES.length > 1 && (
        <Choix
          nom="Musique"
          large
          valeurs={[['', 'Variée'] as [string, string], ...AMBIANCES]}
          choisi={(a) => a === r.ambiance}
          choisir={(ambiance) => {
            regler({ ambiance });
            gouterSon('musique');
          }}
        />
      )}
      <Choix
        nom="Avec la musique"
        plusieurs
        valeurs={FONDS}
        choisi={(f) => !r.coupes.includes(f)}
        choisir={(f) => {
          regler({ coupes: bascule(r.coupes, f) });
          gouterSon(f === 'respiration' ? 'souffle' : 'musique');
        }}
      />
    </>
  );
}
/** One button, then the question it raises: which of the two, in plain words, and a last touch. */
function Reinitialiser() {
  const [quoi, setQuoi] = useState<'reglages' | 'tout' | null>(null);
  const [fait, setFait] = useState(false);
  const n = historique.value.length;
  const seances = n > 1 ? `vos ${n} séances` : n ? 'votre séance' : 'l’historique';
  return (
    <details class="tous reinitialiser" onToggle={() => (setQuoi(null), setFait(false))}>
      <summary>
        Réinitialiser <Icone n="bas" />
      </summary>
      <Cartes
        nom="Que voulez-vous réinitialiser ?"
        valeurs={[
          { id: 'reglages', nom: 'Les réglages', detail: `Profil, son et choix d’exercices reviennent à ceux du départ. L’app garde ${seances}.` },
          { id: 'tout', nom: 'Tout', detail: `Les réglages et ${seances} sont effacés, comme à la première visite.` },
        ]}
        choisi={(q) => q === quoi}
        choisir={(q) => (setQuoi(q === quoi ? null : q), setFait(false))}
      />
      {/* one place for the last touch, then for its answer */}
      <div class="confirmation">
        <button
          class={`confirmer${quoi === 'tout' ? ' grave' : ''}`}
          disabled={!quoi}
          onClick={() => {
            if (quoi === 'tout') return void toutEffacer();
            reinitialiser();
            setQuoi(null);
            setFait(true);
          }}
        >
          {quoi === 'tout' ? 'Tout effacer' : 'Réinitialiser les réglages'}
        </button>
        {fait && <p role="status">Les réglages du départ sont revenus.</p>}
      </div>
    </details>
  );
}
function LesReglages() {
  const r = reglages.value;
  const [message, setMessage] = useState('');
  const version = [versionDe(document.querySelector('meta[name="version"]')?.getAttribute('content') ?? ''), fluidite()].filter(Boolean).join(', ');
  const exporter = () => {
    const f = new File([JSON.stringify({ app: 'aplomb', version: 1, reglages: r, historique: historique.value })], `aplomb-${jour.value}.json`, { type: 'application/json' });
    // an app installed on an iPhone does not download: the file goes through its share sheet
    if ('standalone' in navigator && navigator.canShare?.({ files: [f] })) return void navigator.share({ files: [f] }).catch(() => {});
    const a = document.createElement('a');
    a.href = URL.createObjectURL(f);
    a.download = f.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
  };
  const lire = async (f: File | undefined) => {
    if (!f) return;
    try {
      const d = JSON.parse(await f.text()) as { app?: string; reglages?: unknown; historique?: unknown };
      if (d.app !== 'aplomb') throw new Error();
      const l: SeanceFaite[] = lireHistorique(d.historique);
      const avant = historique.value.length;
      const plus = fusionner(historique.value, l).length - avant;
      const gardees = await importer(l, d.reglages ? lireReglages(d.reglages) : undefined);
      setMessage(!gardees ? 'Cet appareil refuse de garder les séances.' : plus ? `${plus} séance${plus > 1 ? 's' : ''} ajoutée${plus > 1 ? 's' : ''}.` : 'Tout y était déjà.');
    } catch {
      setMessage('Ce fichier ne vient pas d’Aplomb.');
    }
  };
  return (
    <>
      <LeSon />
      <details class="tous">
        <summary>
          <span>
            Mon profil <small>{resumeProfil()}</small>
          </span>
          <Icone n="bas" />
        </summary>
        <Profil />
      </details>
      <Reinitialiser />
      <div class="pied">
        <button class="texte" onClick={exporter}>
          Exporter
        </button>
        <label class="texte">
          Importer
          <input
            type="file"
            accept="application/json,.json"
            onChange={(e) => {
              void lire(e.currentTarget.files?.[0]);
              e.currentTarget.value = '';
            }}
          />
        </label>
        <a class="texte" href="./aide.html">
          Aide
        </a>
        <small>{message || version}</small>
      </div>
    </>
  );
}

// ------------------------------------------------------------------ stopping before the end
function Arret(): ComponentChildren {
  return (
    <div class="arret">
      <h2>Quitter la séance</h2>
      <p>Vous avez fait {minutesDe(passe())}.</p>
      <button class="plein" onClick={() => arreter('compter')}>
        Compter comme séance du jour
      </button>
      <button onClick={() => arreter('garder')}>Garder sans la compter</button>
      <button onClick={() => arreter('effacer')}>Ne rien garder</button>
      <button class="texte" onClick={() => void lancer()}>
        Continuer la séance
      </button>
    </div>
  );
}
