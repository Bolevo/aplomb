// Pictures of the dog alone (the dev page must be running): node personnage/outils/chien/voir.mjs <out.jpg> [w] [h] [turn,eye[,second,asleep,width,y,x]] …
import { writeFileSync } from 'node:fs';
import { ouvrir } from '../navigateur.mjs';
const [out, w = '480', h = '400', ...vues] = process.argv.slice(2);
const b = await ouvrir();
try {
  const p = await b.newPage({ viewport: { width: 800, height: 600 } });
  p.on('console', (m) => { if (/error|warning/.test(m.type()) && !/404/.test(m.text())) console.log(m.type(), m.text().slice(0, 900)); }); p.on('pageerror', (e) => console.log('pageerror', e.message));
  await p.goto('http://localhost:5199/?test'); await p.waitForFunction(() => document.title === 'pret', null, { timeout: 30000 });
  const l = (vues.length ? vues : ['0,10', '-35,10', '35,10', '0,35', '180,15', '90,10']).map((v) => { const [tour, oeil, t = 1, dort = 0, large, y, x] = v.split(',').map(Number); return { tour, oeil, t, dort, large, y, x }; });
  const url = await p.evaluate(([l, w, h]) => window.chien(l, w, h, 3), [l, +w, +h]);
  writeFileSync(out, Buffer.from(url.split(',')[1], 'base64'));
} finally {
  await b.close();
}
