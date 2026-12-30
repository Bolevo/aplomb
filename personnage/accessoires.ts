// What she holds or lies on: weights, an elastic band, a cushion.
import * as THREE from 'three';
import { type V3, add, cross, len, mad, mix, mul, perp, rot, smooth, sub, unit } from './maths';
import { aplat, PALETTE as P } from './matiere';
import type { Accessoire } from './mouvement';
import type { Cote } from './pose';
import { type Etat, NOMS, prise } from './solveur';

const ix = (n: string) => NOMS.indexOf(n), S = { G: '.L', D: '.R' } as const;
/** Named places a band goes through. */
function lieu(E: Etat, n: string): V3[] {
  const c = n.slice(-1) as Cote;
  if (n.startsWith('main')) return [prise(E, c).p];
  if (n === 'pieds') return [...lieu(E, 'piedG'), ...lieu(E, 'piedD')];
  if (n.startsWith('pied')) { // under the arch of the foot
    const f = ix('foot' + S[c]), t = ix('toes' + S[c]);
    return [add(mul(add(E.p[f], E.p[t]), 0.5), rot(E.q[f], [0, -0.055, 0.01]))];
  }
  // behind the thigh
  const h = ix('upperleg02' + S[c]);
  return [add(E.p[h], rot(E.q[h], [0, -0.2, -0.085]))];
}

type Entre = Extract<Accessoire, { entre: string[] }>;
/** Where a band goes through. Kept in both hands from one exercise to the next, what is between them slides from its first place to the second. */
function tendu(E: Etat, a: Entre, b: Entre, s: number): V3[] {
  const A = a.entre.flatMap((n) => lieu(E, n)); if (a.entre.join() === b.entre.join()) return A;
  const B = b.entre.flatMap((n) => lieu(E, n)), g = A[0], d = A[A.length - 1], n = Math.max(A.length, B.length) - 2;
  const milieu = (P: V3[], i: number): V3 => (P.length > 2 ? P[1 + Math.min(P.length - 3, i)] : add(mul(g, 1 - (i + 1) / (n + 1)), mul(d, (i + 1) / (n + 1))));
  return [g, ...Array.from({ length: n }, (_, i): V3 => mad(milieu(A, i), sub(milieu(B, i), milieu(A, i)), s)), d];
}

/** A thing as it is shown: `k` how present it is, 0..1; on the way between two exercises that share it, `vers` is how the second one holds it and `s` how far we are. */
export interface Tenu { a: Accessoire; k: number; vers?: Accessoire; s?: number }
const deuxMains = (a: Entre) => a.entre[0] === 'mainG' && a.entre[a.entre.length - 1] === 'mainD';
/** The same thing, that she keeps from one exercise to the next. */
function memes(a: Accessoire, b: Accessoire): boolean {
  if (a.quoi === 'poids' && b.quoi === 'poids') return a.mains === b.mains || (a.mains.length > 1 && b.mains.length > 1); // not from one hand to the other
  if (a.quoi === 'coussin' && b.quoi === 'coussin') return a.sens === b.sens && a.long === b.long && a.rayon === b.rayon && a.plat === b.plat && len(sub(a.en, b.en)) < 0.1;
  if ('entre' in a && 'entre' in b) return a.entre.join() === b.entre.join() || (deuxMains(a) && deuxMains(b));
  return 'autour' in a && 'autour' in b && a.autour === b.autour;
}
/** What she has on the way from one exercise to the next, at `x` (0..1). What both have in common stays with her; what is held is put
 *  down only while her hands are on the floor (`mains`: how free they are, 0..1). The rest is put down first, or taken last. */
export function enRoute(A: Accessoire[], B: Accessoire[], x: number, mains: number): Tenu[] {
  const reste = [...B], l: Tenu[] = [];
  for (const a of A) {
    const i = reste.findIndex((b) => memes(a, b));
    if (i < 0) l.push({ a, k: 1 - smooth(0, 0.14, x) }); else l.push({ a, vers: reste.splice(i, 1)[0], s: smooth(0.1, 0.9, x), k: a.quoi === 'poids' || 'entre' in a ? mains : 1 });
  }
  return [...l, ...reste.map((a) => ({ a, k: smooth(0.84, 0.98, x) }))].filter((t) => t.k > 0.01);
}
/** How much of a weight the left and the right hand hold on the way: the arms make room for it beside the body. At both ends, the hands are where the exercise puts them. */
export function charge(l: Tenu[], x: number): [number, number] {
  const r: [number, number] = [0, 0], k0 = smooth(0, 0.2, x) * smooth(0, 0.2, 1 - x);
  for (const { a, k, vers = a } of l) if (a.quoi === 'poids' && vers.quoi === 'poids') {
    const un = a.mains === 'un' || vers.mains === 'un'; if (un && a.mains === vers.mains) continue; // between both hands
    if (!un && a.mains !== 'D') r[0] = k * k0; if (a.mains !== 'G') r[1] = k * k0;
  }
  return r;
}

export interface Accessoires {
  groupe: THREE.Group;
  /** Shows these things on the body as it is now; `x`: how far she is on the way from one exercise to the next. */
  montrer(l: Tenu[], E: Etat, x?: number): void;
  /** The round pieces that give shade, for what is shown now: from, to, thickness. */
  ombres: [V3, V3, number][];
  liberer(): void;
}
const BANDE = 40;
export function creerAccessoires(): Accessoires {
  const groupe = new THREE.Group(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), w = new THREE.Vector3();
  const add3 = (g: THREE.BufferGeometry, m: THREE.Material) => { const o = new THREE.Mesh(g, m); o.visible = false; o.frustumCulled = false; groupe.add(o); return o; };
  const fer = aplat(P.poids, P.poidsOmbre), latex = aplat(P.elastique, P.elastiqueOmbre, { side: THREE.DoubleSide }), tissu = aplat(P.coussin, P.coussinOmbre);
  const profil = [[0, -0.098], [0.031, -0.098], [0.036, -0.092], [0.036, -0.056], [0.031, -0.05], [0.0125, -0.048], [0.0125, 0.048], [0.031, 0.05], [0.036, 0.056], [0.036, 0.092], [0.031, 0.098], [0, 0.098]].map(([x, y]) => new THREE.Vector2(x, y));
  const poids = [0, 1].map(() => add3(new THREE.LatheGeometry(profil, 24), fer));
  const brins = Array.from({ length: 5 }, () => add3(new THREE.CylinderGeometry(0.009, 0.009, 1, 10), latex));
  const anneau = new THREE.BufferGeometry(), at = new THREE.BufferAttribute(new Float32Array((BANDE + 1) * 6), 3), no = new THREE.BufferAttribute(new Float32Array((BANDE + 1) * 6), 3);
  anneau.setAttribute('position', at); anneau.setAttribute('normal', no);
  anneau.setIndex(Array.from({ length: BANDE }, (_, i) => [2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 2, 2 * i + 1, 2 * i + 3]).flat());
  const boucle = add3(anneau, latex);
  const coussin = add3(new THREE.CapsuleGeometry(1, 1, 8, 32), tissu), forme = { r: 0, l: 0 };

  const ombres: [V3, V3, number][] = [];
  const tenir = (o: THREE.Object3D, p: V3, axe: V3, k: number) => { ombres.push([mad(p, axe, -0.06), mad(p, axe, 0.06), 0.034 * k]); o.visible = k > 0.01; o.position.fromArray(p); o.quaternion.setFromUnitVectors(up, v.fromArray(axe)); o.scale.setScalar(Math.max(0.01, k)); };
  return {
    groupe, ombres,
    montrer(l, E, x = 0) {
      for (const o of groupe.children) o.visible = false;
      ombres.length = 0;
      let np = 0, nb = 0;
      for (const { a, k, vers = a, s = 0 } of l) {
        if (a.quoi === 'poids' && vers.quoi === 'poids') {
          const g = prise(E, 'G'), d = prise(E, 'D');
          if (a.mains === 'un' || vers.mains === 'un') { // one weight between both hands; when they part, it stays in the right one
            const loin = vers === a ? 0 : smooth(0.05, 0.16, len(sub(g.p, d.p)));
            tenir(poids[np++], mad(mul(add(g.p, d.p), 0.5), sub(d.p, g.p), 0.5 * loin), unit(add(mul(unit(add(g.doigts, d.doigts)), 1 - loin), mul(d.axe, loin))), k);
            if (a.mains !== vers.mains) tenir(poids[np++], g.p, g.axe, k * (a.mains === 'un' ? smooth(0.84, 0.98, x) : 1 - smooth(0, 0.14, x))); // the other is taken, or put down
          } else for (const [c, h] of [['G', g], ['D', d]] as const) if (a.mains === 'deux' || a.mains === c) tenir(poids[np++], h.p, h.axe, k);
        } else if (a.quoi === 'coussin' && vers.quoi === 'coussin') {
          const en = a.en.map((v, i) => mix(v, vers.en[i], s));
          if (forme.r !== a.rayon || forme.l !== a.long) { coussin.geometry.dispose(); coussin.geometry = new THREE.CapsuleGeometry(a.rayon, Math.max(0.01, a.long - 2 * a.rayon), 10, 36); forme.r = a.rayon; forme.l = a.long; }
          const flat = a.plat ?? 1, long = a.sens === 'long', r = a.rayon * flat, d = a.long / 2 - r; // flattened: two rolls side by side
          for (const c of flat < 1 ? [r - a.rayon, a.rayon - r] : [0]) { const y = en[1] - (1 - k) * a.rayon, bout = (s: number): V3 => (long ? [en[0] + s * d, y, en[2] + c] : [en[0] + c, y, en[2] + s * d]); ombres.push([bout(-1), bout(1), r * k]); }
          coussin.visible = true; coussin.position.set(en[0], en[1] - (1 - k) * a.rayon, en[2]);
          coussin.rotation.set(a.sens === 'travers' ? Math.PI / 2 : 0, 0, a.sens === 'long' ? Math.PI / 2 : 0);
          // flattened along the vertical, whichever way it lies
          coussin.scale.set(a.sens === 'long' ? flat * k : k, k, a.sens === 'long' ? k : flat * k);
        } else if ('autour' in a) {
          const b = a.autour === 'genoux' ? 'upperleg02' : 'lowerleg01', dn = a.autour === 'genoux' ? 0.24 : 0.33, r = (a.autour === 'genoux' ? 0.068 : 0.046) * (2 - k);
          const c = (['L', 'R'] as const).map((s) => { const i = ix(`${b}.${s}`); return add(E.p[i], rot(E.q[i], [0, -dn, a.autour === 'genoux' ? 0.008 : -0.008])); });
          const axe = unit(add(rot(E.q[ix(b + '.L')], [0, 1, 0]), rot(E.q[ix(b + '.R')], [0, 1, 0]))), x = perp(unit(sub(c[1], c[0])), axe), y = cross(axe, x);
          for (let i = 0; i <= BANDE; i++) {
            const t = (i / BANDE) * 2 * Math.PI, right = Math.cos(t) >= 0, n = add(mul(x, Math.cos(t)), mul(y, Math.sin(t))), p = mad(c[right ? 1 : 0], n, r);
            for (const e of [0, 1]) { const q = mad(p, axe, (e - 0.5) * 0.045); at.setXYZ(2 * i + e, q[0], q[1], q[2]); no.setXYZ(2 * i + e, n[0], n[1], n[2]); }
          }
          at.needsUpdate = no.needsUpdate = true; boucle.visible = true;
        } else if ('entre' in a && 'entre' in vers) {
          const pts = tendu(E, a, vers, s);
          for (let i = 0; i + 1 < pts.length && nb < brins.length; i++) {
            const o = brins[nb++]; v.fromArray(pts[i]); w.fromArray(pts[i + 1]);
            o.visible = true; o.position.copy(v).add(w).multiplyScalar(0.5); const d = w.sub(v).length();
            o.quaternion.setFromUnitVectors(up, w.normalize()); o.scale.set(k, d * k, k);
          }
        }
      }
    },
    liberer() {
      const mats = new Set<THREE.Material>();
      for (const o of groupe.children) {
        if (o instanceof THREE.Mesh) {
          o.geometry.dispose();
          for (const m of Array.isArray(o.material) ? o.material : [o.material]) mats.add(m);
        }
      }
      for (const m of mats) m.dispose();
    },
  };
}
