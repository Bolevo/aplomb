import { expect, test } from '@playwright/test';

test('the texts for an AI are copied whole, and the button does not move', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('./aide.html#proposer');
  for (const id of ['demande', 'version']) {
    const bouton = page.locator(`[data-copier=${id}]`);
    await bouton.scrollIntoViewIfNeeded();
    const place = await bouton.boundingBox();
    await bouton.click();
    await expect(bouton).toHaveText('Copié');
    expect(await bouton.boundingBox()).toEqual(place);
    const copie = await page.evaluate(() => navigator.clipboard.readText());
    expect(copie).toBe(`${(await page.locator(`#${id}`).textContent())!.trim()} `);
    expect(copie).toMatch(/^Lis https:\/\/raw\.githubusercontent\.com\/[\w-]+\/[\w-]+\/main\/docs\/IA\.md et suis /);
  }
});

test('the help fits a small phone, and the licences can be read', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('./aide.html');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await page.getByRole('link', { name: 'Texte des licences' }).click();
  await expect(page.locator('body')).toContainText('three');
});
