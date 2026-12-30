/** The local day of a moment, YYYY-MM-DD. Before 4 in the morning, still the day before: a session
 *  begun at 23:50 or done at 1 a.m. belongs to the evening it ends. */
export function jourDe(ms: number): string {
  const d = new Date(ms - 4 * 3600_000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
/** Of the calendar, written this way: a 99th of December is not one. */
export const estUnJour = (j: unknown): j is string => typeof j === 'string' && /^\d{4}-\d\d-\d\d$/.test(j) && !Number.isNaN(Date.parse(`${j}T12:00:00Z`)) && jourPlus(j, 0) === j;
/** Days from a to b (b - a). */
export function ecartJours(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86_400_000);
}
export function jourPlus(j: string, n: number): string {
  return new Date(Date.parse(`${j}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
}
/** Monday to Sunday, the week of that day. */
export function semaineDe(j: string): string[] {
  const lundi = jourPlus(j, -((new Date(`${j}T12:00:00Z`).getUTCDay() + 6) % 7));
  return [0, 1, 2, 3, 4, 5, 6].map((n) => jourPlus(lundi, n));
}
/** The days of the month of that day, moved by n months; `vide`: how many come before in its first week. */
export function moisDe(j: string, n = 0): { premier: string; jours: string[]; vide: number } {
  const [a, m] = j.split('-').map(Number);
  const d = new Date(Date.UTC(a, m - 1 + n, 1, 12));
  const premier = d.toISOString().slice(0, 10);
  const long = new Date(Date.UTC(a, m + n, 0, 12)).getUTCDate();
  return { premier, jours: Array.from({ length: long }, (_, k) => jourPlus(premier, k)), vide: (d.getUTCDay() + 6) % 7 };
}
