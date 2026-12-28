// The pictures of the help page, taken in the app itself: to do again when its look has changed.
//   npm run build && npx vite preview --port 4180 &   then   node app/outils/captures.mjs [port]
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const port = process.argv[2] ?? 4180;
const dossier = fileURLToPath(new URL('../src/aide/img/', import.meta.url));
const JOUR = Date.UTC(2027, 2, 9, 17); // always the same day, hence the same session

const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 384, height: 780 }, deviceScaleFactor: 1.5, serviceWorkers: 'block', locale: 'fr-FR', timezoneId: 'Europe/Paris' });
await p.addInitScript((jour) => {
  const V = Date;
  const ecart = jour - V.now();
  globalThis.Date = class extends V {
    constructor(...a) {
      super(...(a.length ? a : [V.now() + ecart]));
    }
    static now() {
      return V.now() + ecart;
    }
  };
}, JOUR);
const prendre = async (nom) => {
  const png = (await p.screenshot()).toString('base64');
  const webp = await p.evaluate(async (u) => {
    const i = new Image();
    i.src = `data:image/png;base64,${u}`;
    await i.decode();
    const c = Object.assign(document.createElement('canvas'), { width: i.width, height: i.height });
    c.getContext('2d').drawImage(i, 0, 0);
    return c.toDataURL('image/webp', 0.86).split(',')[1];
  }, png);
  writeFileSync(`${dossier}${nom}.webp`, Buffer.from(webp, 'base64'));
};

await p.goto(`http://localhost:${port}/`);
await p.waitForSelector('.toile[data-pret]');
// a few days already done
await p.evaluate(
  (jour) =>
    new Promise((ok, ko) => {
      localStorage.setItem('/#reglages', '{"profil":true}');
      const l = [1, 2, 4, 5, 6, 8, 9].map((d) => ({ id: `s${d}`, jour: new Date(jour - d * 864e5).toISOString().slice(0, 10), debut: jour - d * 864e5, duree: 900, compte: true, accent: 'equilibre', etapes: [{ ex: 'planche', fait: 1, duree: 30 }] }));
      const r = indexedDB.open('/#seances');
      r.onerror = ko;
      r.onsuccess = () => {
        const x = r.result.transaction('seances', 'readwrite');
        for (const s of l) x.objectStore('seances').put(s, s.id);
        x.oncomplete = () => (r.result.close(), ok());
        x.onerror = ko;
      };
    }),
  JOUR,
);
await p.reload();
await p.waitForSelector('.toile[data-pret]');
await p.waitForTimeout(2000); // eyes open
await prendre('accueil');
await p.click('.dujour');
await p.waitForTimeout(700);
await p.click('.ligne >> nth=1');
await p.waitForTimeout(400);
await prendre('liste');
await p.keyboard.press('Escape');
await p.waitForTimeout(400); // the closed panel steps back in the history
await p.evaluate(() => void (location.hash = 'exercice=squat'));
await p.waitForTimeout(3300);
await prendre('exercices');
await p.keyboard.press('Escape');
await p.click('.soleil');
await p.waitForSelector('.app.joue');
for (let i = 0; i < 5; i++) {
  await p.keyboard.press('ArrowRight');
  await p.waitForTimeout(150);
}
await p.waitForSelector('.app.effort', { timeout: 30_000 });
await p.waitForTimeout(2600);
await prendre('seance');
await p.click('.mot');
await p.waitForTimeout(1500);
await prendre('pause');
await b.close();
