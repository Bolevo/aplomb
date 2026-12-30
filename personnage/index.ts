// The 3D scene: a function of time, driven by the app (see docs/CONTRAT.md, section 2).
import * as THREE from 'three';
import adresse from './corps.bin?url';
import { charge, creerAccessoires, enRoute, type Tenu } from './accessoires';
import { creerChoirzy, PANIER } from './choirzy';
import { lireCorps } from './corps';
import { habit } from './corps3d';
import { auSol, creerDecor, MUR, PLANTE } from './decor';
import { clamp, mix, smooth } from './maths';
import { elan, LUMIERE, paupiere, recul, regard } from './matiere';
import { adapter, animer, clignement, type Compile, compiler, deBiais, type Mouvement, type Position, poseA, poseVivante } from './mouvement';
import { MOUVEMENTS, NEUTRE } from './mouvements';
import { OPTIONS } from './mouvements/accessoires';
import { creerOmbreAuSol, poserOmbres } from './ombres';
import { type Chemin, chemin, mainsLibres, surChemin } from './passage';
import type { Cote, PoseN } from './pose';
import { resoudrePassage, type Sol, tenir } from './chair';
import { Etat, NOMS, silhouette, resoudre } from './solveur';
import S from './squelette.json';

export interface Pose { ex: string; cote?: Cote; phase: number; avance: number; souffle: number; t: number; avec?: string[] }
export interface Marges { haut: number; droite: number; bas: number; gauche: number }
export interface Scene {
  connait(ex: string): boolean;
  exercices(): string[];
  /** How many phases a movement has (for the tools). */
  phases(ex: string): number;
  precharger(ids: string[]): Promise<void>;
  cadrer(l: number, h: number, m: Marges): void;
  montrer(p: Pose, depuis?: Pose, melange?: number): void;
  dureePlacement(depuis: Pose, vers: Pose): number;
  tourner(dx: number, dy: number): void;
  decor(d: { feuilles?: number; heure?: number }): void;
  /** Share of the pixels that are drawn, 0.5 to 1: less on a slow device. */
  finesse(k: number): void;
  rendre(): void;
  liberer(): void;
}

/** Where the camera is: middle of the image and height it covers, in metres. */
interface Vue { x: number; y: number; h: number; tour: number; oeil: number; /** how much of the dog the exercise hides, 0…1 */ gene?: number }
interface Fiche extends Compile { m: Mouvement; position: Position; /** how much the chest moves */ ample: number; /** eyes closed: 1 */ clos: 0 | 1; vue?: Vue; nuage?: Float32Array }
/** `de`, `vers`: how the mat was turned at both ends when the way was made; `nuages`: where the body is at each key, for the camera. */
interface Passage extends Chemin { de: number; vers: number; nuages?: (Float32Array | null)[]; vues?: { u: number; v: Vue }[] }
/** The most an image is made of, whatever the screen: 2300 × 1300. */
const PIXELS = 3e6;
const FOV = 16, D2R = Math.PI / 180, TAN = Math.tan((FOV / 2) * D2R);
/** Bones that breathe: name, how much to the sides, how much to the front. The ribs first, the belly a little. */
const TETE = NOMS.indexOf('head');
const SOUFFLE: [number, number, number][] = ([['spine01', 0.022, 0.03], ['spine02', 0.045, 0.07], ['spine03', 0.03, 0.075], ['spine04', 0.012, 0.05]] as const).map(([n, x, z]) => [S.noms.indexOf(n), x, z]);

/** `seule`: without the plant nor the dog, for a picture where nothing but the movement is to be read. */
export async function creerScene(canvas: HTMLCanvasElement, seule = false): Promise<Scene> {
  const chiot = seule ? null : creerChoirzy().catch((e) => { console.warn('choirzy', e); return null; }); // the room does without him if he cannot come
  const res = await fetch(adresse);
  if (!res.ok) throw new Error(String(res.status));
  const corps = lireCorps(await res.arrayBuffer()), choirzy = await chiot;
  let gl: THREE.WebGLRenderer;
  try {
    gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
  } catch {
    gl = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'low-power' });
  }
  let perdu = false, libere = false;
  const surPerte = (e: Event) => { e.preventDefault(); perdu = true; };
  const surRetour = () => { perdu = false; drawn = ''; dimensionner(); };
  canvas.addEventListener('webglcontextlost', surPerte);
  canvas.addEventListener('webglcontextrestored', surRetour);
  const scene = new THREE.Scene(), stage = new THREE.Group(), cam = new THREE.PerspectiveCamera(FOV, 1, 0.5, 60);
  const decor = creerDecor(), objets = creerAccessoires();
  stage.add(decor.tapis, objets.groupe); scene.add(decor.salle, stage);
  if (choirzy) decor.salle.add(choirzy.groupe);
  const ombre = creerOmbreAuSol(), soleil = new THREE.Vector3(); auSol.uOmbre.value = ombre.texture;

  // body
  const { corps: body, geo, bones, sk, placer } = habit(corps);
  stage.add(body);

  // movements, compiled the first time they are needed
  const cache = new Map<string, Fiche>();
  const lire = (p: { ex: string; cote?: Cote; avec?: string[] }) => {
    const cote = p.cote ?? 'D', k = `${p.ex} ${cote} ${p.avec?.join() ?? ''}`; let c = cache.get(k);
    if (!c) {
      let m = MOUVEMENTS[p.ex] ?? NEUTRE;
      for (const a of p.avec ?? []) {
        const x = OPTIONS[p.ex]?.[a as 'poids'];
        if (x) m = { ...(x.pose ? adapter(m, x.pose) : m), accessoires: [...(m.accessoires ?? []), ...x.objets] };
      }
      cache.set(k, (c = { ...compiler(m, cote), m, position: m.position, ample: m.souffle ? 2.2 : 1.2, clos: m.yeux ? 1 : 0 }));
    }
    return c;
  };

  // ---- framing
  let size = { l: 300, h: 300, m: { haut: 0, droite: 0, bas: 0, gauche: 0 } as Marges }, fine = 1, drawn = '';
  const drag = { x: 0, y: 0, ex: '' };
  const E = new Etat(), F = new Etat(); // the body as shown, and another one to look for the frame
  /** Every place the body goes during the exercise, on the mat. */
  const nuage = (c: Fiche) => {
    if (c.nuage) return c.nuage;
    const pts: number[] = [];
    c.phases.forEach((_, i) => { for (let k = 1; k <= 4; k++) { pts.push(...silhouette(resoudre(poseA(c, i, k / 4), F))); } });
    return (c.nuage = new Float32Array(pts));
  };
  /** The camera that keeps these points in the free part of the image. */
  const cadre = (P: ArrayLike<number>, tour: number, oeil: number, least = 0): Vue => {
    const { l, h, m } = size;
    const libreL = Math.max(40, l - m.gauche - m.droite), libreH = Math.max(40, h - m.haut - m.bas);
    const ct = Math.cos(-tour * D2R), st = Math.sin(-tour * D2R), ce = Math.cos(oeil * D2R), se = Math.sin(oeil * D2R);
    const v: Vue = { x: 0, y: 0.6, h: 2.2, tour, oeil };
    for (let pass = 0; pass < 5; pass++) {
      const dist = v.h / 2 / TAN;
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (let i = 0; i < P.length; i += 3) {
        const x = P[i] * ct + P[i + 2] * st, z = -P[i] * st + P[i + 2] * ct, y = P[i + 1];
        const up = y * ce - z * se, near = y * se + z * ce, k = dist / (dist - near), sx = (x - v.x) * k + v.x, sy = (up - v.y) * k + v.y;
        if (sx < x0) x0 = sx; if (sx > x1) x1 = sx; if (sy < y0) y0 = sy; if (sy > y1) y1 = sy;
      }
      x0 -= 0.05; x1 += 0.05; y0 -= 0.05; y1 += 0.05;
      const need = Math.max(((x1 - x0) / libreL) * h, ((y1 - y0) / libreH) * h, 1.15 * (h / libreH), least);
      v.h = need;
      const px = need / h; // metres per pixel
      v.x = (x0 + x1) / 2 - ((m.gauche + (l - m.droite)) / 2 - l / 2) * px;
      v.y = (y0 + y1) / 2 + ((m.haut + (h - m.bas)) / 2 - h / 2) * px;
      // a body lying down stays near the bottom of its zone rather than floating in the middle
      const spare = libreH * px - (y1 - y0);
      if (spare > 0) v.y += spare * 0.18;
    }
    v.gene = gene(P, v);
    return v;
  };
  /** Share of the dog that the body passes in front of, column by column. */
  const BAS = new Float32Array(12), HAUT = new Float32Array(12);
  const gene = (P: ArrayLike<number>, v: Vue): number => {
    if (!choirzy) return 0;
    const ct = Math.cos(-v.tour * D2R), st = Math.sin(-v.tour * D2R), ce = Math.cos(v.oeil * D2R), se = Math.sin(v.oeil * D2R), dist = v.h / 2 / TAN, { x, z } = place(v).chien;
    const plan = (X: number, Y: number, Z: number, i: 0 | 1) => { const k = dist / (dist - Y * se - Z * ce); return i ? (Y * ce - Z * se - v.y) * k : (X - v.x) * k; };
    const x0 = plan(x - PANIER.r, 0, z, 0), x1 = plan(x + PANIER.r, 0, z, 0), y0 = plan(x, 0, z, 1), y1 = plan(x, PANIER.h, z, 1), n = BAS.length;
    BAS.fill(1); HAUT.fill(0);
    for (let i = 0; i < P.length; i += 3) {
      const X = P[i] * ct + P[i + 2] * st, Z = -P[i] * st + P[i + 2] * ct, j = Math.floor(((plan(X, P[i + 1], Z, 0) - x0) / (x1 - x0)) * n);
      if (j < 0 || j >= n) continue;
      const k = clamp((plan(X, P[i + 1], Z, 1) - y0) / (y1 - y0), 0, 1); if (k < BAS[j]) BAS[j] = k; if (k > HAUT[j]) HAUT[j] = k;
    }
    let s = 0; for (let j = 0; j < n; j++) s += Math.max(0, HAUT[j] - BAS[j]) / n;
    return smooth(0.12, 0.6, s);
  };
  /** How the mat is turned and from how high it is seen, on this screen. */
  const angle = (c: Fiche) => { const { l, h, m } = size; return deBiais(c.m, c, 1 - smooth(0.75, 1.25, (l - m.gauche - m.droite) / Math.max(1, h - m.haut - m.bas))); };
  // (sitting cross-legged there is nothing to read behind her: the dog stays in the light)
  const vueDe = (c: Fiche) => { if (!c.vue) { const a = angle(c); c.vue = cadre(nuage(c), a.tour, a.oeil); if (c.position === 'tailleur') c.vue.gene = 0; } return c.vue; };
  const entreVues = (a: Vue, b: Vue, k: number): Vue => ({ x: mix(a.x, b.x, k), y: mix(a.y, b.y, k), h: mix(a.h, b.h, k), tour: mix(a.tour, b.tour, k), oeil: mix(a.oeil, b.oeil, k), gene: mix(a.gene ?? 0, b.gene ?? 0, k) });
  /** Where the arch, the plant and the dog stand for this camera: they frame her, away from the texts. */
  const place = (v: Vue, oeil = v.oeil) => {
    const { l, h, m } = size, dist = v.h / 2 / TAN, ce = Math.cos(oeil * D2R), se = Math.sin(oeil * D2R);
    // the arch is behind her, in the free part of the image, and reaches for the top when there is room
    const depth = dist - MUR * ce, px = ((v.h / h) * depth) / dist; // metres per pixel on the wall
    const at = (q: number) => v.x + (q - l / 2) * px, mid = at((m.gauche + l - m.droite) / 2), free = (l - m.gauche - m.droite) * px;
    const w = Math.min(1.25, free * 0.44), top = v.y * ce + dist * se - Math.tan(oeil * D2R - Math.atan(TAN * 0.86)) * (-v.y * se + dist * ce - MUR);
    // on every screen the plant is on the left and Choirzy on the right, beside the arch; on a wide one, clear of what the app writes on the left
    const plante = seule ? 99 : Math.max(mid - w - 0.12, at(m.gauche > l * 0.15 ? m.gauche : 0) + PLANTE.l * (l < h ? 0.24 : 0.42));
    // he lies a little in front of the wall: the image is narrower there
    const bord = v.x + (l / 2) * px * (1 - (0.5 * ce) / depth) - 0.27, chien = Math.min(bord, mid + w + 0.1);
    return { mid, w, top: clamp(top, 1.55, 3.6), plante: { x: plante, z: MUR + 0.35 }, chien: { x: chien, z: MUR + 0.5 } };
  };
  const poser = (v: Vue) => {
    const tour = v.tour + drag.x, dist = v.h / 2 / TAN;
    let oeil = clamp(v.oeil + drag.y, 2, 42); // higher, the room is only a floor
    // keep the camera above the floor even when a tall bottom panel shifts v.y negative
    const amp = Math.hypot(v.y, dist);
    if (amp > 0.04 && v.y * Math.cos(oeil * D2R) + dist * Math.sin(oeil * D2R) < 0.04) {
      const minOeil = (Math.asin(clamp(0.04 / amp, -1, 1)) - Math.atan2(v.y, dist)) / D2R;
      oeil = clamp(Math.max(oeil, minOeil), 2, 42);
    }
    drag.y = oeil - v.oeil; // a finger that goes on past the limit is felt at once when it comes back
    const far = Math.max(60, dist + 15);
    if (far !== cam.far) { cam.far = far; cam.updateProjectionMatrix(); }
    stage.rotation.y = -tour * D2R; auSol.uTourne.value.set(Math.cos(-tour * D2R), Math.sin(-tour * D2R));
    cam.rotation.set(-oeil * D2R, 0, 0);
    const ce = Math.cos(oeil * D2R), se = Math.sin(oeil * D2R);
    cam.position.set(v.x, v.y * ce + dist * se, -v.y * se + dist * ce);
    recul.value = dist;
    const q = place(v, oeil);
    decor.arche(q.mid, q.w, q.top);
    decor.plante.position.set(q.plante.x, -0.01, q.plante.z); auSol.uPot.value.set(q.plante.x, q.plante.z);
    if (choirzy) { choirzy.groupe.position.set(q.chien.x, -0.012, q.chien.z); auSol.uPanier.value.set(q.chien.x, q.chien.z); choirzy.estomper(v.gene ?? 0); }
  };

  // ---- pose
  const up = new THREE.Vector3(0, 1, 0), quat = new THREE.Quaternion(), pos = new THREE.Vector3(), taille = new THREE.Vector3();
  const habiller = (p: PoseN, souffle: number, t: number, ample: number, passe: Sol | null, dort: number) => {
    const vif = animer(p, t, clamp(souffle, 0, 1));
    if (passe) resoudrePassage(vif, passe, E); else tenir(vif, E); // nothing goes through the floor
    paupiere.value = Math.max(mix(0.1, 1, dort), clignement(t));
    const o = Math.floor(t / 2.3), h = (i: number) => (Math.abs(Math.sin((o + i) * 91.7) * 9973) % 1) - 0.5, k = smooth(0, 0.05, t / 2.3 - o); // the eyes move by small jumps
    regard.value.set(mix(h(0), h(1), k) * 0.12, mix(h(7), h(8), k) * 0.06);
    placer(E); balancer(E.p[TETE], t);
    const s = (clamp(souffle, 0, 1) - 0.35) * ample;
    for (const [i, x, z] of SOUFFLE) bones[i].matrixWorld.compose(pos.fromArray(E.p[i]), quat.fromArray(E.q[i]), taille.set(1 + x * s, 1, 1 + z * s));
  };
  /** The hair follows the head a moment later, like a weight on a soft spring. A jump in time puts it at rest. */
  const avant = { t: -9, p: new THREE.Vector3(), v: new THREE.Vector3() }, vit = new THREE.Vector3(), acc = new THREE.Vector3(), mou = new THREE.Vector3();
  const balancer = (tete: ArrayLike<number>, t: number) => {
    const dt = t - avant.t; pos.set(tete[0], tete[1], tete[2]);
    if (dt === 0) return;
    if (dt < 0 || dt > 0.12) { elan.value.set(0, 0, 0); mou.set(0, 0, 0); avant.v.set(0, 0, 0); } else {
      vit.copy(pos).sub(avant.p).divideScalar(dt); acc.copy(vit).sub(avant.v).divideScalar(dt).clampLength(0, 25); avant.v.copy(vit);
      const n = Math.ceil(dt / 0.008), h = dt / n;
      for (let i = 0; i < n; i++) { mou.addScaledVector(acc, -0.35 * h).addScaledVector(elan.value, -240 * h).multiplyScalar(Math.exp(-9 * h)); elan.value.addScaledVector(mou, h); }
      elan.value.clampLength(0, 0.03);
    }
    avant.t = t; avant.p.copy(pos);
  };

  // ---- from one exercise to the next
  const chemins = new Map<string, Passage>();
  const cle = (p: Pose) => `${p.ex} ${p.cote ?? 'D'} ${p.phase} ${p.avance.toFixed(3)} ${p.avec?.join() ?? ''}`;
  const passage = (a: Pose, b: Pose): Passage => {
    const k = cle(a) + ' > ' + cle(b); let c = chemins.get(k);
    if (!c) {
      const A = lire(a), B = lire(b);
      if (chemins.size > 40) chemins.clear();
      const de = angle(A), vers = angle(B);
      chemins.set(k, (c = { ...chemin({ p: poseA(A, a.phase, a.avance), ...de, position: A.position }, { p: poseA(B, b.phase, b.avance), ...vers, position: B.position }), de: de.tour, vers: vers.tour }));
      if (A.objets.length && B.objets.length) { const w = c; w.charge = (u) => charge(enRoute(A.objets, B.objets, u, mainsLibres(w, u)), u); }
    }
    return c;
  };
  /** The camera on the way. When the free part of the image changes, the way stays the same: only its two ends are turned otherwise. */
  const vueSur = (c: Passage, A: Fiche, B: Fiche, k: number): Vue => {
    const a = vueDe(A), b = vueDe(B), n = c.cles.length - 1, f = c.cles[0].tour + a.tour - c.de, g = c.cles[n].tour + b.tour - c.vers;
    if (!c.vues) {
      c.nuages ??= c.cles.map((q, i) => (i && i < n ? new Float32Array(silhouette(resoudre(q.p, F))) : null));
      c.vues = c.cles.map((q, i) => {
        const s = smooth(0, 1, q.u);
        return { u: q.u, v: i === 0 ? a : i === n ? b : cadre(c.nuages![i]!, mix(f, g, s), mix(a.oeil, b.oeil, s), mix(a.h, b.h, s)) };
      });
    }
    const V = c.vues; let j = 0; while (j < V.length - 2 && k >= V[j + 1].u) j++;
    return { ...entreVues(V[j].v, V[j + 1].v, V.length === 2 ? smooth(0, 1, k) : smooth(V[j].u, V[j + 1].u, k)), tour: mix(f, g, smooth(0, 1, k)) };
  };

  /** The grain of the image: two pixels for one of the page at most, and never more than a large screen needs. */
  const dimensionner = () => {
    const { l, h } = size;
    if (!(l > 0 && h > 0)) return;
    const px = Math.min(globalThis.devicePixelRatio || 1, 2, Math.sqrt(PIXELS / (l * h))) * fine, now = `${l} ${h} ${px}`;
    if (now !== drawn) { drawn = now; gl.setPixelRatio(px); gl.setSize(l, h, false); cam.aspect = l / h; cam.updateProjectionMatrix(); }
  };
  let dprVu = globalThis.devicePixelRatio || 1;
  const vivre = (t: number, d: number) => choirzy?.vivre(t, d, cam.position);
  const s: Scene = {
    connait: (ex) => ex in MOUVEMENTS,
    exercices: () => Object.keys(MOUVEMENTS),
    phases: (ex) => lire({ ex }).phases.length,
    async precharger(ids) {
      const fiches = ids.map((ex) => lire({ ex }));
      // warm silhouette clouds off the current frame so transitions stall less
      for (const c of fiches) {
        if (libere) return;
        if (!c.nuage) {
          nuage(c);
          await new Promise((r) => setTimeout(r, 0));
        }
      }
    },
    cadrer(l, h, m) {
      if (!(l > 0 && h > 0)) return;
      const dpr = globalThis.devicePixelRatio || 1;
      const same = size.l === l && size.h === h && dpr === dprVu, was = size.m;
      if (same && was.haut === m.haut && was.droite === m.droite && was.bas === m.bas && was.gauche === m.gauche) return;
      dprVu = dpr;
      size = { l, h, m: { ...m } }; dimensionner();
      for (const c of cache.values()) c.vue = undefined;
      for (const c of chemins.values()) c.vues = undefined;
    },
    finesse(k) { fine = clamp(k, 0.5, 1); dimensionner(); },
    montrer(p, depuis, melange = 1) {
      if (drag.ex !== p.ex) { drag.ex = p.ex; drag.x = drag.y = 0; }
      const B = lire(p); let tenus: Tenu[] = B.objets.map((a) => ({ a, k: 1 }));
      if (depuis && melange < 1) {
        const A = lire(depuis), c = passage(depuis, p), x = clamp(melange, 0, 1), q = surChemin(c, x);
        const d = Math.max(A.clos * (1 - smooth(0, 0.12, x)), B.clos * smooth(0.9, 1, x));
        habiller(q.p, p.souffle, p.t, mix(A.ample, B.ample, x), q.sol, d);
        poser(vueSur(c, A, B, x)); vivre(p.t, d);
        tenus = enRoute(A.objets, B.objets, x, mainsLibres(c, x));
      } else { habiller(poseVivante(B, p.phase, p.avance), p.souffle, p.t, B.ample, null, B.clos); poser(vueDe(B)); vivre(p.t, B.clos); }
      objets.montrer(tenus, E, depuis ? melange : 0);
    },
    dureePlacement: (a, b) => passage(a, b).s,
    tourner(dx, dy) { drag.x -= dx * 0.35; drag.y += dy * 0.2; },
    decor(d) { if (d.feuilles !== undefined) decor.feuilles(d.feuilles); if (d.heure !== undefined) decor.heure(d.heure); },
    rendre() { if (perdu || libere) return; poserOmbres(E, objets.ombres); ombre.dessiner(gl, soleil.copy(LUMIERE).applyAxisAngle(up, -stage.rotation.y)); gl.render(scene, cam); },
    liberer() {
      libere = true;
      canvas.removeEventListener('webglcontextlost', surPerte);
      canvas.removeEventListener('webglcontextrestored', surRetour);
      if (auSol.uOmbre.value === ombre.texture) auSol.uOmbre.value = null;
      choirzy?.liberer();
      decor.liberer();
      objets.liberer();
      ombre.liberer();
      sk.dispose();
      (body.material as THREE.Material).dispose();
      geo.dispose();
      gl.dispose();
    },
  };
  return s;
}
export type { Mouvement };
