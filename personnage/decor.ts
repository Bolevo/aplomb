// The room: a plain wall with an arch, a plain floor, a plant. It never turns: only the mat does.
import * as THREE from 'three';
import { clamp, mix, smooth } from './maths';
import { PALETTE as P, aplat, couleur, heure, uni } from './matiere';
import { SOL } from './ombres';

export const MUR = -1.9; // where the wall is, behind the mat
export const PLANTE = { l: 0.92, h: 1.02 }; // room taken by the plant with all its leaves (m)
export interface Decor {
  salle: THREE.Group; tapis: THREE.Group; plante: THREE.Group;
  /** The arch: middle, half width and height, in metres on the wall. */
  arche(x: number, w: number, h: number): void;
  feuilles(n: number): void;
  heure(h: number): void;
  liberer(): void;
}
/** The floor and the mat: one colour, and the shade of the body laid on it. `tourne`: cosine and sine of the turn of the mat. */
export const auSol = { uOmbre: { value: null as THREE.Texture | null }, uTourne: { value: new THREE.Vector2(1, 0) }, uPot: { value: new THREE.Vector2(9, 9) }, uPanier: { value: new THREE.Vector2(9, 9) } };
function sol(clair: string, ombre: string): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { ...auSol, uTeinte: heure.teinte, cA: { value: couleur(clair) }, cB: { value: couleur(ombre) } },
    vertexShader: 'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `uniform sampler2D uOmbre;uniform vec2 uTourne,uPot,uPanier;uniform vec3 uTeinte,cA,cB;varying vec3 vW;
void main(){
  vec2 q=vec2(vW.x*uTourne.x-vW.z*uTourne.y,vW.x*uTourne.y+vW.z*uTourne.x),a=abs(q)/${SOL.toFixed(2)};
  vec2 o=texture2D(uOmbre,vec2(q.x,-q.y)/${(SOL * 2).toFixed(2)}+.5).rg;float bord=1.-smoothstep(.86,.99,max(a.x,a.y)),l=mix(1.,o.r*o.g,bord);
  // the pot stands on the floor too
  vec2 p=vW.xz-uPot;float d=length(p),s=length(vec2(dot(p,vec2(.832,-.555)),max(0.,dot(p,vec2(-.555,-.832)))*.42));
  l*=1.-.55*(1.-smoothstep(.09,.20,d))-.40*(1.-smoothstep(.08,.17,s))*(1.-smoothstep(.15,.5,d))*step(.09,d);
  p=vW.xz-uPanier;d=length(p);s=length(vec2(dot(p,vec2(.832,-.555)),max(0.,dot(p,vec2(-.555,-.832)))*.55));
  l*=1.-.60*(1.-smoothstep(.20,.29,d))-.34*(1.-smoothstep(.20,.31,s))*(1.-smoothstep(.27,.62,d))*step(.20,d);
  vec3 c=mix(cB,cA,clamp(l,0.,1.));gl_FragColor=vec4(c*uTeinte,1.);
  #include <colorspace_fragment>
}` });
}

const mesh = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); return o; };

/** Leaves in the order they grow: angle from the vertical, length, turn; the plant is full from the first ones on. */
const FEUILLES: [number, number, number][] = Array.from({ length: 24 }, (_, i) => {
  const ring = i < 5 ? 0 : i < 13 ? 1 : 2, n = [5, 8, 11][ring], k = i - [0, 5, 13][ring], side = k % 2 ? 1 : -1;
  const spread = [0.62, 1.0, 1.34][ring] * (Math.ceil(k / 2) / Math.floor(n / 2)) * side + [0.05, -0.09, 0.04][ring];
  return [spread, [0.5, 0.66, 0.78][ring] * (1 - 0.3 * Math.abs(spread)) * (0.94 + 0.12 * ((i * 0.618) % 1)), side * (0.25 + 0.3 * ((i * 0.37) % 1))];
});
function feuille([lean, long, turn]: [number, number, number], back: number): THREE.BufferGeometry {
  const w = long * 0.21, s = new THREE.Shape();
  s.moveTo(0, 0); s.bezierCurveTo(w, long * 0.24, w * 0.9, long * 0.66, 0, long); s.bezierCurveTo(-w * 0.9, long * 0.66, -w, long * 0.24, 0, 0);
  const g = new THREE.ShapeGeometry(s, 10), p = g.attributes.position;
  for (let k = 0; k < p.count; k++) p.setZ(k, Math.abs(p.getX(k)) * 0.45 + p.getY(k) ** 2 * 0.22);
  g.applyMatrix4(new THREE.Matrix4().makeTranslation(lean * 0.05, 0.24, back).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, turn, -lean))));
  const flat = g.toNonIndexed(); flat.computeVertexNormals();
  return flat;
}
function ensemble(l: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const out = new THREE.BufferGeometry();
  for (const n of ['position', 'normal']) {
    const a = l.map((g) => g.attributes[n].array as Float32Array), all = new Float32Array(a.reduce((s, x) => s + x.length, 0));
    let at = 0; for (const x of a) { all.set(x, at); at += x.length; }
    out.setAttribute(n, new THREE.BufferAttribute(all, 3));
  }
  return out;
}

/** Light of the day, very light: warm early and late, a little cooler and softer at night. */
const JOUR: [number, [number, number, number]][] = [
  [0, [0.85, 0.88, 0.96]], [5, [0.86, 0.88, 0.96]], [7.5, [1, 0.95, 0.9]], [10, [1, 1, 1]], [16, [1, 1, 0.99]], [19, [1, 0.93, 0.85]], [21, [0.94, 0.9, 0.91]], [22.5, [0.87, 0.88, 0.95]], [24, [0.85, 0.88, 0.96]],
];

export function creerDecor(): Decor {
  const salle = new THREE.Group(), tapis = new THREE.Group();
  // painted first and behind everything: drawn without a graphics card, so large a wall sometimes came out in front, and hid all the rest
  const mur = mesh(new THREE.PlaneGeometry(60, 40), uni(P.mur), 0, 19, MUR); mur.renderOrder = -1; mur.material.depthWrite = false; salle.add(mur);
  const ton = uni(P.arche), voute = mesh(new THREE.CircleGeometry(1, 64, 0, Math.PI), ton, 0, 0, MUR + 0.01), pan = mesh(new THREE.PlaneGeometry(2, 1), ton, 0, 0, MUR + 0.01);
  salle.add(voute, pan, mesh(new THREE.BoxGeometry(60, 0.1, 0.03), uni(P.plinthe), 0, 0.03, MUR + 0.02));
  const floor = mesh(new THREE.PlaneGeometry(60, 24), sol(P.sol, P.solOmbre), 0, -0.012, MUR + 12); floor.rotation.x = -Math.PI / 2;
  salle.add(floor);
  const rainure = uni(P.rainure);
  for (let i = 0; i < 9; i++) { const l = mesh(new THREE.PlaneGeometry(60, 0.006), rainure, 0, -0.0112, MUR + 0.35 + i * 0.5); l.rotation.x = -Math.PI / 2; salle.add(l); }

  tapis.add(mesh(new THREE.BoxGeometry(1.95, 0.012, 0.68), sol(P.tapis, P.tapisOmbre), 0, -0.006, 0));
  const filet = uni(P.filet);
  for (const z of [-0.31, 0.31]) tapis.add(mesh(new THREE.BoxGeometry(1.95, 0.001, 0.01), filet, 0, 0.0002, z));

  const plante = new THREE.Group();
  plante.add(mesh(new THREE.CylinderGeometry(0.15, 0.11, 0.26, 32), aplat(P.pot, P.potOmbre), 0, 0.13, 0));
  const tons = [P.feuille, P.feuille2].map((c) => mesh(new THREE.BufferGeometry(), aplat(c, P.feuilleOmbre, { side: THREE.DoubleSide }), 0, 0, 0));
  plante.add(...tons); salle.add(plante);
  let count = -1;
  const feuilles = (n: number) => {
    // never bare: three young leaves wait for the first session
    n = clamp(Math.round(n), 0, 24); if (n === count) return; count = n;
    const l = FEUILLES.slice(0, Math.max(3, n)).map((f, i) => feuille(n < 3 && i >= n ? [f[0], f[1] * 0.55, f[2]] : f, -0.004 * i));
    tons.forEach((t, k) => { t.geometry.dispose(); t.geometry = ensemble(l.filter((_, i) => i % 2 === k)); });
  };
  feuilles(9);
  return {
    salle, tapis, plante, feuilles,
    arche(x, w, h) {
      voute.position.x = pan.position.x = x; voute.scale.set(w, w, 1); voute.position.y = h - w;
      pan.scale.set(w, Math.max(0.01, h - w), 1); pan.position.y = (h - w) / 2;
    },
    heure(h) {
      h = ((h % 24) + 24) % 24;
      let i = 0; while (i < JOUR.length - 2 && h >= JOUR[i + 1][0]) i++;
      const [a, ca] = JOUR[i], [b, cb] = JOUR[i + 1], k = smooth(a, b, h);
      heure.teinte.value.setRGB(mix(ca[0], cb[0], k), mix(ca[1], cb[1], k), mix(ca[2], cb[2], k));
    },
    liberer() {
      const mats = new Set<THREE.Material>();
      for (const root of [salle, tapis]) root.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.geometry.dispose();
          for (const m of Array.isArray(o.material) ? o.material : [o.material]) mats.add(m);
        }
      });
      for (const m of mats) m.dispose();
    },
  };
}
