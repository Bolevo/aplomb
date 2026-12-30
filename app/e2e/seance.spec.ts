import { expect, noterErreurs, test, type Page } from './essai';
import { faite, garderFaites, jourDe, lireGardees } from './historique';

test.use({ serviceWorkers: 'block' });
const erreurs: string[] = [];
test.beforeEach(async ({ page }) => {
  erreurs.length = 0;
  noterErreurs(page, erreurs);
  await page.goto('./');
  await expect(page.locator('.app.repos')).toBeVisible();
});
test.afterEach(() => expect(erreurs).toEqual([]));

const soleil = (p: Page) => p.locator('.soleil');
const joue = (p: Page) => expect(p.locator('.app.joue')).toBeVisible();
const arrete = (p: Page) => expect(p.locator('.app.arrete')).toBeVisible();
const repos = (p: Page) => expect(p.locator('.app.repos')).toBeVisible();
/** Skips to a step's effort, and lets a little of it play. */
const effort = async (p: Page, secondes = 3) => {
  await expect(p.locator('.app.effort')).toBeVisible({ timeout: 30_000 });
  await p.waitForTimeout(secondes * 1000);
};

test('one touch starts, the sun or the plate of the words pause, the picture does nothing', async ({ page }) => {
  await soleil(page).click();
  await joue(page);
  await expect(soleil(page).locator('b')).toHaveText(/^\d+$/);
  await expect(page.locator('.titre h1')).not.toBeEmpty();
  const avant = Number(await soleil(page).locator('b').textContent());
  await expect.poll(async () => Number(await soleil(page).locator('b').textContent())).toBeLessThan(avant);
  await page.mouse.click(200, 450); // the picture: by accident
  await page.waitForTimeout(300);
  await joue(page);
  await page.locator('.mot').click();
  await arrete(page);
  await expect(page.locator('.fiche h1')).toBeVisible();
  await soleil(page).click();
  await joue(page);
  await soleil(page).click();
  await arrete(page);
});

test('during a session, the sound is set without stopping it, and nothing else', async ({ page }) => {
  await soleil(page).click();
  await joue(page);
  await page.getByRole('button', { name: 'Son', exact: true }).click();
  const panneau = page.getByRole('dialog', { name: 'Le son' });
  await panneau.getByRole('slider', { name: 'Voix' }).fill('0.3');
  await expect(panneau.getByText('Mon profil')).toHaveCount(0);
  await joue(page);
  await page.getByRole('button', { name: 'Fermer' }).click();
  await joue(page);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('/#reglages')!).voix)).toBe(0.3);
  await soleil(page).click();
  await arrete(page);
  await expect(page.getByRole('button', { name: /réglages/i })).toHaveCount(0);
});

const enCours = (p: Page) => p.evaluate(() => JSON.parse(localStorage.getItem('/#encours')!) as { t: number; seance: { minutes: number; etapes: { ex: string; duree: number }[] } });

test('what the sheet shows is what goes on, and one button cancels the changes', async ({ page }) => {
  await soleil(page).click();
  await joue(page);
  await page.keyboard.press('ArrowRight');
  await effort(page);
  await soleil(page).click();
  await arrete(page);
  const avant = await enCours(page);
  const nom = await page.locator('.fiche h1').textContent();
  const changer = async () => {
    await page.getByRole('button', { name: 'Autre exercice' }).click();
    await expect(page.locator('.fiche h1')).not.toHaveText(nom!);
    await page.getByRole('button', { name: 'Cinq minutes de plus' }).click();
    await page.getByRole('button', { name: 'Passer' }).click();
  };
  const annuler = page.getByRole('button', { name: 'Annuler les changements' });
  await expect(annuler).toHaveCount(0);
  await changer();
  // closed at that moment, the app comes back to what was really under way
  expect(await enCours(page)).toMatchObject({ t: avant.t, seance: avant.seance });
  await annuler.click();
  await expect(page.locator('.fiche h1')).toHaveText(nom!);
  await expect(annuler).toHaveCount(0);
  await soleil(page).click();
  await joue(page);
  await expect(page.locator('.titre h1')).toHaveText(nom!);
  await soleil(page).click();
  await arrete(page);
  expect((await enCours(page)).seance).toEqual(avant.seance);
  await changer();
  const nouveau = await page.locator('.fiche h1').textContent();
  await page.goBack(); // closes the sheet, as the sun does
  await joue(page);
  await expect(page.locator('.titre h1')).toHaveText(nouveau!);
  await soleil(page).click();
  await arrete(page);
  expect((await enCours(page)).seance.minutes).toBe(avant.seance.minutes + 5);
});

/** A finger that slides, from the middle of an element. */
const glisser = async (p: Page, selecteur: string, dy: number) => {
  const b = (await p.locator(selecteur).boundingBox())!;
  const x = b.x + b.width / 2;
  const y = b.y + b.height / 2;
  await p.mouse.move(x, y);
  await p.mouse.down();
  await p.mouse.move(x, y + dy / 2, { steps: 4 });
  await p.mouse.move(x, y + dy, { steps: 4 });
  await p.mouse.up();
};
test('sheets are pulled up and pulled down', async ({ page }) => {
  await glisser(page, '.dujour', -120);
  await expect(page.getByRole('dialog', { name: 'La séance' })).toBeVisible();
  await page.waitForTimeout(600);
  await glisser(page, '.tapis .poignee', 200);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await repos(page);
  await soleil(page).click();
  await joue(page);
  await expect(page.locator('.mot')).toBeVisible();
  await glisser(page, '.mot', -120);
  await arrete(page);
  await page.waitForTimeout(500);
  await glisser(page, '.pause .poignee', 200);
  await joue(page);
});

test('easier and harder are always there, and say what they give', async ({ page }) => {
  await soleil(page).click();
  await joue(page);
  await soleil(page).click();
  await arrete(page);
  for (let i = 0; i < 4; i++) {
    for (const nom of ['Plus facile', 'Plus dur']) {
      const b = page.getByRole('button', { name: nom });
      await expect(b).toBeEnabled();
      const promis = (await b.locator('small').textContent())!;
      await b.click();
      const apres = `${await page.locator('.fiche h1').textContent()} ${await page.locator('.fiche .cote').textContent()}`;
      expect(apres).toContain(promis.split(', ')[0]);
    }
    await page.getByRole('button', { name: 'Passer' }).click();
  }
});

test('after a pause in the effort, time to get back into place', async ({ page }) => {
  await soleil(page).click();
  await joue(page);
  await effort(page, 1);
  await page.keyboard.press('Escape');
  await arrete(page);
  await soleil(page).click();
  await expect(page.locator('.soleil.creux b')).toHaveText(/^[3-5]$/);
  await expect(page.locator('.joue .soleil:not(.creux) b')).toHaveText(/^\d\d$/, { timeout: 12_000 });
});

test('closed in the middle, the session is found where it was', async ({ page }) => {
  await soleil(page).click();
  await joue(page);
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(1200);
  const nom = await page.locator('.titre h1').textContent();
  await page.reload();
  await arrete(page);
  await expect(page.locator('.fiche h1')).toHaveText(nom!);
  await soleil(page).click();
  await joue(page);
  await expect(page.locator('.titre h1')).toHaveText(nom!);
});

test('the days: this week at a glance, and the month', async ({ page }) => {
  const jour = await jourDe(page);
  const avant = new Date(Date.parse(`${jour}T12:00:00Z`) - 40 * 864e5).toISOString().slice(0, 10);
  await garderFaites(page, [avant, jour].map((j) => faite(j, { accent: 'souplesse' })));
  await page.reload();
  await expect(page.locator('.semaine')).toHaveText('LMMJVSD');
  await expect(page.locator('.semaine .fait')).toHaveCount(1);
  await expect(page.locator('.semaine .auj')).toHaveClass(/fait/);
  await page.getByRole('button', { name: /^1 jour cette semaine/ }).click();
  const calendrier = page.getByRole('dialog', { name: 'Le calendrier' });
  await expect(calendrier.locator('.fait')).toHaveText(String(Number(jour.slice(8))));
  await expect(calendrier.locator('.ligne')).toContainText('Mobilité et souplesse 15 min');
  while (!(await calendrier.locator('h2').textContent())!.includes(new Intl.DateTimeFormat('fr-FR', { month: 'long', timeZone: 'UTC' }).format(new Date(avant)).slice(1))) await page.getByRole('button', { name: 'Mois précédent' }).click();
  await expect(calendrier.locator('.fait')).toHaveText(String(Number(avant.slice(8))));
  await expect(page.getByRole('button', { name: 'Mois précédent' })).toBeDisabled();
});

test('from a month to come, the calendar comes back to this one, with nothing done yet', async ({ page }) => {
  await page.clock.setFixedTime('2026-12-28T12:00:00');
  await page.goto('./');
  await page.locator('.semaine').click();
  const mois = page.getByRole('dialog', { name: 'Le calendrier' }).locator('h2');
  const [avant, apres] = ['Mois précédent', 'Mois suivant'].map((name) => page.getByRole('button', { name }));
  await expect(mois).toHaveText(/décembre/i);
  await expect(avant).toBeDisabled();
  await apres.click();
  await expect(mois).toHaveText(/janvier/i);
  await expect(apres).toBeDisabled();
  await avant.click();
  await expect(mois).toHaveText(/décembre/i);
});

test('the back button goes one level up', async ({ page }) => {
  await page.locator('.dujour').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await repos(page);
  await soleil(page).click();
  await joue(page);
  await page.waitForTimeout(300);
  await page.goBack();
  await arrete(page);
  await page.getByRole('button', { name: 'Quitter la séance' }).click();
  await repos(page);
});

test('stopping early: the person decides if it counts', async ({ page }) => {
  await page.locator('.dujour').click();
  await page.getByRole('button', { name: '5', exact: true }).click();
  await page.keyboard.press('Escape');
  await expect(page.locator('.dujour')).toContainText('5 min');
  await soleil(page).click();
  await joue(page);
  await effort(page, 12);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Quitter la séance' }).click();
  await page.getByRole('button', { name: 'Garder sans la compter' }).click();
  await repos(page);
  expect(await lireGardees(page)).toMatchObject([{ compte: false }]);
  await expect(page.locator('.semaine .fait')).toHaveCount(0);
  await expect(page.locator('.soleil.creux')).toHaveCount(0);
});

test('done to the end: the day is marked, one word is asked, another session is ready', async ({ page }) => {
  await page.locator('.dujour').click();
  await page.getByRole('button', { name: '5', exact: true }).click();
  await page.keyboard.press('Escape');
  await soleil(page).click();
  await joue(page);
  await effort(page, 4);
  const n = await page.locator('.bande i').count();
  for (let i = 0; i < 2 * n + 1 && !(await page.locator('.app.repos').count()); i++) await page.keyboard.press('ArrowRight');
  await repos(page);
  await expect(page.locator('.dujour')).toBeVisible();
  await expect.poll(async () => (await lireGardees(page)).length).toBe(1);
});

test('a session made one’s own is begun from where it is changed, or kept for later', async ({ page }) => {
  const plaque = page.locator('.dujour');
  await expect(plaque).toContainText('Personnaliser');
  // touched twice in a row, as some do: only opened
  const { x, y, width, height } = (await plaque.boundingBox())!;
  for (const _ of [1, 2]) {
    await page.mouse.click(x + width / 2, y + height / 2);
    await page.waitForTimeout(250);
  }
  await page.waitForTimeout(500);
  await repos(page);
  const panneau = page.getByRole('dialog', { name: 'La séance' });
  await expect(soleil(page)).toHaveText('Lancer 15 min');
  await panneau.getByRole('button', { name: '10', exact: true }).click();
  await expect(soleil(page)).toHaveText('Lancer 10 min');
  // kept, and said on the first screen
  await panneau.getByRole('button', { name: 'OK' }).click();
  await expect(panneau).toHaveCount(0);
  await repos(page);
  await expect(plaque).toContainText('10 min');
  await expect(plaque).toContainText('Séance personnalisée');
  // begun as the panel shows it
  await plaque.click();
  await page.locator('.ligne').first().click();
  await panneau.getByRole('button', { name: 'Retirer' }).click();
  const premier = await page.locator('.ligne > span').first().textContent();
  await page.getByRole('button', { name: /^Lancer/ }).click();
  await joue(page);
  await expect(panneau).toHaveCount(0);
  await expect(page.locator('.titre h1')).toHaveText(premier!);
  await soleil(page).click();
  await arrete(page);
  expect((await enCours(page)).seance.minutes).toBeLessThan(10);
});

test('an exercise can be replaced or taken out, and the session planned brought back', async ({ page }) => {
  await page.locator('.dujour').click();
  const noms = page.locator('.ligne span');
  const avant = await noms.allTextContents();
  await page.locator('.ligne').nth(1).click();
  await page.getByRole('button', { name: 'Remplacer' }).click();
  await expect(noms.nth(1)).not.toHaveText(avant[1]);
  await page.getByRole('button', { name: 'Retirer' }).click();
  await expect(noms).toHaveCount(avant.length - 1);
  // kept when the app is opened again
  const apres = await noms.allTextContents();
  await page.reload();
  await page.locator('.dujour').click();
  expect(await noms.allTextContents()).toEqual(apres);
  await page.getByRole('button', { name: 'Annuler les changements' }).click();
  await expect(noms).toHaveText(avant);
  await expect(page.getByRole('button', { name: 'Annuler les changements' })).toHaveCount(0);
});

test('the media buttons (notification, headset) drive the session', async ({ page }) => {
  await page.addInitScript(() => {
    const h: Record<string, (d: object) => void> = {};
    (window as unknown as { media: typeof h }).media = h;
    MediaSession.prototype.setActionHandler = (a, f) => void (h[a] = f as (d: object) => void);
  });
  await page.reload();
  await soleil(page).click();
  await joue(page);
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => [navigator.mediaSession.playbackState, !!navigator.mediaSession.metadata?.title])).toEqual(['playing', true]);
  const presser = (a: string) => page.evaluate((x) => (window as unknown as { media: Record<string, (d: object) => void> }).media[x]({ action: x }), a);
  await presser('pause');
  await arrete(page);
  await expect.poll(() => page.evaluate(() => navigator.mediaSession.playbackState)).toBe('paused');
  await presser('play');
  await joue(page);
  const nom = await page.locator('.titre h1').textContent();
  await presser('nexttrack');
  await presser('nexttrack');
  await expect(page.locator('.titre h1')).not.toHaveText(nom!);
});

test('the next exercise asked for while the sounds are still coming is the one that begins', async ({ page }) => {
  let laisser = () => {};
  const attendre = new Promise<void>((ok) => (laisser = ok));
  await page.route('**/*.mp3', (r) => attendre.then(() => r.continue()));
  await soleil(page).click();
  await joue(page);
  const titre = page.locator('.titre h1');
  const premier = await titre.textContent();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect(titre).not.toHaveText(premier!);
  const choisi = await titre.textContent();
  laisser();
  const compte = async () => Number(await soleil(page).locator('b').textContent());
  const avant = await compte();
  await expect.poll(compte).toBeLessThan(avant);
  await expect(titre).toHaveText(choisi!);
});

test('longer or shorter while paused', async ({ page }) => {
  await soleil(page).click();
  await joue(page);
  await page.waitForTimeout(500);
  await page.keyboard.press('Escape');
  const reste = async () => parseInt((await page.locator('.duree span').textContent())!.replace(/\D+/, ''));
  const a = await reste();
  await page.getByRole('button', { name: 'Cinq minutes de plus' }).click();
  await expect.poll(reste).toBeGreaterThan(a + 2);
  await page.getByRole('button', { name: 'Cinq minutes de moins' }).click();
  await page.getByRole('button', { name: 'Cinq minutes de moins' }).click();
  await expect.poll(reste).toBeLessThan(a - 2);
});
