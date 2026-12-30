// Small vector and quaternion helpers on plain arrays: no dependency, so the poses can be solved and
// checked without a browser.
export type V3 = [number, number, number];
export type Q = [number, number, number, number]; // x, y, z, w

export const RAD = Math.PI / 180;
export const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
export const smooth = (a: number, b: number, x: number) => { if (a === b) return x < a ? 0 : 1; const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
export const mad = (a: V3, b: V3, k: number): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a: V3) => Math.hypot(a[0], a[1], a[2]);
export const unit = (a: V3): V3 => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const lerp3 = (a: V3, b: V3, k: number): V3 => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
/** The part of `a` perpendicular to the unit vector `n`, normalised. */
export const perp = (a: V3, n: V3): V3 => unit(mad(a, n, -dot(a, n)));

export const Q1: Q = [0, 0, 0, 1];
export const qmul = (a: Q, b: Q): Q => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
];
export const qinv = (a: Q): Q => [-a[0], -a[1], -a[2], a[3]];
export const qnorm = (a: Q): Q => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l, a[3] / l]; };
/** Rotation of `rad` around the unit axis `n`. */
export const qaxis = (n: V3, rad: number): Q => { const s = Math.sin(rad / 2); return [n[0] * s, n[1] * s, n[2] * s, Math.cos(rad / 2)]; };
export const rot = (q: Q, v: V3): V3 => {
  const [x, y, z, w] = q, tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]);
  return [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx];
};
export const slerp = (a: Q, b: Q, k: number): Q => {
  let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], s = 1;
  if (d < 0) { d = -d; s = -1; }
  let ka = 1 - k, kb = k * s;
  if (d < 0.9995) { const t = Math.acos(d), i = 1 / Math.sin(t); ka = Math.sin((1 - k) * t) * i; kb = Math.sin(k * t) * i * s; }
  return qnorm([a[0] * ka + b[0] * kb, a[1] * ka + b[1] * kb, a[2] * ka + b[2] * kb, a[3] * ka + b[3] * kb]);
};
/** Shortest rotation taking the unit vector `a` to the unit vector `b`. */
export const qfromto = (a: V3, b: V3): Q => {
  const d = dot(a, b);
  if (d < -0.99999) return qaxis(unit(cross(a, Math.abs(a[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0])), Math.PI);
  const c = cross(a, b);
  return qnorm([c[0], c[1], c[2], 1 + d]);
};
/** Rotation whose columns are the orthonormal axes x, y, z. */
export const qbasis = (x: V3, y: V3, z: V3): Q => {
  const t = x[0] + y[1] + z[2];
  if (t > 0) { const s = Math.sqrt(t + 1) * 2; return [(y[2] - z[1]) / s, (z[0] - x[2]) / s, (x[1] - y[0]) / s, s / 4]; }
  if (x[0] > y[1] && x[0] > z[2]) { const s = Math.sqrt(1 + x[0] - y[1] - z[2]) * 2; return [s / 4, (y[0] + x[1]) / s, (z[0] + x[2]) / s, (y[2] - z[1]) / s]; }
  if (y[1] > z[2]) { const s = Math.sqrt(1 + y[1] - x[0] - z[2]) * 2; return [(y[0] + x[1]) / s, s / 4, (z[1] + y[2]) / s, (z[0] - x[2]) / s]; }
  const s = Math.sqrt(1 + z[2] - x[0] - y[1]) * 2; return [(z[0] + x[2]) / s, (z[1] + y[2]) / s, s / 4, (x[1] - y[0]) / s];
};
/** Frame carried by a bone: `a` along the bone, `n` its approximate normal. */
export const qframe = (a: V3, n: V3): Q => { const x = unit(a), z = perp(n, x); return qbasis(x, cross(z, x), z); };
/** Rotation taking the frame (a0, n0) to (a1, n1). */
export const qmap = (a0: V3, n0: V3, a1: V3, n1: V3): Q => qmul(qframe(a1, n1), qinv(qframe(a0, n0)));
/** The part of the rotation `q` that turns around the unit axis `n`. */
export const qtwist = (q: Q, n: V3): Q => { const d = q[0] * n[0] + q[1] * n[1] + q[2] * n[2], r = qnorm([n[0] * d, n[1] * d, n[2] * d, q[3]]); return r[3] < 0 ? [-r[0], -r[1], -r[2], -r[3]] : r; };
