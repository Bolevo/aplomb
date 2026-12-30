import { defineConfig, devices } from '@playwright/test';

// Software 3D takes most of the time, and more than a small CI machine has: there, only the tests
// of the picture draw it. The others then also check that the app does without.
const son = '--autoplay-policy=no-user-gesture-required';
const avec3d = { launchOptions: { args: [son, '--enable-unsafe-swiftshader'] } };
const courant = process.env.CI ? { launchOptions: { args: [son, '--disable-3d-apis'] } } : avec3d;

const port = Number(process.env.PW_PORT) || 4180;
export default defineConfig({
  testDir: 'app/e2e',
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  retries: process.env.CI ? 1 : 0,
  timeout: 45_000,
  workers: 3,
  fullyParallel: true,
  webServer: { command: `npx vite preview --port ${port} --strictPort`, port, reuseExistingServer: true },
  use: {
    baseURL: `http://localhost:${port}/`,
    locale: 'fr-FR',
    screenshot: 'only-on-failure',
    timezoneId: 'Europe/Paris',
    // someone who has already said who they are (profil.spec.ts: someone who has not)
    storageState: { cookies: [], origins: [{ origin: `http://localhost:${port}`, localStorage: [{ name: '/#reglages', value: '{"profil":true}' }] }] },
  },
  // MOTEUR=webkit: the engine of Safari and of every browser on an iPhone. Apart, because it has to be
  // installed first (npx playwright install --with-deps webkit).
  projects: process.env.MOTEUR === 'webkit' ? [
    { name: 'safari', testMatch: /profil|seance|donnees|ecran|encyclopedie|stable|adresses|exercices|son|version/, use: { ...devices['iPhone 13'], deviceScaleFactor: 1 } },
  ] : [
    { name: 'telephone', testIgnore: /ecran|image|horsligne/, use: { ...devices['Pixel 7'], deviceScaleFactor: 1, ...courant } },
    { name: 'ecran', testMatch: /ecran/, use: { viewport: { width: 1440, height: 900 }, ...courant } },
    { name: 'image', testMatch: /image|horsligne/, use: { ...devices['Pixel 7'], deviceScaleFactor: 1, ...avec3d } },
  ],
});
