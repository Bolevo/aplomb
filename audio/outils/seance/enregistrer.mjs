// Enregistre une vraie séance dans l'app, telle qu'elle s'entend, pour la mesurer ensuite (mesurer.py).
//
//   npx vite build && npx vite preview --port 4180 &
//   node audio/outils/seance/enregistrer.mjs DOSSIER [--reglages '{"ambiance":"rivage"}'] [--secondes 1200] [--port 4180]
//
// L'app n'est pas modifiée : on se branche dans la page sur ses trois canaux (voix, sons, musique) et sur la sortie,
// et l'on note chaque son lancé. L'enregistrement prend le temps de la séance : le son sort en temps réel.
import { createWriteStream, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { chromium } from '@playwright/test';

const { values: o, positionals } = parseArgs({
  allowPositionals: true,
  options: { reglages: { type: 'string', default: '{}' }, secondes: { type: 'string', default: '3600' }, port: { type: 'string', default: '4180' } },
});
const dossier = positionals[0] ?? 'seance';
mkdirSync(dossier, { recursive: true });
const PISTES = ['voix', 'sons', 'musique', 'sortie'];
const origin = `http://localhost:${o.port}`;

const nav = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--disable-3d-apis'] });
const page = await nav.newPage({
  serviceWorkers: 'block',
  locale: 'fr-FR',
  storageState: { cookies: [], origins: [{ origin, localStorage: [{ name: '/#reglages', value: JSON.stringify({ profil: true, ...JSON.parse(o.reglages) }) }] }] },
});
const fichiers = PISTES.map((n) => createWriteStream(join(dossier, `${n}.webm`)));
await page.exposeFunction('ecrire', (i, b64) => void fichiers[i].write(Buffer.from(b64, 'base64')));
await page.addInitScript(() => {
  const adresses = new WeakMap(); // tampon reçu, puis son décodé -> adresse
  const lances = [];
  const pistes = [];
  let ctx;
  const { arrayBuffer } = Response.prototype;
  Response.prototype.arrayBuffer = async function () {
    const a = await arrayBuffer.call(this);
    adresses.set(a, this.url);
    return a;
  };
  const { decodeAudioData } = BaseAudioContext.prototype;
  BaseAudioContext.prototype.decodeAudioData = async function (a) {
    const url = adresses.get(a);
    const son = await decodeAudioData.call(this, a);
    adresses.set(son, url);
    return son;
  };
  const { start } = AudioBufferSourceNode.prototype;
  AudioBufferSourceNode.prototype.start = function (quand = 0, depuis = 0) {
    const url = this.buffer && adresses.get(this.buffer);
    if (url) lances.push({ f: url.split('/').pop(), t: quand, depuis, s: this.buffer.duration });
    return start.call(this, quand, depuis);
  };
  const { connect } = AudioNode.prototype;
  const enregistrer = (noeud, i) => {
    ctx = noeud.context;
    const vers = ctx.createMediaStreamDestination();
    connect.call(noeud, vers);
    // un canal où rien ne sonne s'arrêterait, et ses pistes se décaleraient : une constante inaudible le tient éveillé
    const veille = ctx.createConstantSource();
    veille.offset.value = 1e-9;
    connect.call(veille, vers);
    veille.start();
    const partir = () => {
      if (ctx.state !== 'running' || pistes[i]) return;
      const m = new MediaRecorder(vers.stream, { mimeType: 'audio/webm;codecs=pcm' });
      m.ondataavailable = async (e) => {
        const u = new Uint8Array(await e.data.arrayBuffer());
        let s = '';
        for (let k = 0; k < u.length; k += 32768) s += String.fromCharCode.apply(null, u.subarray(k, k + 32768));
        window.ecrire(i, btoa(s));
      };
      m.start(2000);
      pistes[i] = { m, t0: ctx.currentTime };
    };
    ctx.addEventListener('statechange', partir);
    partir();
  };
  let bus = 0; // l'app branche ses canaux sur le compresseur dans l'ordre voix, sons, musique
  AudioNode.prototype.connect = function (vers, ...r) {
    const x = connect.call(this, vers, ...r);
    if (vers instanceof DynamicsCompressorNode) enregistrer(this, bus++);
    if (this instanceof DynamicsCompressorNode && vers instanceof AudioDestinationNode) enregistrer(this, 3);
    return x;
  };
  window.bilan = () => ({ lances, debut: pistes.map((p) => p.t0) });
  window.arreter = () => pistes.forEach((p) => p.m.stop());
});
await page.goto(`${origin}/`);
await page.locator('.soleil').click();
await page.locator('.app.joue').waitFor();
const t = Date.now();
while (Date.now() - t < +o.secondes * 1000 && (await page.locator('.app.joue').count())) await page.waitForTimeout(2000);
await page.waitForTimeout(5000);
writeFileSync(join(dossier, 'lances.json'), JSON.stringify(await page.evaluate(() => window.bilan())));
await page.evaluate(() => window.arreter());
await page.waitForTimeout(2000);
await Promise.all(fichiers.map((f) => new Promise((fini) => f.end(fini))));
await nav.close();
console.log(`${dossier} : ${Math.round((Date.now() - t) / 1000)} s`);
