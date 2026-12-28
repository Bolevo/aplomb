// The `test` of the files that also run in WebKit, Safari's engine.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test as base, type Page } from '@playwright/test';

export { expect, type Page } from '@playwright/test';
export const test = base.extend({
  context: async ({ context, browserName }, use) => {
    // Chromium is started without 3D (playwright.config.ts); WebKit has no such switch
    if (browserName === 'webkit')
      await context.addInitScript(() => {
        const lire = HTMLCanvasElement.prototype.getContext as (this: HTMLCanvasElement, type: string, options?: unknown) => RenderingContext | null;
        HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, options?: unknown) {
          return type.startsWith('webgl') ? null : lire.call(this, type, options);
        } as typeof HTMLCanvasElement.prototype.getContext;
      });
    await use(context);
  },
});

/** The routine every one begins with, by the name the data gives it. */
export const USUELLE = (JSON.parse(readFileSync(join(import.meta.dirname, '../../exercices/donnees/reglages.json'), 'utf8')) as { accents: { id: string; nom: string; profil?: boolean }[] }).accents.find((a) => a.profil)!;

/** Errors of the page. WebKit also reports the files still on their way when the page is loaded again. */
export const noterErreurs = (page: Page, erreurs: string[]) =>
  page.on('pageerror', (e) => {
    if (!e.message.endsWith('due to access control checks.')) erreurs.push(e.message);
  });

/** Opens the app again, once the panel just closed has stepped back in the history: that would cancel it. */
export async function rouvrir(page: Page) {
  await page.waitForFunction(() => !history.state?.garde);
  await page.reload();
}
