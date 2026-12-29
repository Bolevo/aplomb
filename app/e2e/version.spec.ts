import { createReadStream, existsSync, readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';

// The built app served twice: as it is, then as if a new version had been published.
const DIST = join(import.meta.dirname, '../../dist');
const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
let publiee = 'v1';
/** how long each sound takes to come */
let sonMs = 0;
let serveur: Server;
test.beforeAll(async () => {
  serveur = createServer((q, r) => {
    const chemin = new URL(q.url!, 'http://x').pathname.replace(/\/$/, '/index.html');
    const f = join(DIST, chemin);
    if (!existsSync(f)) return void r.writeHead(404).end();
    r.writeHead(200, { 'content-type': TYPES[extname(f)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
    if (chemin === '/index.html') r.end(readFileSync(f, 'utf8').replace(/(<meta name="version" content=")[^" ]*/, `$1${publiee}`));
    // the revision of the page changes with it, as after a build
    else if (chemin === '/sw.js') r.end(readFileSync(f, 'utf8').replace(/(url:"index.html",revision:")|(revision:")(?=[^"]*",url:"index.html")/, (x) => `${x}${publiee}`));
    else setTimeout(() => createReadStream(f).pipe(r), /\.(mp3|m4a|ogg|opus|wav)$/.test(chemin) ? sonMs : 0);
  });
  await new Promise<void>((ok) => serveur.listen(0, 'localhost', ok));
});
test.afterAll(() => void serveur.close());

/** The app in its first version, opened a second time: from the copy kept on the device. */
async function ouvrir(page: Page) {
  publiee = 'v1';
  sonMs = 0;
  await page.addInitScript(() => localStorage.getItem('/#reglages') ?? localStorage.setItem('/#reglages', '{"profil":true}'));
  await page.goto(`http://localhost:${(serveur.address() as AddressInfo).port}/`);
  await page.evaluate(() => navigator.serviceWorker.controller ?? new Promise((ok) => navigator.serviceWorker.addEventListener('controllerchange', ok, { once: true })));
}
const versionDe = (page: Page) => page.evaluate(() => document.querySelector('meta[name="version"]')!.getAttribute('content')!.split(' ')[0]);

test('a new version is there at once at rest, and never in the middle of a session', async ({ page }) => {
  const version = () => versionDe(page);
  await ouvrir(page);
  await page.reload();
  expect(await version()).toBe('v1');
  // the app has been open a moment, its files are read
  await page.waitForTimeout(3000);
  const revenir = () => page.evaluate(() => void document.dispatchEvent(new Event('visibilitychange')));
  // published while the app is open: seen when the person comes back to it. More than once here: the
  // browser joins this question to the one it asks by itself on opening, if that one is still under way,
  // and its answer may be from just before
  publiee = 'v2';
  await expect.poll(() => revenir().then(version).catch(() => ''), { timeout: 20_000 }).toBe('v2');
  // published during a session: the session goes on, the new version comes after it
  await page.locator('.soleil').click();
  await expect(page.locator('.app.joue')).toBeVisible();
  await page.evaluate(() => {
    navigator.serviceWorker.addEventListener('controllerchange', () => Object.assign(window, { pris: true }), { once: true });
  });
  publiee = 'v3';
  await expect.poll(() => revenir().then(() => page.evaluate(() => 'pris' in window)), { timeout: 20_000 }).toBe(true);
  await page.waitForTimeout(500);
  await expect(page.locator('.app.joue')).toBeVisible();
  expect(await version()).toBe('v2');
  await page.locator('.soleil').click();
  await page.getByRole('button', { name: 'Quitter la séance' }).click();
  // on a slow machine, enough has been done for the app to ask whether it counts
  await page.getByRole('button', { name: 'Ne rien garder' }).click({ timeout: 1000 }).catch(() => {});
  await expect.poll(() => version().catch(() => ''), { timeout: 10_000 }).toBe('v3');
});

// (with 3D, hence without CI=1: the browser, busy with the image, did not ask by itself)
test('opened again, the app asks by itself whether there is a new version', async ({ page }) => {
  await ouvrir(page);
  await page.waitForTimeout(3000);
  publiee = 'v2';
  await page.reload();
  await expect.poll(() => versionDe(page).catch(() => ''), { timeout: 20_000 }).toBe('v2');
});

test('taken over before the app is listening, the new version is seen all the same', async ({ page }) => {
  await ouvrir(page);
  // a slow device: whatever the page puts off during its first three seconds comes much later
  await page.addInitScript(() => {
    const [image, attendre, debut] = [requestAnimationFrame, setTimeout, performance.now()];
    const lent = () => performance.now() - debut < 3000;
    window.requestAnimationFrame = (f) => (lent() ? Number(attendre(() => image(f), 2500)) : image(f));
    window.setTimeout = ((f: () => void, ms = 0, ...a: []) => attendre(f, lent() && ms < 500 ? ms + 2500 : ms, ...a)) as typeof setTimeout;
  });
  publiee = 'v2';
  await page.reload();
  await expect.poll(() => versionDe(page).catch(() => ''), { timeout: 20_000 }).toBe('v2');
});

test('the sounds being kept for later do not hold the new version back', async ({ page }) => {
  await ouvrir(page);
  // more than a minute for all of them
  sonMs = 100;
  await page.reload();
  const sons = () => page.evaluate(async () => (await (await caches.open(`workbox-runtime-${document.baseURI}`)).keys()).length);
  await expect.poll(sons, { timeout: 15_000 }).toBeGreaterThan(0);
  publiee = 'v2';
  await page.evaluate(() => void document.dispatchEvent(new Event('visibilitychange')));
  await expect.poll(() => versionDe(page).catch(() => ''), { timeout: 10_000 }).toBe('v2');
});
