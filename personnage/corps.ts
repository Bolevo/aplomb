// The mesh of the body, and the sample of its skin that finds the floor.
import S from './squelette.json';
import { poserPeau } from './peau';
import { type Contacts, poserContacts } from './solveur';

export interface Corps { positions: Float32Array; index: Uint16Array; normales: Int8Array; os: Uint8Array; poids: Uint8Array; zones: Uint8Array }

export function lireCorps(b: ArrayBuffer): Corps {
  const n = S.sommets, t = S.triangles;
  let o = 0;
  const take = (len: number) => { const s = o; o += len; return s; };
  const q = new Uint16Array(b, take(n * 6), n * 3), index = new Uint16Array(b, take(t * 6), t * 3);
  const normales = new Int8Array(b, take(n * 3), n * 3), os = new Uint8Array(b, take(n * 4), n * 4), poids = new Uint8Array(b, take(n * 4), n * 4), zones = new Uint8Array(b, take(n * 4), n * 4);
  const positions = new Float32Array(n * 3);
  for (let i = 0; i < n * 3; i++) positions[i] = S.bas[i % 3] + (q[i] / 65535) * (S.haut[i % 3] - S.bas[i % 3]);
  const corps = { positions, index, normales, os, poids, zones };
  poserContacts(Object.entries(S.contacts as Record<string, number[]>).map(([part, l]) => echantillon(corps, part, l)));
  poserPeau(Object.entries(S.peau as Record<string, number[]>).map(([part, l]) => ({ ...echantillon(corps, part, l), n: Float32Array.from({ length: l.length * 3 }, (_, i) => normales[l[(i / 3) | 0] * 3 + (i % 3)] / 127) })));
  return corps;
}

export function echantillon(c: Corps, part: string, l: ArrayLike<number>): Contacts {
  const p = new Float32Array(l.length * 3), b = new Uint8Array(l.length * 4), w = new Float32Array(l.length * 4);
  for (let i = 0; i < l.length; i++) {
    let sum = 0;
    for (let j = 0; j < 3; j++) p[i * 3 + j] = c.positions[l[i] * 3 + j];
    for (let j = 0; j < 4; j++) { b[i * 4 + j] = c.os[l[i] * 4 + j]; sum += w[i * 4 + j] = c.poids[l[i] * 4 + j]; }
    for (let j = 0; j < 4; j++) w[i * 4 + j] /= sum || 1;
  }
  return { part, p, b, w };
}
