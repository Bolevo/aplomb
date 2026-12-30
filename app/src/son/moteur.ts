// What is heard, and the clock of the session: the audio clock (AudioContext.currentTime), which goes
// on in time when the phone is locked in a pocket. Voice and tempo sounds are scheduled ahead on it;
// the music is streamed (musique.ts).
import { estDecompte, type Evenement } from '../seance/evenements';
import { Musique, type MusiqueVoulue } from './musique';

// Sounds are handed to the audio clock ahead of time: a busy page can skip a few timer ticks without
// losing one. A hidden page gets its timers late: further ahead (and see battement()).
const AVANCE = 1;
const AVANCE_CACHEE = 3;
const TIC_MS = 60;
const BATTEMENT_S = 0.25;
/** headroom at a start, so that the first sound is not cut */
const MARGE = 0.12;
const REPOS_MS = 30_000;
/** a clock that has not moved for that long while it should play has stopped for good (an iPhone app
 *  brought back from the background can end up so, WebKit bug 291892) */
const FIGE_MS = 3000;
/** Recordings leave headroom: a phone on the floor, two metres away, needs it back. Measured with the
 *  default volumes: the voice around -16 LUFS, the music 10 LU under it, alone, and 14 under a sentence. */
const FORCE = { voix: 1.35, sons: 1.6, musique: 2.6 };
/** less than that left of a sentence cut by a pause: not worth hearing */
const RESTE_MIN = 1.2;
/** the recordings kept decoded, around the position (s) */
const GARDE_AVANT = 100;
const GARDE_APRES = 20;

export interface Volumes {
  voix: number;
  sons: number;
  musique: number;
}

export interface Lecture {
  evenements: Evenement[];
  total: number;
  /** address of a recording; undefined: silent */
  adresse(e: Evenement): string | undefined;
  /** what is heard during a run-up of that many seconds before t */
  elan(t: number, secondes: number): Evenement[];
  /** the music wanted at a time of the session */
  musique(t: number): MusiqueVoulue | null;
}

export class Moteur {
  readonly ctx: AudioContext;
  private bus: Record<keyof Volumes, GainNode>;
  private duck: GainNode;
  private place: GainNode;
  private porte: GainNode | null = null; // the voice's, one per stretch of playback: closed at a pause or a jump
  private actifs = new Set<{ src: AudioBufferSourceNode; quand: number }>();
  private musique: Musique;
  private tampons = new Map<string, AudioBuffer | Promise<AudioBuffer | null> | null>();
  private lecture: Lecture | null = null;
  private aVenir: Evenement[] = []; // of the stretch being played
  private suivant = 0;
  private ancre: { ctx: number; t: number } | null = null;
  private arret = 0;
  private elanVoulu = 0;
  private timer = 0;
  private battre: AudioBufferSourceNode | null = null;
  private silence: AudioBuffer;
  private dort = true; // suspended by us, not by the system
  private reposTimer = 0;
  private essai: AudioBufferSourceNode | null = null;
  private essaiMusique = 0;
  private vivant = { ctx: 0, a: 0 };
  private revenu = () => {
    if (this.ancre) this.tic();
  };
  /** The audio does not run any more: another engine is needed. */
  fige = false;
  /** the end of the session has been reached */
  onFin?: () => void;
  /** the system took the sound (a call, another app): stopped where it was */
  onInterruption?: () => void;

  constructor() {
    // iPhone: plays like a music app, heard with the silent switch on
    try {
      const s = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
      if (s) s.type = 'playback';
    } catch {
      /* not supported */
    }
    this.ctx = new AudioContext({ latencyHint: 'playback' });
    void this.ctx.suspend().catch(() => {});
    const { ctx } = this;
    const comp = ctx.createDynamicsCompressor();
    // only a safeguard against clipping: it does not touch what is below, but for the 1.8 dB browsers add
    // to everything to make up for the threshold (the levels above are measured with them)
    comp.threshold.value = -4;
    comp.knee.value = 3;
    comp.ratio.value = 20;
    comp.attack.value = 0.002;
    comp.release.value = 0.2;
    comp.connect(ctx.destination);
    const gain = (to: AudioNode) => {
      const g = ctx.createGain();
      g.connect(to);
      return g;
    };
    this.bus = { voix: gain(comp), sons: gain(comp), musique: gain(comp) };
    this.duck = gain(this.bus.musique);
    this.place = gain(this.duck);
    this.musique = new Musique(ctx, this.place);
    this.silence = ctx.createBuffer(1, 1, ctx.sampleRate);
    ctx.addEventListener('statechange', () => {
      if (ctx.state === 'running') this.dort = false;
      else if (!this.dort && this.ancre) {
        this.pause();
        this.onInterruption?.();
      }
    });
    document.addEventListener('visibilitychange', this.revenu);
  }

  /** Volumes as set by the person, 0..1 (heard as their square). */
  volumes(v: Volumes) {
    for (const k of ['voix', 'sons', 'musique'] as const) this.bus[k].gain.setTargetAtTime(v[k] * v[k] * FORCE[k], this.ctx.currentTime, 0.05);
    this.musique.muette = v.musique <= 0.01;
  }

  /** Wakes the audio. Called inside the person's gesture, before anything asynchronous. */
  reveiller() {
    clearTimeout(this.reposTimer);
    this.musique.amorcer();
    return this.ctx.resume().catch(() => {});
  }

  get enLecture() {
    return !!this.ancre;
  }

  /** Session time heard right now (s). */
  position(): number {
    const a = this.ancre;
    if (!a) return this.arret;
    return Math.max(a.t, a.t + (this.ctx.currentTime - this.retard() - a.ctx));
  }

  /** Seconds of run-up left before the session goes on. */
  elan(): number {
    const a = this.ancre;
    return a ? Math.max(0, Math.min(this.elanVoulu, a.ctx - this.ctx.currentTime + this.retard())) : 0;
  }
  /** What the loudspeakers are late by (Bluetooth: up to a third of a second). */
  private retard() {
    return Math.min(0.6, (this.ctx.outputLatency || 0) + (this.ctx.baseLatency || 0));
  }

  /** Gets the recordings of the stretch that begins at t ready to play (`max` ms at most). */
  async preparer(l: Lecture, t: number, elan = 0, max = 2500): Promise<void> {
    const urls = this.autour(l, t, 0, 25);
    for (const e of elan ? l.elan(t, elan) : []) urls.add(l.adresse(e) ?? '');
    urls.delete('');
    await Promise.race([Promise.all([...urls].map((u) => this.charger(u))), new Promise((r) => setTimeout(r, max))]);
  }

  /** Plays from t; `elan` seconds of run-up first, during which the session stays at t. */
  lire(l: Lecture, t: number, elan = 0) {
    this.couper();
    clearTimeout(this.reposTimer);
    this.lecture = l;
    this.derniereGarde = -99;
    const { ctx } = this;
    this.vivant = { ctx: ctx.currentTime, a: performance.now() };
    const c0 = ctx.currentTime + MARGE;
    this.ancre = { ctx: c0 + elan, t };
    this.elanVoulu = elan;
    clearInterval(this.essaiMusique);
    this.essai?.stop();
    this.essai = null;
    this.porte = ctx.createGain();
    this.porte.connect(this.bus.voix);
    // what is over at t is not heard again; a sentence cut by the pause goes on where it was
    this.aVenir = l.evenements.filter((e) => (e.type === 'voix' && !elan ? e.t + e.s - Math.min(e.s, RESTE_MIN) : e.t + 0.03) > t);
    if (elan) this.aVenir.unshift(...l.elan(t, elan));
    this.suivant = 0;
    this.musique.lire(l.musique(t), t - elan + (ctx.currentTime - c0));
    this.tic();
    this.timer = window.setInterval(() => this.tic(), TIC_MS);
    this.battement();
  }

  /** A changed session (longer, an exercise replaced) while playing: goes on without a break. */
  changer(l: Lecture) {
    if (!this.ancre) {
      this.lecture = l;
      return;
    }
    this.lire(l, this.position());
  }

  pause() {
    if (!this.ancre) return;
    this.arret = this.position();
    this.couper();
    this.musique.pause();
    this.reposer();
  }
  /** Paused for a while: the audio is put to sleep, and the battery spared. */
  private reposer() {
    clearTimeout(this.reposTimer);
    this.reposTimer = window.setTimeout(() => {
      if (this.ancre || this.ctx.state !== 'running') return;
      this.dort = true;
      void this.ctx.suspend().catch(() => {});
    }, REPOS_MS);
  }

  /** One sound, to judge a volume by. */
  essayer(bus: 'voix' | 'sons', url: string | undefined) {
    if (this.ancre || !url) return;
    void this.reveiller();
    this.reposer();
    void this.charger(url).then((b) => {
      if (!b || this.ancre) return;
      this.essai?.stop();
      const src = (this.essai = this.ctx.createBufferSource());
      src.buffer = b;
      src.connect(this.bus[bus]);
      src.onended = () => src.disconnect();
      src.start();
    });
  }
  /** A few seconds of music. */
  essayerMusique(v: MusiqueVoulue) {
    if (this.ancre) return;
    void this.reveiller();
    this.reposer();
    clearInterval(this.essaiMusique);
    const c0 = this.ctx.currentTime;
    const t = () => this.ctx.currentTime - c0;
    this.musique.essayer(v, t());
    this.essaiMusique = window.setInterval(() => {
      if (!this.ancre && t() < 10) return this.musique.tic(v, t());
      clearInterval(this.essaiMusique);
      if (!this.ancre) this.musique.pause(2);
    }, TIC_MS);
  }

  /** Another session: its music begins at its beginning. */
  rembobiner() {
    this.musique.rembobiner();
  }

  /** Paused: where the next start will be. */
  placer(t: number) {
    this.arret = t;
  }

  liberer() {
    this.pause();
    clearInterval(this.essaiMusique);
    document.removeEventListener('visibilitychange', this.revenu);
    this.musique.liberer();
    void this.ctx.close().catch(() => {});
  }

  private couper() {
    clearInterval(this.timer);
    this.timer = 0;
    this.battre = null;
    this.ancre = null;
    const { ctx, porte } = this;
    if (porte) {
      porte.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
      setTimeout(() => porte.disconnect(), 400);
      this.porte = null;
    }
    // sounds planned but not heard yet are dropped; those ringing (a bowl) die away by themselves
    for (const a of this.actifs) if (a.quand > ctx.currentTime) a.src.stop();
    for (const { gain: d } of [this.duck, this.place]) {
      d.cancelScheduledValues(ctx.currentTime);
      d.setTargetAtTime(1, ctx.currentTime, 0.2);
    }
  }

  private tic() {
    const { ancre, lecture: l, ctx, porte } = this;
    if (!ancre || !l || !porte) return;
    if (ctx.currentTime !== this.vivant.ctx) this.vivant = { ctx: ctx.currentTime, a: performance.now() };
    else if (!document.hidden && performance.now() - this.vivant.a > FIGE_MS) {
      this.fige = true;
      this.pause();
      return this.onInterruption?.();
    }
    const ici = ancre.t + (ctx.currentTime - ancre.ctx);
    const loin = ici + (document.hidden ? AVANCE_CACHEE : AVANCE);
    while (this.suivant < this.aVenir.length && this.aVenir[this.suivant].t <= loin) {
      const e = this.aVenir[this.suivant++];
      const url = l.adresse(e);
      const b = url ? this.tampons.get(url) : null;
      if (b instanceof AudioBuffer) this.poser(e, b, ancre, porte);
      else if (url)
        // not decoded yet (a slow network): played late if it is a matter of a moment
        void this.charger(url).then((b2) => {
          if (b2 && this.ancre === ancre && ctx.currentTime < ancre.ctx + e.t - ancre.t + 0.8) this.poser(e, b2, ancre, porte, true);
        });
    }
    this.garder(l, ici);
    this.musique.tic(l.musique(ici), ancre.t + ctx.currentTime - ancre.ctx);
    if (this.position() >= l.total) {
      this.arret = l.total;
      this.onFin?.();
    }
  }

  private poser(e: Evenement, b: AudioBuffer, ancre: { ctx: number; t: number }, porte: GainNode, tard = false) {
    const { ctx } = this;
    let quand = ancre.ctx + e.t - ancre.t;
    let depuis = 0;
    if (quand < ctx.currentTime) {
      if (!tard && e.type === 'voix') depuis = ctx.currentTime - quand;
      quand = ctx.currentTime;
    }
    if (depuis >= b.duration) return;
    const src = ctx.createBufferSource();
    src.buffer = b;
    const g = ctx.createGain();
    g.gain.value = e.gain ?? 1;
    if (depuis) {
      // taken up in the middle of a word: no click
      g.gain.setValueAtTime(0, quand);
      g.gain.linearRampToValueAtTime(e.gain ?? 1, quand + 0.01);
    }
    src.connect(g);
    if (e.type === 'voix') {
      g.connect(porte);
      // The music steps back under the voice: less under a single word, and it does not come back up
      // between two sentences close to each other.
      const d = this.duck.gain;
      const baisse = Math.max(ctx.currentTime, quand - 0.3);
      const fin = quand + b.duration - depuis;
      const apres = this.aVenir.find((x) => x.type === 'voix' && x.t > e.t && this.lecture?.adresse(x));
      const ecart = apres ? ancre.ctx + apres.t - ancre.t - fin : Infinity;
      d.cancelScheduledValues(baisse); // the way back up planned by the sentence before
      d.setTargetAtTime(b.duration < 1.6 ? 0.6 : 0.45, baisse, 0.15);
      d.setTargetAtTime(1, fin + (ecart < 2.5 ? ecart + 0.5 : 0.3), 0.6);
    } else if (e.type === 'souffle') g.connect(porte); // hers: at the volume of her voice, and cut like it
    else {
      g.connect(this.bus.sons);
      if (estDecompte(e.cle) || e.cle === 'change' || e.cle === 'cote') {
        // these fall on the beats of the music, in its own notes: it makes room for them
        const d = this.place.gain;
        const baisse = Math.max(ctx.currentTime, quand - 0.25);
        d.cancelScheduledValues(baisse);
        d.setTargetAtTime(0.63, baisse, 0.08);
        d.setTargetAtTime(1, quand + 0.9, 0.3);
      }
    }
    src.start(quand, depuis);
    const actif = { src, quand };
    this.actifs.add(actif);
    src.onended = () => {
      this.actifs.delete(actif);
      g.disconnect();
    };
  }

  /** While playing, a silent sound ends four times a second on the audio clock, and its `ended`
   *  event does the timer's work: on time, even on a locked phone whose timers are held back. */
  private battement() {
    if (!this.ancre || this.battre) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.silence;
    src.connect(this.bus.voix);
    src.onended = () => {
      src.disconnect();
      if (this.battre !== src) return;
      this.battre = null;
      if (!this.ancre) return;
      this.tic();
      this.battement();
    };
    src.start(this.ctx.currentTime + BATTEMENT_S);
    this.battre = src;
  }

  // --- recordings, decoded a little ahead and forgotten a little after
  private autour(l: Lecture, t: number, avant: number, apres: number): Set<string> {
    const urls = new Set<string>();
    for (const e of l.evenements) {
      if (e.t < t - avant) continue;
      if (e.t > t + apres) break;
      const u = l.adresse(e);
      if (u) urls.add(u);
    }
    return urls;
  }

  private derniereGarde = -99;
  private garder(l: Lecture, t: number) {
    if (Math.abs(t - this.derniereGarde) < 5) return;
    this.derniereGarde = t;
    const voulus = this.autour(l, t, GARDE_APRES, GARDE_AVANT);
    for (const u of voulus) void this.charger(u);
    // sounds are few and come back all the time: kept; sentences are dropped once said
    const sons = new Set(l.evenements.filter((e) => e.type === 'son').map((e) => l.adresse(e)));
    for (const [u, b] of this.tampons) if (b instanceof AudioBuffer && !voulus.has(u) && !sons.has(u)) this.tampons.delete(u);
  }

  private charger(url: string): Promise<AudioBuffer | null> {
    const b = this.tampons.get(url);
    if (b instanceof AudioBuffer) return Promise.resolve(b);
    if (b) return b;
    const p = fetch(url)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((a) => this.ctx.decodeAudioData(a))
      .then(
        (d) => {
          this.tampons.set(url, d);
          return d;
        },
        () => {
          this.tampons.delete(url); // offline, or damaged: asked again next time
          return null;
        },
      );
    this.tampons.set(url, p);
    return p;
  }
}
