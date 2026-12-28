// Numbers, dates and names as they are read.
import type { Exercice } from '../contrat';
import { exercices } from '../modules';

/** 42, 1:05 */
export const secondes = (s: number) => (s < 60 ? String(Math.max(0, s)) : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`);
/** « 45 s », « 1 min », « 1 min 05 » */
export function dureeDe(s: number): string {
  s = Math.round(s);
  if (s < 60) return `${s} s`;
  const r = s % 60;
  return `${Math.floor(s / 60)} min${r ? ` ${String(r).padStart(2, '0')}` : ''}`;
}
/** « 9 min » (rounded up: the time to plan for) */
export const minutesDe = (s: number) => `${Math.max(1, Math.ceil(s / 60 - 0.2))} min`;
/** « 9 h 20 », « 45 min » */
export function heuresDe(s: number): string {
  const m = Math.max(1, Math.round(s / 60));
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${String(m % 60).padStart(2, '0')}` : ''}`;
}
const jourLong = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
export const dateDe = (jour: string) => jourLong.format(new Date(`${jour}T12:00:00Z`));
export const majuscule = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** Monday first. */
export const INITIALES = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const moisLong = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
/** « Décembre 2026 » */
export const nomDuMois = (jour: string) => majuscule(moisLong.format(new Date(`${jour}T12:00:00Z`)));
/** The kind of session, as it was chosen. */
export const nomDuType = (accent: string) => (accent ? exercices.accentDe(accent).nom : '');
/** How an exercise is done, with the equipment it takes this time. */
export const commentFaire = ({ paroles, accessoires }: Exercice, avec: string[] = []) => [...avec.map((a) => accessoires?.[a]), paroles.position, paroles.action].filter(Boolean).join(' ');
export const nomsCourts = (avec: string[] = []) => avec.flatMap((a) => exercices.MATERIEL.find((m) => m.id === a)?.court ?? []);
/** As a book prints it: no line begins with a punctuation mark, and apostrophes are curved. */
export const insecable = (s: string) => s.replace(/'/g, '’').replace(/ ([:;?!»])/g, '\u00a0$1').replace(/« /g, '«\u00a0');
const instant = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
/** « a1b2c3d, 28 déc. 2026, 04:12 », in the time of the device, from the page's own <meta>. */
export function versionDe(meta: string): string {
  const [commit, date] = meta.split(' ');
  const d = new Date(date ?? '');
  return Number.isNaN(d.getTime()) ? commit : `${commit}, ${instant.format(d)}`;
}
