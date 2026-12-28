import { expect, type Locator, type Page, test } from '@playwright/test';
import fiches from '../../exercices/donnees/exercices.json' with { type: 'json' };

/** A finger where the thing is: `click` would first scroll the page to it, and hide a jump. */
async function toucher(page: Page, l: Locator) {
  const b = (await l.boundingBox())!;
  await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
}

test('a link to an exercise opens it, and leads to the others', async ({ page }) => {
  await page.goto('./encyclopedie.html#pont');
  const pont = page.locator('#pont');
  await expect(pont.locator('.fiche')).toBeVisible();
  await expect(pont).toBeInViewport();
  await expect(pont).toContainText('Muscles');
  await expect(page.locator('#squat .fiche')).toBeHidden();
  await page.goto('./encyclopedie.html#squat');
  await page.locator('#squat .lignee a').first().click();
  await expect(page.locator('#squat-pause .fiche')).toBeVisible();
});

test('a search or a filter narrows the list, and its address can be sent', async ({ page }) => {
  await page.goto('./encyclopedie.html');
  const visibles = page.locator('main article:not([hidden])');
  const tous = await visibles.count();
  await page.locator('[name=q]').fill('ISCHIO');
  await expect.poll(() => visibles.count()).toBeLessThan(tous / 2);
  await page.goto('./encyclopedie.html?menager=poignets&position=quatre-pattes');
  await expect.poll(() => visibles.count()).toBeLessThan(tous / 4);
  await expect(page.locator('#pompe')).toBeHidden();
  await expect(page.locator('#planche')).toBeVisible(); // on the forearms: the wrists rest
  // a link wins over the filter that hid its exercise
  await page.goto('./encyclopedie.html?niveau=5#squat');
  await expect(page.locator('#squat .fiche')).toBeVisible();
});

test('the table of all exercises sorts, and follows the filters', async ({ page }) => {
  await page.goto('./encyclopedie.html?menager=genoux#tableau');
  const lignes = page.locator('#tableau tbody tr:not([hidden])');
  await expect(lignes.first()).toBeVisible();
  await expect(page.locator('#tableau tr[data-de=squat]')).toBeHidden();
  const difficulte = page.locator('#tableau thead a', { hasText: 'Difficulté' });
  await difficulte.click();
  await expect(lignes.first().locator('td').nth(2)).toHaveText('1');
  await difficulte.click();
  await expect(lignes.first().locator('td').nth(2)).toHaveText('5');
});

test('an exercise opens alone, and the way back leads to the same place in the list', async ({ page }) => {
  await page.goto('./encyclopedie.html');
  const ligne = page.locator('#planche summary'), haut = async () => Math.round((await ligne.boundingBox())!.y);
  await ligne.scrollIntoViewIfNeeded();
  const avant = await haut();
  await toucher(page, ligne);
  await expect(page.locator('main article:visible')).toHaveCount(1);
  await expect(page.locator('.seul b')).toHaveText('Planche');
  await expect(page.locator('.seul b')).toBeInViewport();
  // on to its neighbour, whose place in the list is then in view; the way back is still one step
  await page.getByRole('button', { name: 'Exercice suivant' }).click();
  await page.getByRole('button', { name: 'Exercice précédent' }).click();
  await page.goBack();
  await expect.poll(haut).toBe(avant);
  // through several links, the button goes straight back to the list
  await ligne.click();
  await page.locator('#planche .lignee a').first().click();
  await expect(page.locator('#planche')).toBeHidden();
  await page.getByRole('button', { name: 'Liste' }).click();
  await expect(ligne).toBeVisible();
  expect(new URL(page.url()).hash).toBe('');
  // reached by a link from elsewhere, there is a list to go to all the same
  await page.goto('./encyclopedie.html#cobra');
  await page.reload();
  await page.getByRole('button', { name: 'Liste' }).click();
  await expect(page.locator('#cobra summary')).toBeInViewport();
});

test('the filters say what they do, and what they did', async ({ page }) => {
  await page.goto('./encyclopedie.html');
  await page.locator('#pigeon').scrollIntoViewIfNeeded();
  const filtrer = page.getByRole('button', { name: 'Filtrer' }), voir = page.locator('[data-resultat]'), tous = `Voir les ${fiches.length} exercices`;
  const place = await filtrer.boundingBox();
  await toucher(page, filtrer);
  await expect(voir).toHaveText(tous);
  await page.getByLabel('Zone à ménager').selectOption('genoux');
  await page.getByLabel('Position').selectOption('quatre-pattes');
  await expect(voir).not.toHaveText(tous);
  const n = Number(/\d+/.exec((await voir.textContent())!)![0]);
  await toucher(page, voir);
  await expect(voir).toBeHidden();
  await expect(page.locator('main article:visible')).toHaveCount(n);
  await expect(page.locator('main article:visible').first()).toBeInViewport();
  expect(await filtrer.boundingBox()).toEqual(place); // the bar has not moved
  await page.getByRole('button', { name: /^Zone à ménager : genoux/ }).click();
  await expect(page.getByRole('button', { name: /^Position : à quatre pattes/ })).toBeVisible();
  expect(await page.locator('main article:visible').count()).toBeGreaterThan(n);
});

test('from the top of the page, asking for the result shows it', async ({ page }) => {
  await page.goto('./encyclopedie.html');
  const premier = page.locator('main article:visible').first(), barre = page.locator('aside');
  const filtrer = page.getByRole('button', { name: 'Filtrer' });
  await filtrer.scrollIntoViewIfNeeded(); // on a short screen, the title and what it says take all of it
  await toucher(page, filtrer);
  await page.getByLabel('Zone à ménager').selectOption('genoux');
  await toucher(page, page.locator('[data-resultat]'));
  await expect(premier).toBeInViewport({ ratio: 1 });
  await expect.poll(async () => Math.abs((await barre.boundingBox())!.y)).toBeLessThan(1); // just under the top, not further
  await page.goto('./encyclopedie.html');
  await page.getByRole('searchbox').fill('squat');
  await page.keyboard.press('Enter');
  await expect(premier).toBeInViewport({ ratio: 1 });
});

test('everything unfolds and folds again around the exercise one was looking at', async ({ page }) => {
  await page.goto('./encyclopedie.html?position=debout');
  const ligne = page.locator('#chaise summary'), haut = async () => Math.round((await ligne.boundingBox())!.y);
  await ligne.evaluate((x) => { x.scrollIntoView({ block: 'start' }); });
  const avant = await haut();
  await toucher(page, page.getByRole('button', { name: 'Tout déplier' }));
  await expect(page.locator('main .fiche:visible')).toHaveCount(await page.locator('main article:visible').count());
  await expect.poll(async () => Math.abs((await haut()) - avant)).toBeLessThan(2);
  // deep in it, its name stays in sight
  await page.locator('#chaise .doc').evaluate((x) => { x.scrollIntoView({ block: 'start' }); });
  await expect(ligne).toBeInViewport({ ratio: 1 });
  await toucher(page, page.getByRole('button', { name: 'Tout replier' }));
  await expect(page.locator('main .fiche:visible')).toHaveCount(0);
  await expect(ligne).toBeInViewport({ ratio: 1 });
});

test('someone who has only the link sees at once where the app is', async ({ page }) => {
  await page.goto('./encyclopedie.html#pont');
  await expect(page.locator('.seul b')).toBeInViewport({ ratio: 1 });
  const lien = page.getByRole('link', { name: 'Ouvrir Aplomb' });
  await expect(lien).toBeInViewport({ ratio: 1 });
  await lien.click();
  await expect(page.locator('.app.repos')).toBeVisible();
});
