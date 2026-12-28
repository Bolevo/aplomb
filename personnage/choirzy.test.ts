import { expect, it } from 'vitest';
import { vie } from './choirzy';

const T = 1800, IPS = 30, VERS = -0.85, AXE = -0.2; // half an hour, she is on his left
it('Choirzy stays quiet: no jump, slow gestures, few changes', () => {
  let a = vie(0, 0, VERS, AXE), bas = 0, dodo = 0, elle = 0, leves = 0; const n = T * IPS;
  for (let i = 1; i <= n; i++) {
    const b = vie(i / IPS, 0, VERS, AXE), v = (k: 'lacet' | 'tangage' | 'roulis' | 'dy' | 'pose') => Math.abs(b[k] - a[k]) * IPS;
    expect(v('lacet') + v('tangage') + v('roulis'), `turn of the head at ${(i / IPS).toFixed(2)} s, rad/s`).toBeLessThan(0.95);
    expect(v('dy'), `drop of the head at ${(i / IPS).toFixed(2)} s, m/s`).toBeLessThan(0.05);
    if ((a.pose < 0.5) !== (b.pose < 0.5)) leves++;
    if (b.pose > 0.5) bas++; if (b.paupiere > 0.95) dodo++; if (b.elle > 0.5) elle++;
    a = b;
  }
  expect(leves / (T / 60), 'times he lies down or gets up, per minute').toBeLessThan(0.8);
  expect(elle / n, 'share of the time he looks at her').toBeGreaterThan(0.08); expect(elle / n).toBeLessThan(0.3);
  expect(bas / n, 'share of the time with his head down').toBeGreaterThan(0.35); expect(bas / n).toBeLessThan(0.65);
  expect(dodo / n, 'share of the time asleep').toBeGreaterThan(0.12); expect(dodo / n).toBeLessThan(0.35);
});
it('he sleeps with his head down while she rests, and the same second always gives the same picture', () => {
  for (const t of [0, 12.3, 400, 1234.5]) { const x = vie(t, 1, VERS, AXE); expect(x.pose).toBe(1); expect(x.paupiere).toBe(1); expect(vie(t, 0, VERS, AXE)).toEqual(vie(t, 0, VERS, AXE)); }
});
