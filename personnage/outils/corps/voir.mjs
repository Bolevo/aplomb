// Pictures of the head, or of a bone (foot.R, wrist.L…) (the dev page must be running): node personnage/outils/corps/voir.mjs <out.jpg> [w] [h] [exercise[:phase][+bone]@turn,eye[,eyelids,width]] …
// or the head in motion, seen as in the app: <exercise>=<images per phase>, <from>><to>=<images>, both with [@turn,eye[,eyelids,width]]; --cols=8
import { writeFileSync } from 'node:fs';
import { ouvrir } from '../navigateur.mjs';
const args = process.argv.slice(2), cols = +(args.find((a) => a.startsWith('--cols='))?.slice(7) ?? 4), [out, w = '420', h = '460', ...vues] = args.filter((a) => !a.startsWith('--'));
const b = await ouvrir();
try {
  const p = await b.newPage({ viewport: { width: 800, height: 600 } });
  p.on('console', (m) => { if (/error|warning/.test(m.type()) && !/404/.test(m.text())) console.log(m.type(), m.text().slice(0, 900)); }); p.on('pageerror', (e) => console.log('pageerror', e.message));
  await p.goto('http://localhost:5199/?test'); await p.waitForFunction(() => document.title === 'pret', null, { timeout: 30000 });
  const l = (vues.length ? vues : ['accueil@0,5', 'accueil@-35,5', 'accueil@90,5', 'accueil@180,5']).flatMap((v) => {
    const suite = /^([a-z0-9-]+)(?:>([a-z0-9-]+))?=(\d+)(?:@(.*))?$/.exec(v);
    if (suite) {
      const [, ex, vers, n, r = '0,0'] = suite, [tour, oeil, yeux = 0.1, large = 0.6] = r.split(',').map(Number), base = { ex, phase: 0, tour, oeil, yeux, large };
      return vers ? Array.from({ length: +n }, (_, i) => ({ ...base, vers, k: i / (n - 1), nom: `${ex} > ${vers} ${(i / (n - 1)).toFixed(2)}` })) : [{ ...base, tout: +n }];
    }
    const [, ex, phase = 0, os, r] = /^([a-z0-9-]+)(?::(\d+))?(?:\+([\w.]+))?@(.*)$/.exec(v), [tour, oeil, yeux = 0.1, large = 0.4] = r.split(',').map(Number); return { ex, phase: +phase, tour, oeil, yeux, large, ...(os && { os, nom: v }) }; });
  const url = await p.evaluate(([l, w, h, cols]) => window.tete(l.flatMap((v) => (v.tout ? Array.from({ length: window.scene.phases(v.ex) * v.tout }, (_, i) => ({ ...v, phase: Math.floor(i / v.tout), avance: ((i % v.tout) + 1) / v.tout, nom: `${v.ex} ${Math.floor(i / v.tout)}:${(((i % v.tout) + 1) / v.tout).toFixed(2)}` })) : [v])), w, h, cols), [l, +w, +h, cols]);
  writeFileSync(out, Buffer.from(url.split(',')[1], 'base64'));
} finally {
  await b.close();
}
