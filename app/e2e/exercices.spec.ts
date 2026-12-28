import { expect, noterErreurs, test, type Page, USUELLE } from './essai';
import { faite, garderFaites, lireGardees } from './historique';

// Every exercise in one list, each explained, shown, and tried on its own.
test.use({ serviceWorkers: 'block' });
const erreurs: string[] = [];
test.beforeEach(({ page }) => {
  erreurs.length = 0;
  noterErreurs(page, erreurs);
});
test.afterEach(() => expect(erreurs).toEqual([]));

const vue = (p: Page) => p.getByRole('dialog', { name: 'Les exercices' });
const choisi = (p: Page) => vue(p).locator('.exercice > .rang button[aria-expanded="true"]');
const lancer = (p: Page) => vue(p).getByRole('button', { name: /^Lancer/ });
const repos = (p: Page) => expect(p.locator('.app.repos')).toBeVisible();
/** Everything the device keeps. */
const garde = async (p: Page) => ({ local: await p.evaluate(() => Object.fromEntries(Object.entries(localStorage).sort())), seances: await lireGardees(p) });

test('an exercise is found, explained, and leads to its variants', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Les exercices' }).click();
  await expect(choisi(page)).toHaveCount(0);
  await vue(page).getByRole('button', { name: 'Jambes et fessiers', exact: true }).click();
  await vue(page).getByRole('button', { name: 'Cuisses et mollets', exact: true }).click();
  await vue(page).getByRole('button', { name: 'Squat', exact: true }).click();
  const plus = vue(page).locator('.exercice .plus');
  await expect(plus).toContainText('Descendez les hanches');
  await expect(plus).toContainText('But : ');
  await expect(plus).toContainText('À éviter : ');
  // with weights, the words say what to do with them
  await plus.getByRole('button', { name: 'Poids' }).click();
  await expect(plus.locator('p:not(.etiquette)')).toContainText(/poids/i);
  // harder: another exercise of the list, without what the first one was done with
  await plus.getByRole('group', { name: 'Du plus facile au plus dur' }).getByRole('button', { name: 'Squat sauté' }).click();
  await expect(choisi(page)).toHaveText(['Squat']); // the line opened does not change place
  await expect(plus.getByRole('button', { name: 'Squat sauté' })).toHaveAttribute('aria-pressed', 'true');
  await expect(plus).toHaveCount(1);
  await expect(plus.locator('p:not(.etiquette)')).not.toContainText(/poids/i);
  await choisi(page).click();
  await expect(plus).toHaveCount(0);
  await page.goBack();
  await expect(vue(page)).toBeHidden();
  await repos(page);
  await expect(page.getByRole('button', { name: 'Les exercices' })).toBeFocused();
});

test('the encyclopedia is one touch away, and the way back leads to the same exercise', async ({ page }) => {
  await page.goto('./#exercice=cent');
  // far down the list, it is at its top: what it holds is in sight
  await expect.poll(async () => (await choisi(page).boundingBox())!.y - (await vue(page).locator('.contenu').boundingBox())!.y).toBeLessThan(40);
  await page.goto('./#exercice=pont');
  await vue(page).getByRole('link', { name: 'Voir dans l’encyclopédie' }).click();
  await expect(page.locator('#pont .fiche')).toBeVisible();
  await page.goBack();
  await expect(choisi(page)).toHaveText(['Pont']);
  await page.getByRole('button', { name: 'Fermer' }).click();
  await repos(page);
  expect(new URL(page.url()).hash).toBe('');
});

test('loaded again with a panel open, the app keeps a single step for the back button', async ({ page }) => {
  await page.goto('./');
  await repos(page);
  const etape = () => page.evaluate(() => navigation.currentEntry!.index);
  const debut = await etape();
  const ouvrir = () => page.getByRole('button', { name: 'Les exercices' }).click();
  await ouvrir();
  for (const nom of ['Jambes et fessiers', 'Fessiers et hanches', 'Pont']) await vue(page).getByRole('button', { name: nom, exact: true }).click();
  await vue(page).getByRole('link', { name: 'Voir dans l’encyclopédie' }).click();
  await expect(page.locator('#pont .fiche')).toBeVisible();
  await page.goBack();
  await expect(choisi(page)).toHaveText(['Pont']);
  expect(await etape()).toBe(debut + 1);
  await page.getByRole('button', { name: 'Fermer' }).click();
  await expect.poll(etape).toBe(debut);
  // nothing is open after a plain reload: the step is given back
  await ouvrir();
  await expect.poll(etape).toBe(debut + 1);
  await page.reload();
  await repos(page);
  await expect.poll(etape).toBe(debut);
});

test('tried to its end, quit, or cut short, it leaves nothing behind', async ({ page }) => {
  test.slow(); // half a minute of effort, for good
  await page.goto('./');
  await repos(page);
  await garderFaites(page, [faite('2026-01-05'), faite('2026-01-06')]);
  await page.reload();
  await repos(page);
  await page.goto('./#exercice=squat');
  await expect(choisi(page)).toHaveText(['Squat']);
  const avant = await garde(page);
  expect(avant.seances).toHaveLength(2);
  const essayer = async () => {
    await lancer(page).click();
    await expect(page.locator('.app.joue')).toBeVisible();
    await expect(page.locator('.titre h1')).toHaveText('Squat');
  };
  const rien = async () => {
    await expect(choisi(page)).toHaveText(['Squat']); // back where it was started
    expect(await garde(page)).toEqual(avant);
  };
  // to its end
  await essayer();
  await expect(page.locator('.app.effort')).toBeVisible({ timeout: 30_000 });
  expect(await garde(page)).toEqual(avant);
  await expect(vue(page)).toBeVisible({ timeout: 45_000 });
  await rien();
  // quit from the pause, after a change
  await essayer();
  await page.locator('.soleil').click();
  await expect(page.locator('.app.arrete')).toBeVisible();
  await expect(page.locator('.passer, .duree')).toHaveCount(0); // nothing to skip, nothing to make longer
  await page.getByRole('button', { name: /^Plus facile/ }).click();
  await page.getByRole('button', { name: 'Quitter l’exercice' }).click();
  await rien();
  // the app closed in the middle: the session of the day is there again
  await essayer();
  await expect(page.locator('.app.effort')).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(5500);
  await page.reload();
  await repos(page);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(await garde(page)).toEqual(avant);
  await expect(page.locator('.dujour')).toContainText(`15 min ${USUELLE.nom}`);
  await page.locator('.soleil').click();
  await expect(page.locator('.app.joue')).toBeVisible();
  await expect.poll(async () => Object.keys((await garde(page)).local)).toContain('/#encours'); // a real one is written down
});

test('a session under way is not given up for a link', async ({ page }) => {
  await page.goto('./');
  await page.locator('.soleil').click();
  await expect(page.locator('.app.joue')).toBeVisible();
  await page.locator('.soleil').click();
  await page.evaluate(() => void (location.hash = 'exercice=squat'));
  await expect.poll(() => page.evaluate(() => location.hash)).toBe('');
  await expect(page.locator('.app.arrete')).toBeVisible();
  await expect(vue(page)).toHaveCount(0);
});

test.describe('from another page, by someone new', () => {
  test.use({ storageState: { cookies: [], origins: [] } });
  test('a link shows its exercise at once; the welcome waits', async ({ page }) => {
    await page.goto('./#exercice=planche');
    await expect(choisi(page)).toHaveText(['Planche']);
    await expect(choisi(page)).toBeInViewport();
    expect(new URL(page.url()).hash).toBe('');
    await lancer(page).click();
    await expect(page.locator('.app.joue')).toBeVisible();
    await page.locator('.soleil').click();
    await page.getByRole('button', { name: 'Quitter l’exercice' }).click();
    await expect(choisi(page)).toHaveText(['Planche']);
    await page.getByRole('button', { name: 'Fermer' }).click();
    await expect(page.getByRole('dialog', { name: 'Votre profil' })).toBeVisible();
  });
  test('a link to nothing known opens the app as usual', async ({ page }) => {
    await page.goto('./#exercice=saut-perilleux');
    await expect(page.getByRole('dialog', { name: 'Votre profil' })).toBeVisible();
  });
});
