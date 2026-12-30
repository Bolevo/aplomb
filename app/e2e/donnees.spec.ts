// What the person has done is never lost: closed too soon, erased by mistake, or
// written by another window at the same time.
import { expect, test, type Page } from './essai';
import type { EnCours } from '../src/donnees/enCours';
import { OUVERTURE } from '../src/seance/frise';
import { faite, garderFaites, jourDe, lireGardees } from './historique';

test.use({ serviceWorkers: 'block' });
test.beforeEach(async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('.app.repos')).toBeVisible();
});
const lu = <T>(p: Page, cle: string) => p.evaluate((c) => JSON.parse(localStorage.getItem(c) ?? 'null'), cle) as Promise<T>;
const faits = (p: Page) => p.locator('.semaine .fait');
const ouvrirCalendrier = (p: Page) => p.locator('.semaine').click();
const calendrier = (p: Page) => p.getByRole('dialog', { name: 'Le calendrier' });
const revenir = (p: Page) => p.evaluate(() => void document.dispatchEvent(new Event('visibilitychange')));

test('a session erased by mistake comes back in one touch', async ({ page }) => {
  await garderFaites(page, [faite(await jourDe(page))]);
  await page.reload();
  await ouvrirCalendrier(page);
  await calendrier(page).locator('.ligne').click();
  await page.getByRole('button', { name: 'Effacer' }).click();
  await expect(calendrier(page).locator('.fait')).toHaveCount(0);
  await expect.poll(async () => (await lireGardees(page)).length).toBe(0);
  await expect(page.getByRole('button', { name: 'Annuler' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(calendrier(page).locator('.fait')).toHaveCount(1);
  await expect.poll(async () => (await lireGardees(page)).length).toBe(1);
  // once the calendar is closed, it is really gone
  await page.getByRole('button', { name: 'Effacer' }).click();
  await page.keyboard.press('Escape');
  await ouvrirCalendrier(page);
  await expect(page.getByRole('button', { name: 'Annuler' })).toHaveCount(0);
});

test('two windows open do not undo what the other one keeps', async ({ page }) => {
  const jour = await jourDe(page);
  await garderFaites(page, [faite(jour)]);
  await page.reload();
  await expect(faits(page)).toHaveCount(1);
  // meanwhile, in another window
  const autre = { ...faite(jour), id: 'autre', debut: Date.parse(jour), duree: 300 };
  await garderFaites(page, [{ ...autre, id: `autre-${autre.debut.toString(36)}` }]);
  await ouvrirCalendrier(page);
  await calendrier(page).locator('.ligne').click();
  await page.getByRole('button', { name: 'Séance du jour' }).click();
  await expect.poll(async () => (await lireGardees(page)).map((s) => [s.duree, s.compte]).sort()).toEqual([[300, true], [900, false]]);
  // seen here too when the person comes back to this one
  await revenir(page);
  await expect(calendrier(page).locator('.liste li')).toHaveCount(2);
});

/** The session under way as it would be written down a moment before the app is closed. */
const quitterA = async (page: Page, quand: (e: EnCours, fin: number) => Partial<EnCours>) => {
  await page.locator('.soleil').click();
  await expect(page.locator('.app.joue')).toBeVisible();
  await page.locator('.soleil').click();
  await expect(page.locator('.app.arrete')).toBeVisible();
  const e = await lu<EnCours>(page, '/#encours');
  const fin = OUVERTURE + e.seance.etapes.reduce((a, x) => a + x.prep + x.duree, 0);
  await page.evaluate((e) => localStorage.setItem('/#encours', JSON.stringify(e)), { ...e, ...quand(e, fin) });
  await page.reload();
};
test('closed while the last bowl rings, the session is done', async ({ page }) => {
  await quitterA(page, (e, fin) => ({ t: fin + 1, faits: e.seance.etapes.map((x) => x.duree) }));
  await expect(page.locator('.app.repos')).toBeVisible();
  await expect(faits(page)).toHaveCount(1);
  expect(await lireGardees(page)).toMatchObject([{ compte: true }]);
  expect(await lu(page, '/#encours')).toBeNull();
});
test('closed just before, it waits for its end', async ({ page }) => {
  await quitterA(page, (e, fin) => ({ t: fin - 5, faits: e.seance.etapes.map((x) => x.duree - 5) }));
  await expect(page.locator('.app.arrete')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Quitter la séance' })).toBeVisible();
});

test('an exercise changed by hand stays so, unless an update has changed it too', async ({ page }) => {
  type Voulue = { retouche: { seance: { etapes: { phases: { id: string }[] }[] } } };
  const prevue = page.getByRole('button', { name: 'Annuler les changements' });
  const ouvrir = () => page.locator('.dujour').click();
  await ouvrir();
  const lignes = page.locator('.liste .ligne');
  const n = await lignes.count();
  await lignes.nth(2).click();
  await page.getByRole('button', { name: 'Retirer' }).click();
  await expect(lignes).toHaveCount(n - 1);
  await page.reload();
  await ouvrir();
  await expect(prevue).toBeVisible();
  await expect(lignes).toHaveCount(n - 1);
  const voulue = await lu<Voulue>(page, '/#aujourdhui');
  voulue.retouche.seance.etapes[0].phases[0].id = 'ancienne';
  await page.evaluate((d) => localStorage.setItem('/#aujourdhui', JSON.stringify(d)), voulue);
  await page.reload();
  await ouvrir();
  await expect(lignes).toHaveCount(n);
  await expect(prevue).toHaveCount(0);
});

test('a choice made in another window is seen at once, and not undone by the next one made here', async ({ page, context }) => {
  const autre = await context.newPage();
  await autre.goto('./');
  await autre.getByRole('button', { name: 'Réglages' }).click();
  await autre.getByText('Mon profil').click();
  await autre.getByRole('group', { name: 'Minutes par jour' }).getByRole('button', { name: '25' }).click();
  await expect(page.locator('.dujour')).toContainText('25 min');
  await page.locator('.dujour').click();
  await page.getByRole('group', { name: 'Accessoires sous la main' }).getByRole('button').first().click();
  await expect(autre.getByRole('group', { name: 'Minutes par jour' }).getByRole('button', { name: '25' })).toHaveAttribute('aria-pressed', 'true');
  expect(await lu(page, '/#reglages')).toMatchObject({ minutes: 25, materiel: [] });
});

test('a session gone on with in another window is not undone by the one left paused here', async ({ page, context }) => {
  await page.locator('.soleil').click();
  await expect(page.locator('.app.joue')).toBeVisible();
  await page.locator('.soleil').click();
  await expect(page.locator('.app.arrete')).toBeVisible();
  const autre = await context.newPage();
  await autre.goto('./');
  await expect(autre.locator('.app.arrete')).toBeVisible();
  // further there: further here
  const e = await lu<EnCours>(page, '/#encours');
  const ecrire = (p: Partial<EnCours>) => autre.evaluate((v) => localStorage.setItem('/#encours', JSON.stringify(v)), { ...e, ...p });
  await ecrire({ t: 100, faits: [e.seance.etapes[0].duree, 20] });
  await page.getByRole('button', { name: 'Quitter la séance' }).click();
  await expect(page.getByRole('dialog')).toContainText('Vous avez fait 1 min');
  await page.goBack();
  await autre.reload();
  // ended there: here too, and the whole of it is kept
  await autre.locator('.soleil').click();
  await expect(autre.locator('.app.joue')).toBeVisible();
  await autre.keyboard.press('Escape');
  await autre.getByRole('button', { name: 'Quitter la séance' }).click();
  await autre.getByRole('button', { name: 'Compter comme séance du jour' }).click();
  await expect(page.locator('.app.repos')).toBeVisible();
  await revenir(page);
  await expect(faits(page)).toHaveCount(1);
  expect(await lireGardees(page)).toHaveLength(1);
});
test('on a device that keeps nothing, a paused session is still there when the person comes back', async ({ page }) => {
  await page.evaluate(() => {
    Storage.prototype.getItem = Storage.prototype.setItem = () => {
      throw new Error('refused');
    };
  });
  await page.locator('.soleil').click();
  await expect(page.locator('.app.joue')).toBeVisible();
  await page.locator('.soleil').click();
  await expect(page.locator('.app.arrete')).toBeVisible();
  await revenir(page);
  await page.waitForTimeout(300);
  await expect(page.locator('.app.arrete')).toBeVisible();
});
test('a file with a day that does not exist leaves the calendar as it was', async ({ page }) => {
  const importer = async (l: unknown[]) => {
    await page.getByRole('button', { name: 'Réglages' }).click();
    await page.locator('input[type=file]').setInputFiles({ name: 'a.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ app: 'aplomb', historique: l })) });
  };
  const jour = await jourDe(page);
  await importer([faite(jour), { ...faite(jour), id: 'x', jour: `${jour.slice(0, 8)}99` }]);
  await expect(page.locator('.pied')).toContainText('1 séance ajoutée');
  await page.getByRole('button', { name: 'Fermer' }).click();
  await ouvrirCalendrier(page);
  await expect(calendrier(page).locator('.liste li')).toHaveCount(1);
});
