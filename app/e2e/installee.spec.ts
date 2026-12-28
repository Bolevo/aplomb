import { type BrowserContext, chromium, expect, type Page, test as base } from '@playwright/test';

/** The app as installed: a window of its own, without a browser around. Only the whole Chromium can do it. */
const test = base.extend<{ fenetre: Page }>({
  fenetre: async ({ baseURL, viewport, hasTouch, locale }, use, info) => {
    const contexte: BrowserContext = await chromium.launchPersistentContext(info.outputPath('profil'), {
      channel: 'chromium', baseURL, viewport, hasTouch, locale, isMobile: false, ignoreDefaultArgs: ['about:blank'], // as a phone, it would open a plain tab
      args: [...(info.project.use.launchOptions?.args ?? []), `--app=${baseURL}aide.html`],
    });
    await contexte.addInitScript(() => localStorage.setItem('/#reglages', '{"profil":true}'));
    const page = contexte.pages()[0] ?? (await contexte.waitForEvent('page'));
    await use(page);
    await contexte.close();
  },
});
const retour = (p: Page) => p.getByRole('link', { name: 'Retour à l’app' });

test('from the encyclopedia, one goes back to the app as it was left', async ({ fenetre: page }) => {
  await page.goto('./#exercice=squat');
  await expect(page.locator('.tapis')).toContainText('Squat');
  await page.getByRole('link', { name: 'Voir dans l’encyclopédie' }).click();
  await expect(page.locator('.seul b')).toHaveText('Squat');
  // two exercises further, and far down the page
  await page.locator('#squat .lignee a').first().click();
  await page.getByRole('button', { name: 'Exercice suivant' }).click();
  await page.evaluate(() => scrollTo(0, 1200));
  await expect(retour(page)).toBeInViewport({ ratio: 1 });
  await expect(page.locator('.seul b')).toBeInViewport({ ratio: 1 });
  await retour(page).click();
  await expect(page.locator('.tapis')).toContainText('Squat');
  // no second app on top of the first: the encyclopedia is no longer behind
  expect(await page.evaluate(() => navigation.entries().slice(0, navigation.currentEntry!.index).filter((x) => x.url!.includes('encyclopedie')).length)).toBe(0);
});

test('opened by a link, the encyclopedia and the help lead to the app', async ({ fenetre: page }) => {
  for (const u of ['./encyclopedie.html#pont', './encyclopedie.html', './aide.html']) {
    await page.goto(u);
    await page.evaluate(() => scrollTo(0, 1200));
    await expect(retour(page)).toBeInViewport({ ratio: 1 });
    await retour(page).click();
    await expect(page.locator('.app.repos')).toBeVisible();
  }
});
