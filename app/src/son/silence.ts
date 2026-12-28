/** A WAV file of `secs` seconds of silence (8 kHz, 16-bit mono). Media sessions are only given to
 *  media longer than a few seconds. */
export function silentWav(secs = 10): Blob {
  const sr = 8000;
  const n = sr * secs * 2;
  const b = new ArrayBuffer(44 + n);
  const v = new DataView(b);
  const str = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF');
  v.setUint32(4, 36 + n, true);
  str(8, 'WAVEfmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); // PCM
  v.setUint16(22, 1, true); // mono
  v.setUint32(24, sr, true);
  v.setUint32(28, sr * 2, true); // bytes per second
  v.setUint16(32, 2, true); // block align
  v.setUint16(34, 16, true); // bits
  str(36, 'data');
  v.setUint32(40, n, true);
  return new Blob([b], { type: 'audio/wav' });
}
