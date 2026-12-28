import { expect, test, type Page } from '@playwright/test';

test.use({ serviceWorkers: 'block' });

test('the music plays with the session and stops with it', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { lecteurs: HTMLAudioElement[]; Audio: typeof Audio };
    w.lecteurs = [];
    const A = w.Audio;
    w.Audio = class extends A {
      constructor(src?: string) {
        super(src);
        w.lecteurs.push(this);
      }
    };
  });
  /** players of a real recording that are running */
  const jouent = () => page.evaluate(() => (window as unknown as { lecteurs: HTMLAudioElement[] }).lecteurs.filter((e) => !e.paused && e.duration > 20).length);
  await page.goto('./');
  await page.locator('.soleil').click();
  await expect(page.locator('.app.joue')).toBeVisible();
  await expect.poll(jouent, { timeout: 10_000 }).toBeGreaterThan(0);
  await page.keyboard.press('Escape');
  await expect(page.locator('.app.arrete')).toBeVisible();
  await expect.poll(jouent, { timeout: 5_000 }).toBe(0);
  // a taste of the music while setting its volume, then silence again
  await page.getByRole('button', { name: 'Quitter la séance' }).click();
  await page.getByRole('button', { name: 'Réglages' }).click();
  await page.getByRole('button', { name: 'Temple' }).click();
  await expect.poll(jouent, { timeout: 5_000 }).toBeGreaterThan(0);
  await expect.poll(jouent, { timeout: 16_000 }).toBe(0);
});

/** What comes out of the music's channel, listened to all along; and its players. */
async function ecouter(page: Page, coupes: string[]) {
  await page.addInitScript((coupes) => {
    localStorage.setItem('/#reglages', JSON.stringify({ profil: true, coupes }));
    const w = window as unknown as { Audio: typeof Audio; lecteurs: HTMLAudioElement[]; niveaux: { t: number; db: number }[] };
    w.lecteurs = [];
    w.niveaux = [];
    const A = w.Audio;
    w.Audio = class extends A {
      constructor(src?: string) {
        super(src);
        w.lecteurs.push(this);
      }
    };
    const connect = AudioNode.prototype.connect as (this: AudioNode, vers: AudioNode, ...r: number[]) => AudioNode;
    let canal = 0; // the voice, the tempo, the music, in this order (moteur.ts)
    AudioNode.prototype.connect = function (this: AudioNode, vers: AudioNode, ...r: number[]) {
      if (vers instanceof DynamicsCompressorNode && ++canal === 3) {
        const a = this.context.createAnalyser();
        connect.call(this, a);
        const x = new Float32Array(a.fftSize);
        setInterval(() => {
          a.getFloatTimeDomainData(x);
          w.niveaux.push({ t: performance.now(), db: 10 * Math.log10(x.reduce((q, v) => q + v * v, 0) / x.length + 1e-12) });
        }, 40);
      }
      return connect.call(this, vers, ...r);
    } as typeof AudioNode.prototype.connect;
  }, coupes);
  await page.goto('./');
  await page.locator('.soleil').click();
  await expect(page.locator('.app.joue')).toBeVisible();
  return {
    /** the loudest of the last `ms` */
    fort: (ms: number) => page.evaluate((ms) => Math.max(-120, ...(window as unknown as { niveaux: { t: number; db: number }[] }).niveaux.filter((n) => n.t > performance.now() - ms).map((n) => n.db)), ms),
    /** the quietest moment of the last `ms`, a quarter of a second long */
    creux: (ms: number) =>
      page.evaluate((ms) => {
        const l = (window as unknown as { niveaux: { t: number; db: number }[] }).niveaux.filter((n) => n.t > performance.now() - ms);
        return Math.min(...l.filter((n) => n.t < performance.now() - 250).map((n) => Math.max(...l.filter((m) => m.t >= n.t && m.t < n.t + 250).map((m) => m.db))));
      }, ms),
    /** where the player heard is in its file */
    place: () => page.evaluate(() => (window as unknown as { lecteurs: HTMLAudioElement[] }).lecteurs.filter((e) => !e.paused && e.duration > 20).at(-1)?.currentTime ?? -1),
  };
}

test('the music goes on through a jump, stops with a pause, and is taken up where it was', async ({ page }) => {
  const e = await ecouter(page, ['brun', 'battements']);
  await expect.poll(() => e.fort(300), { timeout: 15_000 }).toBeGreaterThan(-50);
  await page.waitForTimeout(3000);
  const avant = await e.place();
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(3000);
  expect(await e.creux(3200)).toBeGreaterThan(-60);
  expect(Math.abs((await e.place()) - avant - 3)).toBeLessThan(2);
  await page.keyboard.press('Escape');
  await expect(page.locator('.app.arrete')).toBeVisible();
  await expect.poll(() => e.fort(200), { timeout: 3_000 }).toBeLessThan(-90);
  await page.locator('.soleil').click();
  await expect.poll(() => e.fort(300), { timeout: 15_000 }).toBeGreaterThan(-50);
  expect(await e.place()).toBeGreaterThan(avant + 2);
});

test('the two held notes are never broken, but by a pause; without the music too', async ({ page }) => {
  await page.route(/(source|temple|rivage)-[^/]*\.mp3$/, (r) => r.abort());
  const e = await ecouter(page, ['brun']);
  await expect.poll(() => e.fort(300), { timeout: 10_000 }).toBeGreaterThan(-56);
  await page.waitForTimeout(2000);
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(3000);
  // lower under a sentence, never gone
  expect(await e.creux(4500)).toBeGreaterThan(-60);
  await page.keyboard.press('Escape');
  await expect.poll(() => e.fort(200), { timeout: 3_000 }).toBeLessThan(-90);
  await page.locator('.soleil').click();
  await expect.poll(() => e.fort(300), { timeout: 10_000 }).toBeGreaterThan(-56);
});

test('an audio clock that never starts does not hold the session up: paused, then another one', async ({ page }) => {
  await page.addInitScript(() => {
    const A = window.AudioContext;
    let n = 0;
    window.AudioContext = class extends A {
      private premier = !n++;
      override resume() {
        return this.premier ? new Promise<void>(() => {}) : super.resume();
      }
    };
  });
  await page.goto('./');
  await page.locator('.soleil').click();
  await expect(page.locator('.app.joue')).toBeVisible();
  await expect(page.locator('.app.arrete')).toBeVisible({ timeout: 10_000 });
  await page.locator('.soleil').click();
  await expect(page.locator('.app.joue')).toBeVisible();
  const reste = async () => Number(await page.locator('.soleil b').textContent());
  const avant = await reste();
  await expect.poll(reste, { timeout: 10_000 }).toBeLessThan(avant);
  await expect(page.locator('.app.joue')).toBeVisible();
});
