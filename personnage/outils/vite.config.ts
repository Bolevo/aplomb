import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
// Page used to look at the movements: npx vite --config personnage/outils/vite.config.ts
export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)), cacheDir: fileURLToPath(new URL('../../node_modules/.vite-personnage', import.meta.url)),
  server: { port: 5199, strictPort: true, fs: { allow: [fileURLToPath(new URL('../..', import.meta.url))] } },
});
