// The words on screen while the session plays: the sentence being said, with or without the sound; in
// between, how the exercise is done. The words of the rhythm (« Montez ») come and go too fast to read.
import { computed, signal } from '@preact/signals';
import { exercices, texteDe } from '../modules';
import { deSeance, estAccessoire } from '../seance/evenements';
import { elan, evenementsActuels, frise, index, partie, reste, temps } from '../etat';

const tic = signal(0);
export const motActuel = computed<string | null>(() => {
  void tic.value;
  void reste.value; // once a second is enough
  const s = frise.value?.segments[index.value];
  if (!s) return null;
  if (partie.value === 'fin' && !frise.value!.seance.seule) return texteDe(deSeance('fin', frise.value!.seance)) ?? null;
  const t = temps();
  if (partie.value === 'prep' || elan.value) {
    // the equipment first, for the time to say it and to read it; then the position
    const outil = evenementsActuels().find((e) => e.t >= s.t0 && e.t < s.te && e.type === 'voix' && estAccessoire(e.cle) && t < e.t + e.s + 1.5);
    return (outil && !elan.value && texteDe(outil.cle)) || (exercices.EXERCICES[s.etape.ex]?.paroles.position ?? null);
  }
  let dit: string | null = null;
  for (const e of evenementsActuels()) {
    if (e.t > t + 0.1) break;
    if (e.type !== 'voix' || e.t < s.te - 0.5 || e.cle.includes('.phase.')) continue;
    dit = t < e.t + e.s + 2.5 ? (texteDe(e.cle) ?? null) : null;
  }
  return dit ?? exercices.EXERCICES[s.etape.ex]?.paroles.action ?? null;
});
