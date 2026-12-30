import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, noterErreurs, rouvrir, test, USUELLE, type Page } from './essai';
import { faite, garderFaites, jourDe } from './historique';

test.use({ serviceWorkers: 'block' });
const erreurs: string[] = [];
test.beforeEach(async ({ page }) => {
  erreurs.length = 0;
  noterErreurs(page, erreurs);
  await page.goto('./');
});
test.afterEach(() => expect(erreurs).toEqual([]));

const DEBOUT = new Set((JSON.parse(readFileSync(join(import.meta.dirname, '../../exercices/donnees/exercices.json'), 'utf8')) as { id: string; position: string }[]).filter((e) => e.position === 'debout').map((e) => e.id));
const garde = (p: Page) => p.evaluate(() => JSON.parse(localStorage.getItem('/#reglages') ?? '{}'));
const ouvrirSeance = (p: Page) => p.locator('.dujour').click();
const type = (p: Page, nom: string) => p.getByRole('group', { name: 'Type de séance' }).getByRole('button', { name: nom, exact: true });
const frequence = (p: Page, nom: string) => p.getByRole('combobox', { name: `${nom} : fréquence`, exact: true });

test.describe('the first time', () => {
  test.use({ storageState: { cookies: [], origins: [] } });
  test('the app asks who the person is, once', async ({ page }) => {
    const profil = page.getByRole('dialog', { name: 'Votre profil' });
    await expect(profil).toBeVisible();
    const voir = profil.getByRole('button', { name: 'Voir ma séance' });
    await expect(profil.getByRole('button', { name: 'En forme' })).toHaveAttribute('aria-pressed', 'true'); // the usual choices are made
    await profil.getByRole('button', { name: 'Je me dépasse' }).click();
    await profil.getByRole('button', { name: 'Muscles et abdos' }).click();
    await expect(profil.getByRole('button', { name: 'Tapis' })).toHaveAttribute('aria-pressed', 'true'); // nearly everyone has one: only who has none says so
    await profil.getByRole('button', { name: 'Poids légers' }).click();
    await profil.getByRole('group', { name: 'Minutes par jour' }).getByRole('button', { name: '20' }).click();
    await voir.click();
    await expect(profil).toBeHidden();
    expect(await garde(page)).toMatchObject({ profil: true, niveau: 2, accent: 'muscle', materiel: ['poids'], tapis: true, minutes: 20 });
    await expect(page.locator('.dujour')).toContainText('20 min Muscles et abdos');
    await rouvrir(page);
    await expect(page.locator('.app.repos')).toBeVisible();
    await expect(profil).toBeHidden();
  });
  test('the usual choices are enough: one touch, and the session starts at the next', async ({ page }) => {
    await page.getByRole('button', { name: 'Voir ma séance' }).click();
    await expect(page.locator('.dujour')).toContainText(`15 min ${USUELLE.nom}`);
    expect(await garde(page)).toMatchObject({ profil: true });
    await page.locator('.soleil').click();
    await expect(page.locator('.app.joue')).toBeVisible();
  });
  test('after an exercise shown by a link and pulled away, the question is in its place', async ({ page }) => {
    await page.goto('./#exercice=planche');
    await page.reload();
    await expect(page.getByRole('dialog', { name: 'Les exercices' })).toBeVisible();
    await page.waitForTimeout(600);
    const b = (await page.locator('.tapis .poignee').boundingBox())!;
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2, b.y + 250, { steps: 5 });
    await page.mouse.up();
    const profil = page.getByRole('dialog', { name: 'Votre profil' });
    const bas = async () => Math.round(((await profil.boundingBox()) ?? { y: 0, height: 0 }).y + ((await profil.boundingBox()) ?? { height: 0 }).height) - page.viewportSize()!.height;
    await expect.poll(bas).toBeLessThanOrEqual(0);
  });
  test('with a remote, Enter is enough', async ({ page }) => {
    await expect(page.getByRole('dialog', { name: 'Votre profil' })).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(page.locator('.app.repos')).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.keyboard.press('Enter');
    await expect(page.locator('.app.joue')).toBeVisible();
  });
});

test('another kind of session, for today only', async ({ page }) => {
  await ouvrirSeance(page);
  await type(page, 'Mobilité et souplesse').click();
  await page.getByRole('button', { name: '10', exact: true }).click();
  await page.keyboard.press('Escape');
  await expect(page.locator('.dujour')).toContainText('10 min Mobilité et souplesse');
  expect(await garde(page)).toEqual({ profil: true }); // nothing of it in the profile
  // still there when the app is opened again
  await rouvrir(page);
  await ouvrirSeance(page);
  await expect(type(page, 'Mobilité et souplesse')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: '10', exact: true })).toHaveAttribute('aria-pressed', 'true');
  // and gone the day after
  await page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('/#aujourdhui')!);
    localStorage.setItem('/#aujourdhui', JSON.stringify({ ...d, jour: '2026-01-01' }));
  });
  await page.reload();
  await ouvrirSeance(page);
  await expect(type(page, USUELLE.nom)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: '15', exact: true })).toHaveAttribute('aria-pressed', 'true');
});

test('the equipment of the profile is there by default, and changed for one session', async ({ page }) => {
  const accessoire = (nom: string) => page.getByRole('group', { name: 'Accessoires sous la main' }).getByRole('button', { name: nom });
  await page.evaluate(() => localStorage.setItem('/#reglages', '{"profil":true,"materiel":["poids"]}'));
  await page.reload();
  await ouvrirSeance(page);
  await expect(accessoire('Poids légers')).toHaveAttribute('aria-pressed', 'true');
  await accessoire('Poids légers').click();
  await accessoire('Élastique').click();
  await expect(accessoire('Poids légers')).toHaveAttribute('aria-pressed', 'false');
  expect((await garde(page)).materiel).toEqual(['poids']);
  await page.getByRole('button', { name: 'Annuler les changements' }).click();
  await expect(accessoire('Poids légers')).toHaveAttribute('aria-pressed', 'true');
  await expect(accessoire('Élastique')).toHaveAttribute('aria-pressed', 'false');
});

test('without a mat, for one session: everything is done standing, and the mat is back with the next one', async ({ page }) => {
  const tapis = page.getByRole('group', { name: 'Accessoires sous la main' }).getByRole('button', { name: 'Tapis' });
  const faits = async (): Promise<string[]> => {
    await page.keyboard.press('Escape');
    await page.locator('.soleil').click();
    await expect(page.locator('.app.joue')).toBeVisible();
    await page.keyboard.press('Escape'); // paused, it is written down
    await expect(page.locator('.app.arrete')).toBeVisible();
    return page.evaluate(() => JSON.parse(localStorage.getItem('/#encours')!).seance.etapes.map((e: { ex: string }) => e.ex));
  };
  // a profile from before the question was asked: there is a mat
  await page.evaluate(() => localStorage.setItem('/#reglages', '{"profil":true}'));
  await page.reload();
  await ouvrirSeance(page);
  await expect(tapis).toHaveAttribute('aria-pressed', 'true');
  await tapis.click();
  await expect(tapis).toHaveAttribute('aria-pressed', 'false');
  await type(page, 'Abdos').click();
  await page.keyboard.press('Escape');
  await rouvrir(page);
  await ouvrirSeance(page);
  await expect(tapis).toHaveAttribute('aria-pressed', 'false');
  expect((await garde(page)).tapis ?? true).toBe(true); // the profile keeps it
  const exs = await faits();
  expect(exs.length).toBeGreaterThan(8);
  expect(exs.filter((x) => !DEBOUT.has(x))).toEqual([]);
  // given up before anything was done, it is still there to change
  await page.getByRole('button', { name: 'Quitter la séance' }).click();
  await ouvrirSeance(page);
  await page.getByRole('button', { name: 'Annuler les changements' }).click();
  await expect(tapis).toHaveAttribute('aria-pressed', 'true');
  expect((await faits()).some((x) => !DEBOUT.has(x))).toBe(true);
});

test('starting again: the settings only, or everything', async ({ page }) => {
  const seances = () => page.locator('.semaine .fait');
  await expect(page.locator('.app.repos')).toBeVisible();
  await page.evaluate(() => localStorage.setItem('/#reglages', '{"profil":true,"accent":"pilates","voix":0.2,"exclus":["squat"]}'));
  await garderFaites(page, [faite(await jourDe(page))]); // the app's own day
  await page.reload();
  await expect(seances()).toHaveCount(1);
  const ouvrir = async () => {
    await page.getByRole('button', { name: 'Réglages' }).click();
    await expect(page.locator('.pied small')).toHaveText(/^[0-9a-f]{7}, \d+ \S+ \d{4}\D+\d\d:\d\d$/); // which version, and of when
    await page.getByText('Réinitialiser', { exact: true }).click();
  };
  await ouvrir();
  await expect(page.getByRole('button', { name: 'Tout effacer' })).toHaveCount(0); // nothing without a choice
  await page.getByRole('button', { name: /^Les réglages/ }).click();
  await page.getByRole('button', { name: 'Réinitialiser les réglages' }).click();
  await expect(page.getByRole('status')).toBeVisible();
  expect(await garde(page)).toMatchObject({ profil: true, accent: USUELLE.id, voix: 0.9, exclus: [] });
  await page.keyboard.press('Escape');
  await expect(seances()).toHaveCount(1);
  await ouvrir();
  await page.getByRole('button', { name: /^Tout/ }).click();
  await page.getByRole('button', { name: 'Tout effacer' }).click();
  await expect(page.getByRole('dialog', { name: 'Votre profil' })).toBeVisible();
  await expect(seances()).toHaveCount(0);
  await expect(page.getByRole('dialog').getByRole('button', { name: 'En forme' })).toHaveAttribute('aria-pressed', 'true');
});

test('a choice for a whole kind of exercise, a group, or one of them', async ({ page }) => {
  await page.getByRole('button', { name: 'Les exercices' }).click();
  await frequence(page, 'Jambes et fessiers').selectOption('jamais');
  await page.getByRole('button', { name: 'Jambes et fessiers', exact: true }).click();
  await expect(frequence(page, 'Cuisses et mollets')).toHaveValue('jamais');
  await frequence(page, 'Cuisses et mollets').selectOption('plus');
  await expect(frequence(page, 'Jambes et fessiers')).toHaveValue(''); // no longer all the same
  await page.getByRole('button', { name: 'Cuisses et mollets', exact: true }).click();
  await frequence(page, 'Chaise').selectOption('normal');
  await expect(frequence(page, 'Cuisses et mollets')).toHaveValue('');
  const { exclus, favoris } = await garde(page);
  expect(exclus.length).toBeGreaterThan(5);
  expect(favoris.length).toBeGreaterThan(3);
  expect([...exclus, ...favoris]).not.toContain('chaise');
  // the session of the day follows
  await page.keyboard.press('Escape');
  await page.locator('.soleil').click();
  await expect(page.locator('.app.joue')).toBeVisible();
  await page.keyboard.press('Escape'); // paused, it is written down
  await expect(page.locator('.app.arrete')).toBeVisible();
  const exs: string[] = await page.evaluate(() => JSON.parse(localStorage.getItem('/#encours')!).seance.etapes.map((e: { ex: string }) => e.ex));
  expect(exs.filter((x) => exclus.includes(x))).toEqual([]);
});

test('with every exercise put aside, the way back is one touch away', async ({ page }) => {
  await page.getByRole('button', { name: 'Les exercices' }).click();
  const noms = await page.locator('.categorie > .rang select').evaluateAll((l) => l.map((x) => x.getAttribute('aria-label')!));
  for (const n of noms) await page.getByRole('combobox', { name: n, exact: true }).selectOption('jamais');
  await page.keyboard.press('Escape');
  await page.locator('.soleil').click();
  await expect(page.getByRole('dialog', { name: 'Les exercices' })).toBeVisible();
});

test('the calendar shows what the sessions of the routine lean to, today’s and the next ones', async ({ page }) => {
  await expect(page.locator('.app.repos')).toBeVisible();
  await expect(page.locator('.dujour')).toHaveText(new RegExp(`^15 min ${USUELLE.nom}\\s*Personnaliser$`)); // never the theme: it would be taken for the whole session
  await page.locator('.semaine').click();
  const calendrier = page.getByRole('dialog', { name: 'Le calendrier' });
  const mots = calendrier.locator('.calendrier span small').filter({ hasText: /\S/ });
  await expect(calendrier.locator('span:has(.auj) small')).toHaveText(/^\S{3,8}$/);
  const ici = await mots.count();
  const suivant = calendrier.getByRole('button', { name: 'Mois suivant' });
  const ensuite = (await suivant.isEnabled()) ? (await suivant.click(), await mots.count()) : 0;
  expect(ici + ensuite).toBe(14);
  await page.goBack();
  // another kind of session, today only: always the same theme, not said again
  await ouvrirSeance(page);
  await expect(page.locator('.intitule')).toContainText('accent ');
  await type(page, 'Cardio').click();
  await expect(page.locator('.intitule')).not.toContainText('accent ');
});
