// Every exercise, put away by kind then by group. The one that is touched is shown by the character,
// above the list, explained as in a session, with its variants; it can be played on its own. How often
// it comes is set for one of them, for a group, or for a whole kind.
import { effect, signal } from '@preact/signals';
import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { goutCommun, gouter, inconnus, type Gout } from '../choix';
import type { Categorie } from '../contrat';
import { choisi, choisir, lancerSeul, seul } from '../etat';
import { exercices } from '../modules';
import { bascule, Choix } from './Choix';
import { Icone } from './Icone';
import { commentFaire, dureeDe, insecable } from './textes';
import { Point } from './Theme';

const E = exercices.EXERCICES;
/** What the app can show; an exercise without its group is not lost. */
const CATEGORIES: Categorie[] = (() => {
  const la = new Set(Object.keys(E).filter((id) => !inconnus.includes(id)));
  const l = exercices.CATEGORIES.map((c) => ({ ...c, groupes: c.groupes.map((g) => ({ ...g, ex: g.ex.filter((id) => la.delete(id)) })).filter((g) => g.ex.length) })).filter((c) => c.groupes.length);
  return la.size ? [...l, { id: 'autres', nom: 'Autres', groupes: [{ id: 'autres', nom: 'Autres', ex: [...la] }] }] : l;
})();
/** The same movement, from the easiest to the hardest. */
const variantes = (ex: string) =>
  Object.values(E)
    .filter((e) => e.lignee === E[ex].lignee && !inconnus.includes(e.id))
    .sort((a, b) => a.rang - b.rang);

/** Unfolded: kinds and groups, as they were left. */
const ouverts = signal(new Set<string>());
const deplier = (...cles: string[]) => (ouverts.value = new Set([...ouverts.value, ...cles]));
// the exercise chosen is never folded away, wherever the choice was made
effect(() => {
  const ex = choisi.value?.ligne;
  if (ex) for (const c of CATEGORIES) for (const g of c.groupes) if (g.ex.includes(ex) && !(ouverts.peek().has(c.id) && ouverts.peek().has(g.id))) deplier(c.id, g.id);
});

const GOUTS: [Gout, string][] = [
  ['plus', 'Souvent'],
  ['normal', 'Normal'],
  ['jamais', 'Jamais'],
];
function Frequence({ nom, ids }: { nom: string; ids: string[] }) {
  const g = goutCommun(ids);
  return (
    <select class={g ?? 'divers'} aria-label={`${nom} : fréquence`} value={g ?? ''} onChange={(e) => gouter(ids, e.currentTarget.value as Gout)}>
      {!g && (
        <option value="" disabled>
          Variable
        </option>
      )}
      {GOUTS.map(([v, t]) => (
        <option key={v} value={v}>
          {t}
        </option>
      ))}
    </select>
  );
}
function Rang({ nom, ids, rang, theme, ouvert, toucher, children }: { nom: string; ids: string[]; rang: string; theme?: string; ouvert: boolean; toucher: () => void; children: () => ComponentChildren }) {
  return (
    <li class={rang}>
      <div class={`rang${goutCommun(ids) === 'jamais' ? ' passe' : ''}`}>
        <button aria-expanded={ouvert} onClick={toucher}>
          {rang !== 'exercice' && <Icone n="bas" />}
          <span>
            {rang === 'categorie' && <Point t={theme} />}
            {nom}
          </span>
        </button>
        <Frequence nom={nom} ids={ids} />
      </div>
      {ouvert && children()}
    </li>
  );
}
/** A kind or a group. */
function Pli({ id, nom, ids, rang, theme, children }: { id: string; nom: string; ids: string[]; rang: string; theme?: string; children: () => ComponentChildren }) {
  const ouvert = ouverts.value.has(id);
  const toucher = () => (ouvert ? (ouverts.value = new Set([...ouverts.value].filter((x) => x !== id))) : deplier(id));
  return (
    <Rang nom={nom} ids={ids} rang={rang} theme={theme} ouvert={ouvert} toucher={toucher}>
      {() => <ul>{children()}</ul>}
    </Rang>
  );
}

function Exercice({ id }: { id: string }) {
  const la = choisi.value?.ligne === id;
  return (
    <Rang nom={E[id].nom} ids={[id]} rang="exercice" ouvert={la} toucher={() => (la ? (choisi.value = null) : choisir(id))}>
      {() => <Fiche />}
    </Rang>
  );
}
/** The one shown, in one of its ways. What is touched comes first: the words under it can be shorter or
 *  longer without moving it. */
function Fiche() {
  const { ligne, ex: id } = choisi.value!;
  const e = E[id];
  const { avec = [], duree } = seul.value!.etapes[0];
  const memes = variantes(id);
  return (
    <div class="plus">
      {memes.length > 1 && (
        <>
          <p class="etiquette">Du plus facile au plus dur</p>
          <Choix nom="Du plus facile au plus dur" valeurs={memes.map((x) => [x.id, x.nom] as [string, string])} choisi={(x) => x === id} choisir={(ex) => (choisi.value = { ligne, ex, avec: [] })} />
        </>
      )}
      {e.option.length > 0 && (
        <>
          <p class="etiquette">Accessoires</p>
          <Choix
            nom="Accessoires"
            plusieurs
            valeurs={exercices.MATERIEL.filter((m) => e.option.includes(m.id)).map((m) => [m.id, m.court] as [string, string])}
            choisi={(m) => avec.includes(m)}
            choisir={(m) => (choisi.value = { ligne, ex: id, avec: bascule(avec, m) })}
          />
        </>
      )}
      <p>{insecable(commentFaire(e, avec))}</p>
      <ul class="notes">
        {(
          [
            ['But', e.detail.but],
            ['À éviter', e.detail.eviter],
            ['Plus facile', e.detail.plusFacile],
            ['Plus dur', e.detail.plusDur],
          ] as const
        ).map(([quoi, t]) => (
          <li key={quoi}>{insecable(`${quoi} : ${t}`)}</li>
        ))}
        {e.sansTapis && <li>Proposé dans les séances sans tapis.</li>}
      </ul>
      {navigator.onLine && (
        // coming back from there, the list opens on the same exercise
        <a class="texte" href={`./encyclopedie.html#${id}`} onClick={() => history.replaceState(history.state, '', `#exercice=${id}`)}>
          Voir dans l’encyclopédie
        </a>
      )}
      <div class="valider">
        <button onClick={lancerSeul}>
          <Icone n="lire" /> Lancer <small>{e.bilateral ? `2 × ${dureeDe(duree)}` : dureeDe(duree)}</small>
        </button>
      </div>
    </div>
  );
}

export function Exercices() {
  const ref = useRef<HTMLUListElement>(null);
  // chosen elsewhere (by a link, or before it was played): the list opens on its line, what it holds under it
  const neuve = useRef(true);
  useEffect(() => {
    ref.current?.querySelector('.exercice > .rang [aria-expanded=true]')?.scrollIntoView({ block: neuve.current ? 'start' : 'nearest' });
    neuve.current = false;
  }, [choisi.value?.ligne]);
  return (
    <ul class="rangement" ref={ref}>
      {CATEGORIES.map((c) => (
        <Pli key={c.id} id={c.id} nom={c.nom} ids={c.groupes.flatMap((g) => g.ex)} rang="categorie" theme={c.id}>
          {() =>
            c.groupes.map((g) => (
              <Pli key={g.id} id={g.id} nom={g.nom} ids={g.ex} rang="groupe">
                {() => g.ex.map((id) => <Exercice key={id} id={id} />)}
              </Pli>
            ))
          }
        </Pli>
      ))}
    </ul>
  );
}
