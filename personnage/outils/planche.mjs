// Contact sheet of the movements, for a look at every pose at once (the dev page must be running).
//   node personnage/outils/planche.mjs <out.jpg> <ex[:cote][@tour[,oeil]][+avec] | from[:cote][+avec]>to[:cote][+avec][@start-end, in seconds] …> [--n=2] [--l=320] [--h=240] [--cols=4]
import { writeFileSync } from 'node:fs';
import { ouvrir } from './navigateur.mjs';
const [out, ...rest] = process.argv.slice(2), o = Object.fromEntries(rest.filter((a) => a.startsWith('--')).map((a) => a.slice(2).split('=')));
const b = await ouvrir();
try {
  const p = await b.newPage({ viewport: { width: 800, height: 600 } });
  p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log(m.type(), m.text().slice(0, 600)); });
  p.on('pageerror', (e) => console.log('pageerror', e.message));
  await p.goto('http://localhost:5199/?test');
  await p.waitForFunction(() => document.title === 'pret', null, { timeout: 30000 });
  const url = await p.evaluate(async ({ items, n, l, h, cols, m, yeux }) => {
    const list = [];
    for (const it of items) {
      if (it.includes('>')) { // the way from one exercise to the next
        const [, voie, t0, t1] = /^([^@]+)(?:@([\d.]+)-([\d.]+))?$/.exec(it), [a, b] = voie.split('>').map((s) => { const [e, avec] = s.split('+'), [ex, cote] = e.split(':'); return { ex, cote, avec: avec ? [avec] : undefined }; });
        const de = { ...a, phase: window.scene.phases(a.ex) - 1, avance: 1 }, vers = { ...b, phase: 0, avance: 0 };
        const S = window.scene.dureePlacement(de, vers), d = +(t0 ?? 0) / S, f = +(t1 ?? S) / S;
        for (let i = 0; i <= n; i++) { const k = Math.min(1, d + ((f - d) * i) / n); list.push({ ...vers, de, k, nom: `${voie} ${(k * S).toFixed(2)} s` }); }
        continue;
      }
      const un = /^([a-z0-9-]+)\/([a-z-]+|\d+)\/([\d.]+)(?:@(-?\d+)(?:,(-?\d+))?)?$/.exec(it); // one moment
      if (un) { list.push({ ex: un[1], phase: /^\d/.test(un[2]) ? +un[2] : window.nomsPhases(un[1]).indexOf(un[2]), avance: +un[3], tour: +(un[4] || 0), oeil: +(un[5] || 0), nom: it }); continue; }
      const [, ex, cote, tour, oeil, avec] = /^([a-z0-9-]+)(?::([GD]))?(?:@(-?\d+)(?:,(-?\d+))?)?(?:\+(\w+))?$/.exec(it);
      const ph = window.scene.phases(ex);
      for (let i = 0; i < ph; i++) for (let k = 1; k <= n; k++) list.push({ ex, cote, phase: i, avance: k / n, tour: +(tour || 0), oeil: +(oeil || 0), avec: avec ? [avec] : undefined, yeux });
    }
    return window.planche(list, l, h, cols, m);
  }, { items: rest.filter((a) => !a.startsWith('--')), n: +(o.n ?? 1), l: +(o.l ?? 320), h: +(o.h ?? 240), cols: +(o.cols ?? 4), m: o.m ? JSON.parse(o.m) : undefined, yeux: o.yeux ? +o.yeux : undefined });
  writeFileSync(out, Buffer.from(url.split(',')[1], 'base64'));
} finally {
  await b.close();
}
