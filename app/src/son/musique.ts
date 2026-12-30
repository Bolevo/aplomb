// The music: long recordings, streamed (a decoded minute of stereo takes 20 MB), looped without a seam
// and in step with the session: one beat per second, on the seconds of the session, where the tempo
// sounds are.
//
// An <audio> element starts when it can, up to a fifth of a second late. So each player starts silent;
// its speed is changed a little until its position is the one the session wants; then only is it heard.
// A recording holds a little more than its loop, identical to its beginning: before the end of the
// loop a second player gets ready, and takes over, crossfaded. A change of recording (another part of
// the session) is a longer crossfade. The brown noise, a layer under the music, goes on the same way.
//
// Where a recording stops, it goes on the next time: after a pause, or when its part of the session comes
// back. A jump in the session does not stop it: it is only brought back on the beat, by a second player.
import type { Notes, Plage } from '../contrat';
import { Battements, vers } from './battements';
import { silentWav } from './silence';

export interface Source extends Plage {
  url: string;
}
export interface MusiqueVoulue {
  plage: Source | null;
  couches: Source[];
  notes: Notes | null;
}

const FONDU_BOUCLE = 1.4;
const FONDU_PLAGE = 6;
const ENTREE = 2.5;
/** the same recording, back on the beat after a jump */
const FONDU_SAUT = 0.5;
/** a player gets ready that long before the loop ends (s) */
const AVANT_BOUCLE = 1.9;
/** in step: closer than that (s) */
const JUSTE = 0.008;
/** heard anyway after that long, in step or not */
const PATIENCE = 3.5;
const REESSAI_MS = 10_000;
const gainDe = (s: Source) => 10 ** ((s.gain ?? 0) / 20);
/** Chrome plays the silence an MP3 begins with, which its clock counts (measured) */
const TETE_MP3 = 0.025;
const borne = (x: number, m: number) => Math.max(-m, Math.min(m, x));

/** One <audio> element and its volume. */
class Platine {
  readonly el = new Audio();
  readonly gain: GainNode;
  s: Source | null = null; // null: free
  libreA = 0; // ctx time from which it can be used again
  /** position in the file minus session time: the same for as long as it plays */
  k = 0;
  /** ctx time at which it began to play; 0: not yet */
  parti = 0;
  pret = false;
  entendu = false;
  suite: Platine | null = null;
  private ecart = 0;
  constructor(
    private ctx: AudioContext,
    out: AudioNode,
  ) {
    this.el.preload = 'auto';
    this.el.preservesPitch = false;
    (this.el as HTMLAudioElement & { webkitPreservesPitch?: boolean }).webkitPreservesPitch = false;
    this.gain = ctx.createGain();
    this.gain.gain.value = 0;
    ctx.createMediaElementSource(this.el).connect(this.gain).connect(out);
  }
  vers(v: number, s: number) {
    vers(this.gain.gain, v, s, this.ctx.currentTime);
  }
  /** Brings it in step with session time t. */
  regler(t: number) {
    if (!this.parti || this.el.paused) return;
    const e = this.el.currentTime - (t + this.k + TETE_MP3);
    const depuis = this.ctx.currentTime - this.parti;
    this.ecart = depuis < 0.15 ? e : this.ecart + (e - this.ecart) * 0.4;
    if (depuis < 0.15) return;
    let v = 1;
    if (this.pret) v = Math.abs(this.ecart) > 0.02 ? 1 - borne(this.ecart * 0.1, 0.003) : 1; // not heard as a change of pitch
    else if (Math.abs(this.ecart) < JUSTE || depuis > PATIENCE) this.pret = true;
    else v = 1 - borne(this.ecart * 2.5, 0.08);
    if (this.el.playbackRate !== v) this.el.playbackRate = v;
  }
}

export class Musique {
  private platines: Platine[] = [];
  private courantes = new Map<string, Platine>();
  /** still heard, until what replaces them is */
  private partantes: Platine[] = [];
  /** where each recording was left (s, in its file) */
  private places = new Map<string, number>();
  private absentes = new Set<string>();
  private battements: Battements;
  private blobs = new Map<string, Promise<string>>();
  private enLecture = false;
  private amorcee = false;
  private horloge = { t: 0, c: 0 };
  private entree = true; // the first music of a stretch of playback comes in faster
  private lectures = 0;
  private retard = 0.05; // how late a player starts on this device (s)
  muette = false;

  constructor(
    private ctx: AudioContext,
    private out: AudioNode,
  ) {
    this.battements = new Battements(ctx, out);
  }

  /** Inside the person's gesture: iPhones only let an element play later if it was started there. */
  amorcer() {
    if (this.amorcee) return;
    this.amorcee = true;
    const apple = 'standalone' in navigator || /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (!apple) return;
    const url = URL.createObjectURL(silentWav(1));
    const essais: Promise<unknown>[] = [];
    for (let i = 0; i < 8; i++) {
      const p = this.ajouter();
      p.el.src = url;
      essais.push(
        p.el.play().then(
          () => p.s || p.el.pause(),
          () => {},
        ),
      );
    }
    void Promise.allSettled(essais).then(() => URL.revokeObjectURL(url));
  }

  private ajouter() {
    const p = new Platine(this.ctx, this.out);
    this.platines.push(p);
    return p;
  }
  private prendre(s: Source) {
    const now = this.ctx.currentTime;
    const p = this.platines.find((q) => !q.s && q.libreA <= now) ?? this.ajouter();
    p.s = s;
    return p;
  }

  /** The whole file in memory (compressed, a few MB): no gap from the network, and works offline. */
  private adresse(url: string): Promise<string> {
    let b = this.blobs.get(url);
    if (!b) {
      b = fetch(url)
        .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(String(r.status)))))
        .then((x) => URL.createObjectURL(x));
      b.catch(() => this.blobs.delete(url));
      this.blobs.set(url, b);
    }
    return b;
  }

  /** The same place of the music, inside its loop. */
  private static enBoucle({ boucle: [a, b] }: Source, x: number): number {
    const long = Math.max(1, b - a);
    return a + ((((x - a) % long) + long) % long);
  }

  /** Session time now, from the last tic. */
  private ici() {
    return this.horloge.t + this.ctx.currentTime - this.horloge.c;
  }

  private demarrer(s: Source, k: number): Platine {
    const p = this.prendre(s);
    p.k = k;
    p.parti = 0;
    p.pret = p.entendu = false;
    p.suite = null;
    const lecture = this.lectures;
    const perdu = () => p.k !== k || p.s !== s || this.lectures !== lecture;
    void this.adresse(s.url)
      .then(async (u) => {
        if (perdu()) return;
        if (p.el.src !== u) p.el.src = u;
        p.el.playbackRate = 1;
        const debut = Math.max(0, this.ici() + k + TETE_MP3 + this.retard);
        p.el.currentTime = debut;
        await p.el.play();
        if (perdu()) {
          if (!p.s) p.el.pause();
          return;
        }
        p.parti = this.ctx.currentTime;
        // how late this device starts: the next one will need less correction
        setTimeout(() => {
          if (!perdu() && p.parti) this.retard = Math.max(0, Math.min(0.4, this.retard - (p.el.currentTime - this.ici() - k - TETE_MP3) * 0.6));
        }, 120);
      })
      .catch(() => {
        // offline without this file, or refused: silence for a while
        if (perdu()) return;
        p.s = null;
        this.absentes.add(s.id);
        setTimeout(() => this.absentes.delete(s.id), REESSAI_MS);
        for (const [id, q] of this.courantes) if (q === p) this.courantes.delete(id);
      });
    return p;
  }

  private lacher(p: Platine, fondu: number) {
    if (p.suite) this.lacher(p.suite, 0);
    p.suite = null;
    if (!p.entendu) fondu = 0;
    p.vers(0, fondu);
    const libre = this.ctx.currentTime + (fondu && fondu + 0.3);
    p.libreA = libre;
    p.s = null;
    // unless it was taken again, or let go again, in the meantime
    setTimeout(() => p.s || p.libreA !== libre || p.el.pause(), fondu && (fondu + 0.1) * 1000);
  }
  /** It will go on from here. */
  private retenir({ s, k }: Platine) {
    if (s) this.places.set(s.id, Musique.enBoucle(s, this.ici() + k));
  }

  /** From now on, session time is t: at a start, or after a jump. */
  lire(v: MusiqueVoulue | null, t: number) {
    const avant = this.ici();
    for (const [id, p] of this.courantes) {
      this.retenir(p);
      // the same music; on the beat still, it does not even change players (a layer has no beat)
      const k = avant + p.k - t;
      const juste = p.s?.couche ? k : Math.round(k);
      if (p.entendu && Math.abs(k - juste) < JUSTE) {
        p.k = juste;
        if (p.suite) this.lacher(p.suite, 0);
        p.suite = null;
        continue;
      }
      this.courantes.delete(id);
      if (p.entendu) this.partantes.push(p);
      else this.lacher(p, 0);
    }
    this.enLecture = true;
    this.lectures++;
    this.entree = true;
    this.absentes.clear();
    this.tic(v, t);
  }

  /** To judge it by: past its first bars. */
  essayer(v: MusiqueVoulue, t: number) {
    const { plage } = v;
    if (plage && !this.places.has(plage.id)) this.places.set(plage.id, plage.boucle[0] + 24);
    this.lire(v, t);
  }

  /** Called several times a second with the session time. */
  tic(v: MusiqueVoulue | null, t: number) {
    if (!this.enLecture) return;
    this.horloge = { t, c: this.ctx.currentTime };
    const audible = v && !this.muette ? v : null;
    const voulues = [audible?.plage, ...(audible?.couches ?? [])].filter((s) => !!s && !this.absentes.has(s.id)) as Source[];
    const fondu = this.entree ? ENTREE : FONDU_PLAGE;
    this.battements.tic(audible?.notes ?? null, ENTREE);
    for (const s of voulues) {
      let p = this.courantes.get(s.id);
      // on the beat: whole seconds of the file on whole seconds of the session
      if (!p) this.courantes.set(s.id, (p = this.demarrer(s, Math.round((this.places.get(s.id) ?? s.boucle[0]) - t))));
      p.regler(t);
      if (p.pret && !p.entendu) {
        p.entendu = true;
        p.vers(gainDe(s), this.partantes.some((q) => q.s === s) ? FONDU_SAUT : fondu);
      }
      // the end of the loop: the same music from its beginning, on another player
      const [debut, fin] = s.boucle;
      const ou = t + p.k;
      if (!p.suite && ou >= fin - Math.min(AVANT_BOUCLE, debut)) p.suite = this.demarrer(s, p.k - (fin - debut));
      p.suite?.regler(t);
      if (p.suite && ou >= fin && (p.suite.pret || ou > s.s - FONDU_BOUCLE)) {
        const q = p.suite;
        p.suite = null;
        this.courantes.set(s.id, q);
        q.entendu = q.pret = true;
        q.vers(gainDe(s), FONDU_BOUCLE);
        this.lacher(p, FONDU_BOUCLE);
      }
    }
    // the music of before goes when the next one is there to take over
    if (!voulues.every((s) => this.courantes.get(s.id)?.entendu)) return;
    for (const p of this.partantes) this.lacher(p, this.courantes.has(p.s!.id) ? FONDU_SAUT : fondu);
    this.partantes = [];
    for (const [id, p] of this.courantes) {
      if (voulues.some((s) => s.id === id)) continue;
      this.retenir(p);
      this.courantes.delete(id);
      this.lacher(p, fondu);
    }
    this.entree = false;
  }

  pause(fondu = 0.35) {
    this.battements.tic(null, fondu);
    if (this.enLecture) for (const p of this.courantes.values()) this.retenir(p);
    this.enLecture = false;
    for (const p of [...this.courantes.values(), ...this.partantes]) this.lacher(p, fondu);
    this.courantes.clear();
    this.partantes = [];
  }

  /** Another session: every recording from its beginning. */
  rembobiner() {
    this.places.clear();
  }

  /** Nothing will be played by this one any more: its files leave the memory. */
  liberer() {
    this.pause(0);
    for (const p of this.platines) {
      p.el.pause();
      p.el.removeAttribute('src');
    }
    for (const b of this.blobs.values()) void b.then((u) => URL.revokeObjectURL(u), () => {});
  }

  /** Fetched ahead (the first music of the session). */
  precharger(urls: string[]) {
    for (const u of urls) void this.adresse(u).catch(() => {});
  }
}
