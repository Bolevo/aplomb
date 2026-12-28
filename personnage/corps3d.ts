// The body as the 3D library wants it: one skinned mesh, whose bones follow the solver.
import * as THREE from 'three';
import type { Corps } from './corps';
import { corpsPeint } from './matiere';
import { type Etat, N } from './solveur';
import S from './squelette.json';

export function habit(corps: Corps) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(corps.positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(corps.normales, 3, true));
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(corps.os, 4));
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(corps.poids, 4, true));
  geo.setAttribute('tag', new THREE.BufferAttribute(corps.zones, 4, true));
  geo.setIndex(new THREE.BufferAttribute(corps.index, 1));
  const bones = S.noms.map(() => { const b = new THREE.Bone(); b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false; return b; });
  const sk = new THREE.Skeleton(bones, S.tete.map(([x, y, z]) => new THREE.Matrix4().makeTranslation(-x, -y, -z)));
  const mesh = new THREE.SkinnedMesh(geo, corpsPeint());
  mesh.bindMode = THREE.DetachedBindMode; mesh.bind(sk, new THREE.Matrix4());
  mesh.frustumCulled = false;
  const pos = new THREE.Vector3(), quat = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
  /** Puts the bones where the solver found them. */
  const placer = (E: Etat) => { for (let i = 0; i < N; i++) bones[i].matrixWorld.compose(pos.fromArray(E.p[i]), quat.fromArray(E.q[i]), one); };
  return { corps: mesh, geo, bones, sk, placer };
}
