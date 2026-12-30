// The picture: the character, moved by the clock of the session. Sliding over it turns the view; a
// touch does nothing to the session, so that nothing happens by accident.
import { useEffect, useRef } from 'preact/hooks';
import { historique, jour } from '../choix';
import type { Marges, Pose, Scene } from '../contrat';
import { feuilles } from '../donnees/historique';
import { elan, enLecture, enSeance, frise, montree, quittee, seance, seule, suivre, temps } from '../etat';
import { creerScene } from '../modules';
import { mesureFinesse, mesureFluidite } from './finesse';
import { cloture, instantA, passageVers, poseAccueil, posesA, segmentA } from '../seance/frise';

/** ms between two images at least. In a session, the movements are slow: on a screen of 120 Hz, one image out of
 *  two is as smooth to the eye, for half the heat and the battery; one of 90 Hz keeps them all. Sitting, half
 *  the images of an ordinary screen are enough. */
const ENTRE = { seance: 9.5, repos: 30 };

/** The breath of the moment, 0..1, for the sun. */
let halo: HTMLElement | null = null;
export const suivreSouffle = (el: HTMLElement | null) => {
  halo = el;
};

/** What the texts and buttons leave free for the character (px): the stylesheet says it, as it says where
 *  they are (.place, styles.css). */
function marges(place: HTMLElement, l: number, h: number): Marges {
  const { offsetLeft: x, offsetTop: y, offsetWidth, offsetHeight } = place;
  return { gauche: x, haut: y, droite: l - x - offsetWidth, bas: h - y - offsetHeight };
}

const pixelSable = typeof document === 'undefined' ? null : Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
const reduit = typeof matchMedia === 'undefined' ? null : matchMedia('(prefers-reduced-motion: reduce)');
/** The texts written on the floor are outlined in its colour, which changes with the hour: read from the
 *  picture just drawn, in its lower left corner. */
function teinterSable(canvas: HTMLCanvasElement) {
  if (!pixelSable) return;
  pixelSable.drawImage(canvas, canvas.width * 0.01, canvas.height * 0.98, 1, 1, 0, 0, 1, 1);
  const [r, v, b, a] = pixelSable.getImageData(0, 0, 1, 1).data;
  if (a === 255) document.documentElement.style.setProperty('--sable', `rgb(${r} ${v} ${b})`);
}

export function Toile() {
  const ref = useRef<HTMLCanvasElement>(null);
  const place = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    let scene: Scene | null = null;
    let fini = false;
    let raf = 0;
    let sale = true; // something changed since the last image drawn
    let cadre: Marges | null = null;
    let dernier = 0;
    let retour = 0; // seconds since the end of the pause
    let teinter = false; // the light has changed
    // The small life of the picture (eyes, hair, the dog) has its own clock: it stops during a pause and never jumps,
    // whatever happens to the session. It starts somewhere new each time, so that the dog is not always found the same.
    let vie = (Date.now() / 1000) % 3600;
    let montreeA = 0; // when the exercise shown above the list began

    /** The frame glides from one layout to the other as the sun rises or comes down. */
    const cadrer = (dt: number) => {
      const l = canvas.clientWidth;
      const h = canvas.clientHeight;
      const but = marges(place.current!, l, h);
      const k = cadre ? 1 - Math.exp(-dt * 5) : 1;
      let bouge = !cadre;
      const c = cadre ?? but;
      const n = { ...but };
      for (const q of ['haut', 'droite', 'bas', 'gauche'] as const) {
        const v = c[q] + (but[q] - c[q]) * k;
        n[q] = Math.abs(but[q] - v) < 0.3 ? but[q] : v;
        if (n[q] !== c[q]) bouge = true;
      }
      cadre = n;
      if (bouge || sale) scene!.cadrer(l, h, n);
      return bouge;
    };

    let finesse = 1;
    const mesurer = mesureFinesse((k) => {
      scene?.finesse((finesse = k));
      sale = true;
    });
    const mesure = mesureFluidite();
    const image = (ms: number) => {
      raf = requestAnimationFrame(image);
      if (!scene || document.hidden) return;
      const joue = enLecture.value;
      const paused = enSeance.value && !joue;
      const ecart = ms - dernier;
      const m = montree.value;
      if (ecart < (joue || m ? ENTRE.seance : ENTRE.repos)) return;
      if (joue) {
        mesurer(ecart);
        mesure.image(ecart);
      }
      const dt = Math.min(0.1, ecart / 1000);
      dernier = ms;
      if (!paused) vie += dt;
      const bouge = cadrer(dt);
      if (joue) suivre();
      const f = frise.value;
      let p: { pose: Pose; depuis?: Pose; melange?: number };
      let souffle: number;
      if (enSeance.value && f) {
        if (paused && !sale && !bouge) return;
        const t = temps();
        const s = segmentA(f, t);
        const long = scene.dureePlacement(...passageVers(f, s.i));
        p = posesA(f, t, long);
        souffle = instantA(f, t).souffle;
        // after a pause: from where the character stood still to the beginning of the movement
        if (joue && elan.value) {
          retour += dt;
          if (retour < 1.4 && quittee > s.t0) p = { pose: p.pose, depuis: posesA(f, quittee, long).pose, melange: retour / 1.4 };
        } else retour = 0;
        // over: back to sitting, under the closing bowl
        if (t > s.t1 && s.i === f.segments.length - 1 && !f.seance.seule) p = { pose: poseAccueil(t), depuis: p.pose, melange: Math.min(1, (t - s.t1) / Math.min(cloture(f.seance) - 0.7, scene.dureePlacement(...passageVers(f, s.i + 1)))) };
      } else if (m) {
        // chosen in the list: its movement, again and again
        const { te, t1 } = m.segments[0];
        const t = te + ((vie - montreeA) % (t1 - te));
        p = posesA(m, t);
        souffle = instantA(m, t).souffle;
      } else {
        p = { pose: poseAccueil(vie) };
        souffle = p.pose.souffle;
      }
      sale = false;
      const pose = { ...p.pose, t: vie };
      if (p.depuis && (p.melange ?? 1) < 1) scene.montrer(pose, p.depuis, p.melange);
      else scene.montrer(pose);
      scene.rendre();
      if (teinter && !enSeance.value) {
        teinter = false;
        teinterSable(canvas);
      }
      if (!reduit?.matches) halo?.style.setProperty('transform', `scale(${(1 + souffle * 0.3).toFixed(3)})`);
    };

    const salir = () => (sale = true);
    const offs = [
      frise.subscribe(salir),
      montree.subscribe((m) => {
        montreeA = vie;
        if (m) void scene?.precharger([m.seance.etapes[0].ex]).catch(() => {});
        salir();
      }),
      enLecture.subscribe((joue) => {
        salir();
        if (!joue && !seule.value) mesure.garder(finesse);
      }),
      enSeance.subscribe((x) => {
        salir();
        if (x) mesure.debut();
      }),
    ];
    const ro = new ResizeObserver(() => {
      cadre = null;
      sale = true;
    });
    ro.observe(canvas);

    /** The light is that of the hour, the plant that of the last days. */
    const eclairer = () => {
      const d = new Date();
      scene?.decor({ feuilles: Math.min(24, feuilles(historique.value, jour.value)), heure: d.getHours() + d.getMinutes() / 60 });
      teinter = true;
      salir();
    };
    const revenir = () => document.hidden || eclairer(); // left open since the morning
    document.addEventListener('visibilitychange', revenir);
    // the system took the graphics memory back, then gave it again: the picture is empty until it is drawn
    canvas.addEventListener('webglcontextrestored', salir);

    void creerScene(canvas)
      .then(async (s) => {
        if (fini) return s.liberer();
        scene = s;
        await s.precharger(['accueil']).catch(() => {});
        sale = true;
        cadre = null;
        canvas.dataset.pret = '';
        offs.push(
          seance.subscribe((x) => void (x && s.precharger([...new Set(x.etapes.map((e) => e.ex))]).then(salir, () => {}))),
          historique.subscribe(eclairer),
          jour.subscribe(eclairer),
        );
      })
      .catch((e) => console.warn('scene', e));
    raf = requestAnimationFrame(image);

    // a slide turns around the character
    let de: { x: number; y: number; glisse: boolean } | null = null;
    const bas = (e: PointerEvent) => {
      if (!e.isPrimary) return;
      de = { x: e.clientX, y: e.clientY, glisse: false };
      canvas.setPointerCapture(e.pointerId);
    };
    const bouge = (e: PointerEvent) => {
      if (!de || !e.isPrimary) return;
      const dx = e.clientX - de.x;
      const dy = e.clientY - de.y;
      if (!de.glisse && Math.hypot(dx, dy) < 9) return;
      de.glisse = true;
      de.x = e.clientX;
      de.y = e.clientY;
      scene?.tourner(dx, dy);
      sale = true;
    };
    const haut = () => (de = null);
    canvas.addEventListener('pointerdown', bas);
    canvas.addEventListener('pointermove', bouge);
    canvas.addEventListener('pointerup', haut);
    canvas.addEventListener('pointercancel', haut);
    return () => {
      fini = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      document.removeEventListener('visibilitychange', revenir);
      offs.forEach((o) => o());
      scene?.liberer();
    };
  }, []);
  return (
    <>
      <canvas ref={ref} class="toile" aria-hidden="true" />
      <div ref={place} class="place" />
    </>
  );
}
