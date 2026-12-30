import { expect, test, USUELLE, type Page } from './essai';

// A television: arrows, Enter and Back, nothing else.
test.use({ serviceWorkers: 'block', viewport: { width: 1280, height: 720 } });

/** Presses an arrow until the focus is on the button wanted. */
async function aller(p: Page, fleche: string, nom: string | RegExp, max = 12) {
  const b = p.getByRole('button', { name: nom, exact: typeof nom === 'string' });
  for (let i = 0; i < max && !(await b.evaluate((e) => e === document.activeElement)); i++) await p.keyboard.press(fleche);
  await expect(b).toBeFocused();
}

test('everything can be reached with a remote', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('.app.repos')).toBeVisible();
  const reglages = () => page.evaluate(() => JSON.parse(localStorage.getItem('/#reglages')!));
  // the settings: up from the sun, a volume, back
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('.soleil')).toBeFocused();
  await aller(page, 'ArrowRight', 'Réglages');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: 'Réglages' })).toBeVisible();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('slider', { name: 'Voix' })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowLeft');
  expect((await reglages()).voix ?? 0.9).toBe(0.9); // going through a slider does not move it
  expect((await reglages()).sons).toBeLessThan(0.7);
  await page.goBack();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Réglages' })).toBeFocused();
  // an exercise tried on its own, and back
  await aller(page, 'ArrowLeft', 'Les exercices', 1);
  await page.keyboard.press('Enter');
  for (const nom of ['Jambes et fessiers', 'Cuisses et mollets', 'Squat']) {
    await aller(page, 'ArrowDown', nom, 3);
    await page.keyboard.press('Enter');
  }
  await aller(page, 'ArrowDown', /^Lancer/, 6);
  await page.keyboard.press('Enter');
  await expect(page.locator('.app.joue')).toBeVisible();
  await page.keyboard.press('Enter'); // pause
  await expect(page.locator('.soleil')).toBeFocused();
  await page.waitForTimeout(600);
  await aller(page, 'ArrowDown', 'Quitter l’exercice', 2);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: 'Les exercices' })).toBeVisible();
  await page.goBack();
  await aller(page, 'ArrowRight', 'Réglages');
  // the session of the day
  await aller(page, 'ArrowDown', /Personnaliser/);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(600); // the panel and the sun are in their place
  await aller(page, 'ArrowDown', USUELLE.nom, 3);
  await aller(page, 'ArrowDown', 'Muscles et abdos', 3);
  await page.keyboard.press('Enter');
  // what begins it, and what takes the changes back, are beside the list, wherever one is in it
  await aller(page, 'ArrowLeft', 'Annuler les changements', 3);
  await aller(page, 'ArrowUp', /^Lancer/, 1);
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.p-seance .contenu :focus')).toBeVisible();
  await aller(page, 'ArrowUp', 'OK', 5);
  await page.keyboard.press('Enter');
  await expect(page.locator('.dujour')).toContainText('Muscles et abdos');
  // played, paused, changed, gone on with, left
  await aller(page, 'ArrowUp', 'Lancer la séance');
  await page.keyboard.press('Enter');
  await expect(page.locator('.app.joue')).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.locator('.app.arrete')).toBeVisible();
  await expect(page.locator('.soleil')).toBeFocused();
  await page.waitForTimeout(600); // the sun has spread into its button
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.feuille :focus')).toBeVisible();
  await page.keyboard.press('ArrowLeft');
  await aller(page, 'ArrowUp', 'Quitter la séance', 2);
  await page.keyboard.press('Enter');
  await expect(page.locator('.app.repos')).toBeVisible();
});

test('the arrows go past a list, and never change what it says', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Les exercices' }).click();
  await page.getByRole('button', { name: 'Jambes et fessiers', exact: true }).click();
  const liste = page.locator('.p-exercices select').nth(1);
  await page.waitForTimeout(600); // the panel is in its place
  for (const k of ['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight']) {
    await liste.focus();
    await page.keyboard.press(k);
    await expect(liste).toHaveValue('normal');
  }
  await liste.focus();
  await page.keyboard.press('ArrowDown');
  await expect(liste).not.toBeFocused();
});
