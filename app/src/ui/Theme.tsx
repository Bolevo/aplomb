// The themes as they are read and seen: the same names and the same colours (themes.css) everywhere.
import type { Seance, SeanceFaite } from '../contrat';
import { exercices } from '../modules';
import { nomDuType } from './textes';

const theme = (id?: string) => exercices.THEMES.find((t) => t.id === id);
export const themeDeExercice = (ex: string) => exercices.themeDeExercice(ex);
export const themeDe = (s: Seance | SeanceFaite) => s.theme ?? ('jour' in s ? exercices.themeDe(s) : undefined);
export const nomDuTheme = (id?: string) => theme(id)?.nom;
/** In a square of the calendar: the theme in a word, or else the kind of session. */
export const enUnMot = (id?: string, accent = '') => theme(id)?.court ?? nomDuType(accent).split(' ')[0];

export const Point = ({ t }: { t?: string }) => (theme(t) ? <i class="point" data-theme={t} /> : null);

/** « accent jambes », for the kinds of session that lean to another theme each day: what the session is
 *  comes first, this only adds to it. */
export function Accent({ s }: { s: Seance | SeanceFaite }) {
  const t = theme(themeDe(s));
  if (!t || exercices.accentDe(s.accent).theme) return null;
  return (
    <small class="accent">
      <Point t={t.id} />
      accent {t.nom.split(' et ')[0].toLowerCase()}
    </small>
  );
}
