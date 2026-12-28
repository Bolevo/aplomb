import { createReadStream, existsSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';

// The same app at two addresses of one site, as a copy to try things in would be: the browser gives both the same store.
const DIST = join(import.meta.dirname, '../../dist');
const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
let serveur: Server;
let site = '';
test.beforeAll(async () => {
  serveur = createServer((q, r) => {
    const f = join(DIST, new URL(q.url!, 'http://x').pathname.replace(/^\/(une|deux)\//, '/').replace(/\/$/, '/index.html'));
    if (!existsSync(f)) return void r.writeHead(404).end();
    createReadStream(f).pipe(r.writeHead(200, { 'content-type': TYPES[extname(f)] ?? 'application/octet-stream' }));
  });
  await new Promise<void>((ok) => serveur.listen(0, 'localhost', ok));
  site = `http://localhost:${(serveur.address() as AddressInfo).port}`;
});
test.afterAll(() => void serveur.close());

/** Everything the site keeps on the device: under which names, and how many sounds in each store. */
const garde = (p: Page) =>
  p.evaluate(async () => {
    const sons: Record<string, number> = {};
    for (const c of await caches.keys()) if (c.includes('-runtime-')) sons[new URL(c.slice(c.indexOf('http'))).pathname] = (await (await caches.open(c)).keys()).length;
    return { noms: [...Object.keys(localStorage), ...(await indexedDB.databases()).map((b) => b.name!)], sons };
  });

test('two addresses of the same site share nothing', async ({ page }) => {
  const profil = page.getByRole('dialog', { name: 'Votre profil' });
  /** opened for the first time there, until its sounds begin to be kept */
  const decouvrir = async (chemin: string) => {
    await page.goto(site + chemin);
    await expect(profil).toBeVisible();
    await profil.getByRole('button', { name: 'Voir ma séance' }).click();
    await expect(page.locator('.app.repos')).toBeVisible();
    await expect.poll(async () => (await garde(page)).sons[chemin] ?? 0, { timeout: 20_000 }).toBeGreaterThan(3);
    return garde(page);
  };
  const de = (chemin: string, { noms, sons }: Awaited<ReturnType<typeof garde>>) => ({ noms: noms.filter((n) => n.startsWith(`${chemin}#`)).sort(), sons: sons[chemin] });
  const une = await decouvrir('/une/');
  expect(de('/une/', une).noms).toEqual(une.noms.sort());
  // the other one knows nothing of it, takes nothing away, and forgets only what is its own
  await decouvrir('/deux/');
  await page.getByRole('button', { name: 'Réglages' }).click();
  await page.getByText('Réinitialiser', { exact: true }).click();
  await page.getByRole('button', { name: /^Tout/ }).click();
  await page.getByRole('button', { name: 'Tout effacer' }).click();
  await expect(profil).toBeVisible();
  const apres = de('/une/', await garde(page));
  expect(apres.noms).toEqual(de('/une/', une).noms);
  expect(apres.sons).toBeGreaterThanOrEqual(une.sons['/une/']);
  await page.goto(`${site}/une/`);
  await expect(page.locator('.app.repos')).toBeVisible();
  await expect(profil).toHaveCount(0);
});
