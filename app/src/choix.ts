// What the person has chosen, and the session of the day made from it. Each choice is kept once, as it
// was last said; everything else is computed from them. So nothing has to be brought up to date after a
// change, and the order in which things were said, taken back or loaded makes no difference.
import { computed, signal, untracked } from '@preact/signals';
import type { Demande, Seance, SeanceFaite } from './contrat';
import { gardeDuJour, type DuJour } from './donnees/duJour';
import { chargerHistorique, dejaFait, empreinteDe, faiteLe, fusionner, garderSeances, oublierSeance } from './donnees/historique';
import { jourDe } from './donnees/jour';
import { DEFAUTS, gardeReglages, type Reglages } from './donnees/reglages';
import { animes, dureeVoix, exercices } from './modules';
import { laisserParler } from './seance/evenements';

// ------------------------------------------------------------------ what is kept
/** Every day: who the person is, and how the app sounds. */
export const reglages = signal<Reglages>(gardeReglages.charger());
/** For the next session only; it goes before the profile. */
const demandee = signal<DuJour | null>(gardeDuJour.charger());
/** The sessions done. */
export const historique = signal<SeanceFaite[]>([]);
/** The device refuses to keep the last sessions: they are there for this visit only. */
export const nonGardees = signal(false);
export const jour = signal(jourDe(Date.now()));

/** What the device keeps, before anything is shown. */
export async function ouvrirChoix() {
  historique.value = (await chargerHistorique()) ?? [];
}
/** What another window, or another app of this device, may have changed meanwhile. */
export async function relireChoix() {
  if (gardeReglages.change()) reglages.value = gardeReglages.charger();
  if (gardeDuJour.change()) demandee.value = gardeDuJour.charger();
  const l = await chargerHistorique();
  if (l && empreinteDe(l) !== empreinteDe(historique.value)) historique.value = l;
}

// ------------------------------------------------------------------ what is computed from it
const VOULU = ['minutes', 'accent', 'materiel', 'tapis'] as const;
type Voulu = Pick<Reglages, (typeof VOULU)[number]>;
const faitesAujourdhui = () => historique.value.filter((s) => s.jour === jour.value).length;
export const faiteAujourdhui = computed(() => faiteLe(historique.value, jour.value));
/** What was asked for today; null once that session is done, or the day over. */
const duJour = computed(() => (demandee.value?.jour === jour.value && demandee.value.n === faitesAujourdhui() ? demandee.value : null));
/** What the next session is made for: the profile, unless something else was asked for today. */
export const voulu = computed<Voulu>(() => {
  const { minutes, accent, materiel, tapis } = { ...reglages.value, ...duJour.value };
  return { minutes, accent, materiel, tapis };
});

/** Not animated yet: not proposed. */
export const inconnus = Object.keys(exercices.EXERCICES).filter((id) => !animes.includes(id));
/** A list where only what is in it matters. */
const ensemble = (l: string[]) => [...new Set(l)].sort();
const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
export function demande(): Demande {
  const r = reglages.value;
  const { minutes, accent, materiel, tapis } = voulu.value;
  return {
    jour: jour.value,
    minutes,
    accent,
    routine: r.accent,
    materiel: ensemble(materiel),
    ...(tapis ? {} : { tapis }),
    exclus: ensemble([...r.exclus, ...inconnus]),
    favoris: ensemble(r.favoris),
    menager: ensemble(r.menager),
    niveau: r.niveau,
    historique: historique.value,
    graine: hash(`${jour.value}|${faitesAujourdhui()}`) % 1_000_000,
  };
}
/** The themes of the days to come, by day; today's is the one of the next session. */
export const programme = () => new Map(exercices.programme(demande(), 14).map((x) => [x.jour, x.theme]));

const connus = computed(() => dejaFait(historique.value));
export const pourLaVoix = { accessoires: exercices.accessoiresDe, duree: dureeVoix, dejaFait: (id: string) => connus.value.get(id) ?? 0 };

/** All that the next session is made from, in one word: another one, another session. */
const pour = computed(() => hash(JSON.stringify({ ...demande(), historique: empreinteDe(historique.value) })).toString(36));
const prevue = computed<Seance>(() => {
  void pour.value;
  return untracked(() => laisserParler(exercices.composer(demande()), pourLaVoix));
});
/** Made of the exercises as they are today: an update may have changed one, or taken it away. */
export const actuelle = (s: Seance) =>
  s.etapes.length > 0 &&
  s.etapes.every((e) => {
    const phases = exercices.EXERCICES[e?.ex]?.phases;
    return !!phases && phases.length === e.phases?.length && e.phases.every((p, i) => p?.id === phases[i].id);
  });
/** The one the person changed, for as long as what it was made from stays the same. */
const retouche = computed(() => {
  const r = duJour.value?.retouche;
  return r?.pour === pour.value && actuelle(r.seance) ? r.seance : null;
});
/** The next session. */
export const preparee = computed(() => retouche.value ?? prevue.value);
/** It is not the one planned: something was asked for today, or an exercise changed. */
export const retouchee = computed(() => !!retouche.value || VOULU.some((k) => duJour.value?.[k] !== undefined));

// ------------------------------------------------------------------ for today only
const norme = (v: unknown) => JSON.stringify(Array.isArray(v) ? ensemble(v) : v);
/** `p` joins what was already asked; what is the same as every day is no longer a request. */
function demander(p: Partial<DuJour>) {
  const { retouche, ...d } = { ...duJour.value, ...p };
  const differe = VOULU.filter((k) => d[k] !== undefined && norme(d[k]) !== norme(reglages.value[k]));
  const garde = { ...Object.fromEntries(differe.map((k) => [k, d[k]])), ...(retouche ? { retouche } : {}) };
  demandee.value = Object.keys(garde).length ? { ...garde, jour: jour.value, n: faitesAujourdhui() } : null;
  gardeDuJour.garder(demandee.value);
}
/** The profile stays as it is. */
export const pourAujourdhui = (p: Partial<Voulu>) => demander(p);
/** The next session as the person changed it. */
export const retoucher = (s: Seance) => demander({ retouche: { pour: pour.value, seance: s } });
/** Back to the session planned. */
export function annulerRetouches() {
  gardeDuJour.garder((demandee.value = null));
}

// ------------------------------------------------------------------ for every day
export function regler(p: Partial<Reglages>) {
  reglages.value = { ...reglages.value, ...p };
  gardeReglages.garder(reglages.value);
  // of two answers to the same question, the last one holds
  if (duJour.value) demander(Object.fromEntries(VOULU.filter((k) => k in p).map((k) => [k, undefined])));
}
/** The settings as they were the first day; the sessions done are kept. */
export function reinitialiser() {
  annulerRetouches();
  regler({ ...DEFAUTS, profil: true });
}
export type Gout = 'plus' | 'normal' | 'jamais';
export const goutDe = (ex: string): Gout => (reglages.value.exclus.includes(ex) ? 'jamais' : reglages.value.favoris.includes(ex) ? 'plus' : 'normal');
/** The same for several exercises; null when they differ. */
export const goutCommun = (l: string[]): Gout | null => (l.every((x) => goutDe(x) === goutDe(l[0])) ? goutDe(l[0]) : null);
/** How often these exercises are to come. */
export function gouter(ids: string[], g: Gout) {
  const sans = (l: string[]) => l.filter((x) => !ids.includes(x));
  const { exclus, favoris } = reglages.value;
  regler({ exclus: g === 'jamais' ? [...sans(exclus), ...ids] : sans(exclus), favoris: g === 'plus' ? [...sans(favoris), ...ids] : sans(favoris) });
}

// ------------------------------------------------------------------ the sessions done
/** In the history, here and on the device; a session filed again takes its own place. */
export async function garder(l: SeanceFaite[]): Promise<boolean> {
  historique.value = fusionner(l, historique.value);
  const ok = await garderSeances(l);
  nonGardees.value = !ok;
  return ok;
}
export function modifierSeance(id: string, p: Partial<SeanceFaite>) {
  const s = historique.value.find((x) => x.id === id);
  if (s) void garder([{ ...s, ...p }]);
}
/** The last session erased, for as long as the calendar stays open: one touch gives it back. */
export const effacee = signal<SeanceFaite | null>(null);
export function effacerSeance(id: string) {
  effacee.value = historique.value.find((s) => s.id === id) ?? null;
  historique.value = historique.value.filter((s) => s.id !== id);
  void oublierSeance(id);
}
export function rendreSeance() {
  if (effacee.value) void garder([effacee.value]);
  effacee.value = null;
}
/** A file of this app: its settings take the place of these, its sessions join them; false when the device refuses. */
export function importer(l: SeanceFaite[], r?: Reglages): Promise<boolean> {
  const connues = new Set(historique.value.map((s) => s.id));
  if (r) regler(r);
  return garder(l.filter((s) => !connues.has(s.id)));
}
