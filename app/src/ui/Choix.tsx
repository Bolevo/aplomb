import { Point } from './Theme';

/** The list with x in, or out if it was in. */
export const bascule = (l: string[], x: string) => (l.includes(x) ? l.filter((y) => y !== x) : [...l, x]);

/** A few words to choose from, some with the colour of their theme: one of them, or several. */
export function Choix<T extends string | number>({ nom, valeurs, choisi, choisir, large, plusieurs }: { nom: string; valeurs: [T, string, theme?: string][]; choisi: (v: T) => boolean; choisir: (v: T) => void; large?: boolean; plusieurs?: boolean }) {
  return (
    <div class={`choix${large ? ' large' : ''}${plusieurs ? ' plusieurs' : ''}`} role="group" aria-label={nom}>
      {valeurs.map(([v, texte, theme]) => (
        <button key={v} aria-pressed={choisi(v)} onClick={() => choisir(v)}>
          <Point t={theme} />
          {texte}
        </button>
      ))}
    </div>
  );
}

/** The same with a line of explanation under each: for a choice made once. */
export function Cartes<T extends string | number>({ nom, valeurs, choisi, choisir }: { nom: string; valeurs: { id: T; nom: string; detail?: string }[]; choisi: (v: T) => boolean; choisir: (v: T) => void }) {
  return (
    <div class="cartes" role="group" aria-label={nom}>
      {valeurs.map((v) => (
        <button key={v.id} aria-pressed={choisi(v.id)} onClick={() => choisir(v.id)}>
          <b>{v.nom}</b>
          {v.detail && <small>{v.detail}</small>}
        </button>
      ))}
    </div>
  );
}
