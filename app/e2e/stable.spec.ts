// What is touched, and everything around it, stays where it is: a button, a message or a sentence that
// changes does not move the rest. Only what opens or folds may move what comes after it.
import type { ElementHandle } from '@playwright/test';
import { expect, test, USUELLE, type Page } from './essai';
import { faite, garderFaites, jourDe } from './historique';

const TAILLES = { telephone: [384, 780], petit: [320, 568], couche: [854, 384], portable: [1366, 768] };
test.use({ serviceWorkers: 'block' });

type Poignee = ElementHandle<Node> | null;
/** Touches `b`, in the middle of the screen, then says how far it went, and what else moved or changed size among
 *  what can be touched and was there before. `sauf`: what is meant to. */
async function mesurer(p: Page, b: Poignee, sauf = '') {
  await b!.evaluate((e) => (e as HTMLElement).scrollIntoView({ block: 'center' }));
  await pose(p);
  await b!.evaluate((touche, sauf) => {
    const l = [...document.querySelectorAll<HTMLElement>('button, summary, a[href], select, input[type=range]')].filter((e) => e.checkVisibility({ visibilityProperty: true }) && !(sauf && e !== touche && e.closest(sauf)));
    Object.assign(window, { avant: l.map((e) => ({ e, touche: e === touche, nom: (e.getAttribute('aria-label') ?? e.textContent)!.slice(0, 40), r: e.getBoundingClientRect() })) });
  }, sauf);
  await (b as ElementHandle<HTMLElement>).click();
  await pose(p);
  return p.evaluate(() => {
    const { avant } = window as unknown as { avant: { e: HTMLElement; touche: boolean; nom: string; r: DOMRect }[] };
    let y = 0;
    const bouge = avant.flatMap(({ e, touche, nom, r }) => {
      if (!e.checkVisibility({ visibilityProperty: true })) return [];
      const s = e.getBoundingClientRect();
      const d = [s.left - r.left, s.top - r.top, s.width - r.width, s.height - r.height].map(Math.round);
      if (touche) y = d[1];
      return d.some((x) => Math.abs(x) > 1) ? [`${nom} ${d.join(' ')}`] : [];
    });
    return { y, bouge };
  });
}
const nomme = (p: Page, nom: string | RegExp) => p.getByRole('button', { name: nom, exact: typeof nom === 'string' }).first().elementHandle();
/** Nothing at all moves. */
async function rienNeBouge(p: Page, b: Poignee, sauf = '') {
  expect((await mesurer(p, b, sauf)).bouge, (await b!.textContent()) ?? '').toEqual([]);
}
/** What opens, or folds another, leaves the line touched where it is; or takes it up, when what it holds
 *  would have been out of sight. */
async function resteSousLeDoigt(p: Page, b: Poignee) {
  const { y } = await mesurer(p, b);
  expect(y, (await b!.textContent()) ?? '').toBeLessThanOrEqual(1);
  const r = (await (b as ElementHandle<HTMLElement>).boundingBox())!;
  expect(r.y).toBeGreaterThan(0);
}
/** Everything is where it goes: nothing slides or scrolls any more. */
const pose = (p: Page) =>
  p.evaluate(
    () =>
      new Promise<void>((ok) => {
        let vu = '';
        let n = 0;
        const voir = () => {
          const ici = [...document.querySelectorAll('button, summary')].map((e) => { const r = e.getBoundingClientRect(); return `${r.x},${r.y},${r.width}`; }).join();
          n = ici === vu ? n + 1 : 0;
          vu = ici;
          if (n < 6) requestAnimationFrame(voir);
          else ok();
        };
        voir();
      }),
  );
/** Every button of these groups, one after the other. */
async function toutToucher(p: Page, groupes: string, sauf = '') {
  for (const b of await p.locator(`${groupes} button`).elementHandles()) await rienNeBouge(p, b, sauf);
}

for (const [nom, [width, height]] of Object.entries(TAILLES))
  test.describe(nom, () => {
    test.use({ viewport: { width, height } });
    const ouvrir = async (page: Page) => {
      await page.goto('./');
      await expect(page.locator('.app.repos')).toBeVisible();
    };

    test.describe('the first time', () => {
      test.use({ storageState: { cookies: [], origins: [] } });
      test('the welcome', async ({ page }) => {
        await ouvrir(page);
        await toutToucher(page, '.profil [role=group]');
      });
    });
    test('the settings', async ({ page }) => {
      await ouvrir(page);
      await page.getByRole('button', { name: 'Réglages' }).click();
      await toutToucher(page, '.contenu > [role=group]');
      const plier = (texte: string) => page.locator('summary', { hasText: texte }).elementHandle();
      await resteSousLeDoigt(page, await plier('Mon profil'));
      await toutToucher(page, '.profil [role=group]');
      await resteSousLeDoigt(page, await plier('Mon profil'));
      await resteSousLeDoigt(page, await plier('Réinitialiser'));
      await toutToucher(page, '.reinitialiser [role=group]');
      for (const x of [/^Les réglages/, 'Réinitialiser les réglages']) await rienNeBouge(page, await nomme(page, x));
      await expect(page.getByRole('status')).toBeVisible();
    });
    test('the session of the day', async ({ page }) => {
      await ouvrir(page);
      await page.locator('.dujour').click();
      await toutToucher(page, '.contenu > [role=group]', '.liste');
      // one line, then one further down: the first one folds
      for (const n of [1, 3, 2]) await resteSousLeDoigt(page, await page.locator('.liste .ligne').nth(n).elementHandle());
      const degres = page.locator('.liste .degres button:enabled');
      for (let n = 0; n < (await degres.count()); n++) await rienNeBouge(page, await degres.nth(n).elementHandle(), '.liste li:has(.plus) ~ li, .degres + .choix');
      await rienNeBouge(page, await nomme(page, 'Revenir à la séance prévue'), '.liste');
    });
    test('the exercises: the list does not move when another way of doing one is chosen', async ({ page }) => {
      await ouvrir(page);
      await page.getByRole('button', { name: 'Les exercices' }).click();
      for (const x of ['Abdos', 'Gainage', 'Planche']) await resteSousLeDoigt(page, await nomme(page, x));
      const variantes = page.getByRole('group', { name: 'Du plus facile au plus dur' }).getByRole('button');
      expect(await variantes.count()).toBeGreaterThan(3);
      for (const b of await variantes.elementHandles()) {
        await rienNeBouge(page, b, 'li:has(.plus) ~ li, .plus > :not([role=group])');
        await expect(page.locator('.exercice > .rang [aria-expanded=true]')).toHaveText('Planche');
      }
      await resteSousLeDoigt(page, await page.locator('.exercice:has(.plus) + li + li > .rang button').elementHandle());
      await expect(page.locator('.exercice .plus')).toBeInViewport();
      for (const x of ['Gainage', 'Abdos']) await resteSousLeDoigt(page, await nomme(page, x));
    });
    test('the calendar', async ({ page }) => {
      await ouvrir(page);
      const jour = await jourDe(page);
      await garderFaites(page, [0, 1, 2, 33].map((n) => faite(new Date(Date.parse(jour) - n * 864e5).toISOString().slice(0, 10), { accent: USUELLE.id })));
      await page.reload();
      await page.locator('.semaine').click();
      for (const x of ['Mois précédent', 'Mois suivant']) await rienNeBouge(page, await nomme(page, x), '.liste');
      const lignes = page.locator('.liste .ligne');
      for (const n of [0, 1]) await resteSousLeDoigt(page, await lignes.nth(n).elementHandle());
      await rienNeBouge(page, await nomme(page, 'Séance du jour'));
    });
    test('the session under way', async ({ page }) => {
      await ouvrir(page);
      await page.locator('.soleil').click();
      await expect(page.locator('.app.joue')).toBeVisible();
      const boite = (s: string) => page.locator(s).evaluate((e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width].map(Math.round); });
      const la = async () => (await pose(page), [await boite('.soleil'), await boite('.coin')]);
      const ici = await la();
      await page.keyboard.press('Escape');
      await expect(page.locator('.app.arrete')).toBeVisible();
      for (const x of ['Plus facile', 'Plus dur', 'Autre exercice', 'Autre exercice', 'Passer', 'Passer', 'Passer', 'Autre exercice', 'Plus dur', 'Exercice précédent', 'Cinq minutes de plus', 'Cinq minutes de moins', 'Annuler les changements'])
        await rienNeBouge(page, await nomme(page, new RegExp(`^${x}`)));
      for (let i = 0; i < 4; i++) await rienNeBouge(page, await nomme(page, /^Passer/));
      await page.locator('.soleil').click();
      await expect(page.locator('.app.joue')).toBeVisible();
      expect(await la()).toEqual(ici);
    });
  });
