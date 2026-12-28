import { expect, test, type Page } from '@playwright/test';

test.use({ serviceWorkers: 'block' });

/** Colours seen in the middle of the picture, where the character is. */
const couleurs = (p: Page) =>
  p.evaluate(async () => {
    const c = document.querySelector('canvas')!;
    await new Promise(requestAnimationFrame);
    const o = Object.assign(document.createElement('canvas'), { width: 60, height: 60 });
    const x = o.getContext('2d')!;
    x.drawImage(c, c.width * 0.2, c.height * 0.2, c.width * 0.6, c.height * 0.5, 0, 0, 60, 60);
    const d = x.getImageData(0, 0, 60, 60).data;
    const vus = new Set<number>();
    for (let i = 0; i < d.length; i += 4) vus.add(((d[i] >> 5) << 6) | ((d[i + 1] >> 5) << 3) | (d[i + 2] >> 5));
    return vus.size;
  });

test('the character is drawn', async ({ page }) => {
  const erreurs: string[] = [];
  page.on('pageerror', (e) => erreurs.push(e.message));
  await page.goto('./');
  await expect(page.locator('canvas[data-pret]')).toBeAttached({ timeout: 30_000 });
  await expect.poll(() => couleurs(page), { timeout: 15_000 }).toBeGreaterThan(5);
  await page.locator('.soleil').click();
  await expect(page.locator('.app.joue')).toBeVisible();
  await page.waitForTimeout(2000);
  expect(erreurs).toEqual([]);
});

test('paused, the picture comes back after the system has taken the graphics memory', async ({ page }, info) => {
  test.slow(); // 3D without a graphics card
  await page.addInitScript(() => {
    const dessiner = WebGL2RenderingContext.prototype.drawElements;
    Object.assign(window, { dessins: 0 });
    WebGL2RenderingContext.prototype.drawElements = function (...a) {
      (window as unknown as { dessins: number }).dessins++;
      dessiner.apply(this, a);
    };
  });
  const dessins = () => page.evaluate(() => (window as unknown as { dessins: number }).dessins);
  /** Nothing moves any more, so nothing is drawn: a while with the same count, however slow the machine. */
  const immobile = async () => {
    let avant = -1;
    await expect.poll(async () => avant === (avant = await dessins()), { timeout: 30_000, intervals: [1500] }).toBe(true);
  };
  await page.goto('./');
  await expect(page.locator('canvas[data-pret]')).toBeAttached({ timeout: 30_000 });
  await page.locator('.soleil').click();
  await expect(page.locator('.app.joue')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.app.arrete')).toBeVisible();
  await immobile();
  const avant = await page.screenshot({ path: info.outputPath('avant.png') });
  await page.evaluate(async () => {
    const c = document.querySelector('canvas')!;
    const perte = (c.getContext('webgl2') as WebGL2RenderingContext).getExtension('WEBGL_lose_context')!;
    const rendu = new Promise((ok) => c.addEventListener('webglcontextrestored', ok, { once: true }));
    c.addEventListener('webglcontextlost', () => setTimeout(() => perte.restoreContext(), 300), { once: true });
    perte.loseContext();
    await rendu;
  });
  await immobile();
  expect(avant.equals(await page.screenshot({ path: info.outputPath('apres.png') }))).toBe(true);
});
