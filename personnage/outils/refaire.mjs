// Rebuilds the models from their sources (Python with outils/requirements.txt) and says what changed.
//   node personnage/outils/refaire.mjs             compares only: are corps.bin, squelette.json, choirzy.bin those of the sources?
//   node personnage/outils/refaire.mjs --ecrire    puts the new ones in place, then checks the movements against them
// Another Python: PYTHON=path/to/python
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const ici = dirname(fileURLToPath(import.meta.url)), la = resolve(ici, '..'), tmp = mkdtempSync(join(tmpdir(), 'aplomb-')), ecrire = process.argv.includes('--ecrire');
const lancer = (c, a, o = {}) => spawnSync(c, a, { stdio: 'inherit', cwd: resolve(la, '..'), ...o }).status === 0;
/** Another machine rounds the last digit otherwise, and may cut a flat shape of the dog into other triangles: that is the same model. What differs beyond that, or '' . */
function ecart(f, a, b) {
  const nombres = (x) => (typeof x === 'number' ? [x] : typeof x === 'object' ? Object.values(x).flatMap(nombres) : []), forme = (x) => JSON.stringify(x, (_, v) => (typeof v === 'number' ? 0 : v));
  if (f.endsWith('.json')) {
    const [x, y] = [a, b].map((t) => JSON.parse(t)); if (forme(x) !== forme(y)) return 'other names or other counts';
    const m = nombres(y), d = Math.max(...nombres(x).map((v, i) => Math.abs(v - m[i]))); return d > 2e-5 ? `a number differs by ${d}` : '';
  }
  if (a.length !== b.length) return 'other counts of points or triangles';
  const S = JSON.parse(readFileSync(join(la, 'squelette.json'))), n = a.readUInt32LE(0), t = a.readUInt32LE(4);
  if (f === 'choirzy.bin' && (b.readUInt32LE(0) !== n || b.readUInt32LE(4) !== t)) return 'other counts of points or triangles';
  // name, how many values, their size in bytes, by how much they may differ (null: not compared)
  const parties = f === 'corps.bin'
    ? [['position', S.sommets * 3, 2, 1], ['triangle', S.triangles * 3, 2, 0], ['normal', S.sommets * 3, -1, 1], ['bone', S.sommets * 4, 1, 0], ['weight', S.sommets * 4, 1, 1], ['zone', S.sommets * 4, 1, 1]]
    : [['count', 2, 4, 0], ['measure', 15, 0, 1e-5], ['position', n * 4, 2, 1], ['colour', n * 4, 1, 1], ['matter', n * 2, 1, 0], ['triangle', t * 3, 2, null]];
  let o = 0;
  for (const [nom, k, taille, tolere] of parties) {
    const lire = (x, i) => (taille === 0 ? x.readFloatLE(o + i * 4) : taille === -1 ? x.readInt8(o + i) : x.readUIntLE(o + i * taille, taille)); let pire = 0;
    if (tolere !== null) for (let i = 0; i < k; i++) pire = Math.max(pire, Math.abs(lire(a, i) - lire(b, i)));
    if (pire > tolere) return `a ${nom} differs by ${pire}`;
    o += k * (Math.abs(taille) || 4);
  }
  return o === a.length ? '' : `${a.length - o} bytes that this tool does not know`;
}
let autres = 0;
try {
  const py = process.env.PYTHON ?? (spawnSync('python', ['--version'], { stdio: 'ignore' }).status === 0 ? 'python' : 'python3');
  for (const m of ['corps', 'chien']) if (!lancer(py, [join(ici, m, 'modeler.py'), tmp])) throw new Error(`${m}/modeler.py failed: nothing was changed`);
  for (const f of ['corps.bin', 'squelette.json', 'choirzy.bin']) {
    const a = readFileSync(join(la, f)), b = readFileSync(join(tmp, f)), e = a.equals(b) ? '' : ecart(f, a, b), meme = !e; if (!meme) autres++;
    console.log(meme ? `${f}: same as the sources${a.equals(b) ? '' : ' (but for the rounding of this machine)'}` : `${f}: ${ecrire ? 'replaced' : 'NOT the one of the sources'} (${e})`);
    if (!meme && ecrire) copyFileSync(join(tmp, f), join(la, f));
  }
} finally { rmSync(tmp, { recursive: true, force: true }); }
// the volumes of chair.ts are measured on the mesh: a new body can touch itself or float
if (ecrire && autres && !lancer(process.execPath, [resolve(la, '../node_modules/vitest/vitest.mjs'), 'run', 'personnage'])) process.exit(1);
process.exit(!ecrire && autres ? 1 : 0);
