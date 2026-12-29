import { expect, test } from './essai';

// every size the app is used on: nothing cut, nothing on top of something else
const TAILLES = { s23: [384, 780], agrandi: [295, 610], se: [320, 568], seCouche: [568, 320], ipadCouche: [1024, 768], pixel: [412, 839], petit: [360, 600], couche: [854, 384], tablette: [820, 1180], portable: [1366, 768], tv: [1920, 1080], tv540: [960, 540] };
test.use({ serviceWorkers: 'block' });

for (const [nom, [width, height]] of Object.entries(TAILLES))
  test(`the layout holds: ${nom}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('./');
    await expect(page.locator('.app.repos')).toBeVisible();
    const controler = async (selecteurs: string[], separes: [string, string][] = []) => {
      // all boxes at one instant, once everything is on screen: a sentence can end between two measures
      const mesure = await page.waitForFunction((liste) => {
        const r = liste.map((s) => [s, document.querySelector(s)?.getBoundingClientRect()] as const);
        return r.every(([, x]) => x && x.width > 0 && x.height > 0) ? Object.fromEntries(r.map(([s, x]) => [s, { x: x!.x, y: x!.y, width: x!.width, height: x!.height }])) : null;
      }, [...new Set([...selecteurs, ...separes.flat()])], { timeout: 15_000 });
      const boites = (await mesure.jsonValue())!;
      const b = (s: string) => boites[s];
      for (const s of selecteurs) {
        const r = b(s);
        expect(r.x, `${s} left`).toBeGreaterThanOrEqual(-1);
        expect(r.y, `${s} top`).toBeGreaterThanOrEqual(-1);
        expect(r.x + r.width, `${s} right`).toBeLessThanOrEqual(width + 1);
        expect(r.y + r.height, `${s} bottom`).toBeLessThanOrEqual(height + 1);
      }
      for (const [x, y] of separes) {
        const p = b(x);
        const q = b(y);
        const couvre = Math.min(p.x + p.width, q.x + q.width) - Math.max(p.x, q.x) > 1 && Math.min(p.y + p.height, q.y + q.height) - Math.max(p.y, q.y) > 1;
        expect(couvre, `${x} over ${y}`).toBe(false);
      }
    };
    /** Everything has come where it goes, however slow the machine. */
    const arrive = (s = '.soleil') => page.waitForFunction((s) => !document.querySelector(s)!.getAnimations().some((a) => a.playState === 'running' || a.pending), s);
    await controler(['.soleil', '.dujour', '.haut', '.semaine', '.haut .icone:last-child'], [['.soleil', '.dujour'], ['.soleil', '.haut'], ['.place', '.soleil'], ['.place', '.dujour'], ['.place', '.semaine']]);
    expect(await page.evaluate(() => { const r = document.querySelector('.dujour')!.getBoundingClientRect(); return [...document.querySelectorAll('.dujour > *')].every((e) => { const x = e.getBoundingClientRect(); return x.top >= r.top && x.bottom <= r.bottom && x.right <= r.right; }); }), 'the plate holds its words').toBe(true);
    // an exercise chosen in the list: shown beside it, and one touch away
    await page.getByRole('button', { name: 'Les exercices' }).click();
    await page.evaluate(() => void (location.hash = 'exercice=charniere'));
    await arrive('.tapis');
    await expect(page.locator('.exercice .plus')).toBeVisible();
    await controler(['.place', '.p-exercices', '.p-exercices .fermer', '.valider button'], [['.place', '.p-exercices']]);
    expect(await page.evaluate(() => { const r = document.querySelector('.place')!.getBoundingClientRect(); return Math.min(r.width, r.height); })).toBeGreaterThan(Math.min(width, height) * 0.25);
    expect(await page.evaluate(() => [...document.querySelectorAll('.p-exercices *')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.className))).toEqual([]);
    await page.keyboard.press('Escape');
    // the session about to be changed: what begins it is always there, over nothing
    await page.locator('.dujour').click();
    await arrive('.tapis');
    await arrive();
    await page.getByRole('button', { name: '10', exact: true }).click(); // something to cancel
    await expect(page.locator('.annuler')).toBeVisible();
    await controler(['.p-seance', '.p-seance .fermer', '.annuler', '.soleil'], [['.soleil', '.p-seance .contenu'], ['.soleil', '.p-seance .fermer'], ['.p-seance .fermer', '.p-seance .contenu'], ['.annuler', '.p-seance .contenu'], ['.annuler', '.soleil'], ['.annuler', '.p-seance .fermer']]);
    expect(await page.evaluate(() => [...document.querySelectorAll('.soleil *, .annuler')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.className))).toEqual([]);
    await page.locator('.soleil').click();
    await expect(page.locator('.app.joue')).toBeVisible();
    await arrive();
    await controler(['.soleil', '.titre', '.mot', '.bande', '.coin'], [['.soleil', '.mot'], ['.soleil', '.coin'], ['.soleil', '.titre'], ['.titre', '.mot'], ['.mot', '.bande'], ['.place', '.soleil'], ['.place', '.titre'], ['.place', '.mot'], ['.place', '.bande']]);
    await page.keyboard.press('Escape');
    await arrive();
    await controler(['.soleil', '.fiche', '.pause .degres', '.passer', '.duree', '.sorties', '.pause .bande'], [['.fiche', '.pause .degres'], ['.soleil', '.pause .degres'], ['.soleil', '.fiche'], ['.soleil', '.passer'], ['.soleil', '.duree'], ['.soleil', '.sorties'], ['.passer', '.duree'], ['.sorties', '.pause .bande']]);
    // no text wider than its box
    expect(await page.evaluate(() => [...document.querySelectorAll('.actions *, .passer *, .fiche')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.className))).toEqual([]);
  });

test('a browser too old is told so, instead of an empty wall', async ({ page }) => {
  await page.addInitScript(() => delete (Array.prototype as { findLastIndex?: unknown }).findLastIndex);
  await page.goto('./');
  await expect(page.getByText('Ce navigateur est trop ancien')).toBeVisible();
  await expect(page.locator('.app')).toHaveCount(0);
});
