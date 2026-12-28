// The layer « Battements »: two held notes almost alike, one for each ear. Made here rather than read
// from a file: looped, a held note fades and jumps each time two players take over from each other, a
// few thousandths of a second apart.
import type { Notes } from '../contrat';

/** the lower octave of each note, beside the note */
const OCTAVE = 0.25;
/** from one pair of notes to the next (s) */
const GLISSEMENT = 8;

/** Goes to v in s seconds, from where it is. */
export function vers(p: AudioParam, v: number, s: number, now: number) {
  const ici = p.value;
  p.cancelScheduledValues(now);
  p.setValueAtTime(ici, now);
  p.linearRampToValueAtTime(v, now + s);
}

export class Battements {
  private sons: { note: OscillatorNode; octave: OscillatorNode }[] = [];
  private gain: GainNode | null = null;
  private id = '';

  constructor(
    private ctx: AudioContext,
    private out: AudioNode,
  ) {}

  /** These notes from now on, or none; `fondu`: seconds to come in, or to go. */
  tic(n: Notes | null, fondu: number) {
    if ((n?.id ?? '') === this.id) return;
    this.id = n?.id ?? '';
    const { ctx } = this;
    const now = ctx.currentTime;
    if (!n) {
      const { gain, sons } = this;
      if (gain) vers(gain.gain, 0, fondu, now);
      for (const x of sons.flatMap((s) => [s.note, s.octave])) x.stop(now + fondu + 0.05);
      if (sons.length) sons[0].note.onended = () => gain?.disconnect();
      this.gain = null;
      this.sons = [];
      return;
    }
    const la = !!this.gain;
    if (!this.gain) {
      this.gain = ctx.createGain();
      this.gain.gain.value = 0;
      this.gain.connect(this.out);
      const oreilles = ctx.createChannelMerger(2);
      oreilles.connect(this.gain);
      this.sons = n.notes.map((f, i) => {
        const faire = (hz: number, g: number) => {
          const o = ctx.createOscillator();
          o.frequency.value = hz;
          const v = ctx.createGain();
          v.gain.value = g;
          o.connect(v).connect(oreilles, 0, i);
          o.start();
          return o;
        };
        return { note: faire(f, 1), octave: faire(f / 2, OCTAVE) };
      });
    }
    n.notes.forEach((f, i) => {
      if (!la) return;
      vers(this.sons[i].note.frequency, f, GLISSEMENT, now);
      vers(this.sons[i].octave.frequency, f / 2, GLISSEMENT, now);
    });
    vers(this.gain.gain, 10 ** (n.gain / 20), la ? GLISSEMENT : fondu, now);
  }
}
