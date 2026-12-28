import { expect, test } from '@playwright/test';

test('once opened, the app opens and plays without a network', async ({ page, context }) => {
  await page.goto('./');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) await new Promise((ok) => navigator.serviceWorker.addEventListener('controllerchange', ok, { once: true }));
  });
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('.app.repos')).toBeVisible();
  await expect(page.locator('.toile[data-pret]')).toBeAttached({ timeout: 20_000 });
  await page.locator('.soleil').click();
  await expect(page.locator('.app.joue')).toBeVisible();
  await page.goto('./aide.html');
  await expect(page.locator('h1')).toContainText('mode d’emploi');
});
