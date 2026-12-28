import { expect, it } from 'vitest';
import { mesureFinesse } from '../src/ui/finesse';

/** Images drawn on a device where one takes `ms(k)`. */
const essai = (ms: (k: number) => number, n = 600) => {
  const vus = [1];
  const m = mesureFinesse((k) => vus.push(k));
  for (let i = 0; i < n; i++) m(ms(vus[vus.length - 1]));
  return vus;
};
it('leaves a smooth picture alone', () => {
  expect(essai(() => 16.7)).toEqual([1]);
  expect(essai(() => 11.1)).toEqual([1]);
  expect(essai(() => 20)).toEqual([1]); // a television of 50 Hz
});
/** A screen of 60 Hz shows an image at one of its turns, or at the next. */
const a60Hz = (parSeconde: number) => {
  let reste = 0;
  return () => {
    reste += 60 / parSeconde - 1;
    if (reste < 1) return 16.7;
    reste--;
    return 33.3;
  };
};
it('sees the images missed one time out of two or three', () => {
  const saccade = (n: number) => {
    const ecart = a60Hz(n);
    return essai((k) => (k === 1 ? ecart() : 16.7));
  };
  expect(saccade(55)).toEqual([1]);
  expect(saccade(42)).toEqual([1, 0.75]);
  expect(saccade(35)).toEqual([1, 0.75]);
});
it('forgives an accident', () => {
  let i = 0;
  expect(essai(() => (++i % 30 ? 16.7 : 250))).toEqual([1]);
});
it('lowers it only as much as needed', () => {
  expect(essai((k) => 33 * k * k)).toEqual([1, 0.75]);
  expect(essai((k) => 70 * k * k)).toEqual([1, 0.75, 0.5]);
});
it('brings it back when pixels are not what is slow', () => {
  expect(essai(() => 33.3)).toEqual([1, 0.75, 1]);
});
it('does not take a page coming back for a slow image', () => {
  const vus: number[] = [];
  const m = mesureFinesse((k) => vus.push(k));
  for (let i = 0; i < 300; i++) m(i % 2 ? 900 : 16);
  expect(vus).toEqual([]);
});
