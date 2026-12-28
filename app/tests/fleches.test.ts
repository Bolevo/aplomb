import { describe, expect, it } from 'vitest';
import { voisin } from '../src/ui/fleches';

const boite = (left: number, top: number, w = 10, h = 10) => ({ left, top, right: left + w, bottom: top + h });

describe('the arrows', () => {
  //  0 1
  //  2   (wide)
  //  3 4
  const l = [boite(0, 0), boite(20, 0), boite(0, 20, 30), boite(0, 40), boite(20, 40)];
  const de = (i: number, sens: Parameters<typeof voisin>[2]) => {
    const autres = l.map((b, k) => ({ b, k })).filter((x) => x.k !== i);
    return autres[voisin(l[i], autres.map((x) => x.b), sens)]?.k ?? -1;
  };
  it('go to the next one that way', () => {
    expect([de(0, 'ArrowRight'), de(1, 'ArrowLeft'), de(0, 'ArrowDown'), de(2, 'ArrowUp')]).toEqual([1, 0, 2, 0]);
    expect([de(3, 'ArrowUp'), de(4, 'ArrowUp'), de(4, 'ArrowLeft')]).toEqual([2, 2, 3]);
  });
  it('stay where nothing is that way', () => {
    expect([de(0, 'ArrowUp'), de(0, 'ArrowLeft'), de(4, 'ArrowDown'), de(4, 'ArrowRight')]).toEqual([-1, -1, -1, -1]);
  });
  it('prefer what is straight ahead to what is nearer but aside', () => {
    expect(voisin(boite(0, 0), [boite(40, 12), boite(0, 60)], 'ArrowDown')).toBe(1);
  });
});
