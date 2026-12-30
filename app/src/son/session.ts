// The phone's media controls (notification, locked screen), a headset's button, a keyboard's media
// keys: they pause and resume the session as in a music app. Browsers send
// these buttons only to a page playing a media element, so a silent one plays as long as the session
// does, music or not; paused, it keeps the session, and the next press means « play ».
import { silentWav } from './silence';

export interface Commandes {
  lire(): void;
  pause(): void;
  precedent(): void;
  suivant(): void;
  aller(t: number): void;
  /** the system took the sound (a call): stopped, not by the person */
  interrompre(): void;
}

export class SessionMedia {
  private el: HTMLAudioElement | null = null;
  private urlSilence: string | null = null;
  private ms = typeof navigator !== 'undefined' ? navigator.mediaSession : undefined;
  private active = false;
  // events of ours not come yet: the others are the system's
  private nosPauses = 0;

  constructor(private c: Commandes) {
    const on = (a: MediaSessionAction, fn: MediaSessionActionHandler) => {
      try {
        this.ms?.setActionHandler(a, fn);
      } catch {
        /* not supported by this browser */
      }
    };
    on('play', () => c.lire());
    on('pause', () => c.pause());
    on('stop', () => c.pause());
    on('previoustrack', () => c.precedent());
    on('nexttrack', () => c.suivant());
    on('seekto', (d) => d.seekTime != null && c.aller(d.seekTime));
  }

  /** Inside the gesture that starts the session (required on iPhone). */
  demarrer() {
    if (!this.el) {
      this.urlSilence ??= URL.createObjectURL(silentWav());
      this.el = new Audio(this.urlSilence);
      this.el.loop = true;
      this.el.addEventListener('pause', () => {
        if (this.nosPauses > 0) this.nosPauses--;
        else if (this.active) this.c.interrompre();
      });
    }
    this.active = true;
    if (this.el.paused) void this.el.play().catch(() => {});
    if (this.ms) this.ms.playbackState = 'playing';
  }

  arreter() {
    this.active = false;
    if (this.el && !this.el.paused) {
      this.nosPauses++;
      this.el.pause();
    }
    if (this.ms) this.ms.playbackState = 'paused';
  }

  /** No session any more: the notification goes away. */
  fermer() {
    this.arreter();
    if (this.el) {
      this.el.removeAttribute('src');
      this.el.load();
      this.el = null;
      this.nosPauses = 0;
    }
    if (this.ms) {
      this.ms.playbackState = 'none';
      this.ms.metadata = null;
    }
  }

  titre(titre: string, sous: string) {
    if (!this.ms || typeof MediaMetadata === 'undefined') return;
    const art = (n: number) => ({ src: new URL(`icone-${n}.png`, document.baseURI).href, sizes: `${n}x${n}`, type: 'image/png' });
    this.ms.metadata = new MediaMetadata({ title: titre, artist: sous, album: 'Aplomb', artwork: [art(192), art(512)] });
  }

  position(t: number, total: number) {
    try {
      this.ms?.setPositionState?.({ duration: Math.max(1, total), position: Math.min(Math.max(0, t), Math.max(1, total)), playbackRate: 1 });
    } catch {
      /* the bar keeps its last state */
    }
  }
}
