import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import preact from '@preact/preset-vite';
import { defineConfig, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { ecrire } from './encyclopedie/page';
import { repository } from './package.json';

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));

/** The commit the app is built from, as a <meta> of the page: shown, small, in the settings. In the
 *  page and not in the scripts, whose names (hence the phones' caches) depend on their content. */
function appVersion(): Plugin {
  const git = (...a: string[]) => {
    try {
      return execFileSync('git', a, { cwd: here('.'), encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    } catch {
      return '';
    }
  };
  const content = `${git('rev-parse', '--short=7', 'HEAD') || 'locale'} ${git('log', '-1', '--format=%cI') || new Date().toISOString()}`;
  return { name: 'version', transformIndexHtml: () => [{ tag: 'meta', attrs: { name: 'version', content }, injectTo: 'head' }] };
}

/** Where the project lives, for the pages that lead to it (`|depot|`): the repository being built on GitHub, so that a
 *  copy leads to itself; elsewhere, the one of package.json. */
const DEPOT = process.env.GITHUB_REPOSITORY || repository.replace('github:', '');
const echappe = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const adresse = (): Plugin => ({ name: 'adresse', transformIndexHtml: { order: 'pre', handler: (html) => html.replaceAll('|depot|', echappe(DEPOT)) } });

/** The app never reads `tete` (only Python voice tooling does): strip it from the bundled copy. */
function voixLegere(): Plugin {
  return {
    name: 'voix-legere',
    enforce: 'pre',
    transform(code, id) {
      if (!id.replace(/\\/g, '/').endsWith('/audio/voix/index.json')) return;
      const brut = JSON.parse(code) as Record<string, Record<string, unknown>>;
      const leger = Object.fromEntries(Object.entries(brut).map(([k, v]) => {
        const { tete: _, ...reste } = v;
        return [k, reste];
      }));
      return { code: JSON.stringify(leger), map: null };
    },
  };
}

/** The encyclopedia is written from the data each time it is asked for: its whole text is in the page. */
function encyclopedie(): Plugin {
  return {
    name: 'encyclopedie',
    transformIndexHtml: {
      order: 'post', // the pictures are not files of the build (encyclopedie/nanou.ts)
      handler(html, { path }) {
        if (!path.endsWith('/encyclopedie.html')) return;
        const parties = ecrire();
        return html.replace(/\|(\w+)\|/g, (_, nom: keyof typeof parties) => parties[nom]);
      },
    },
  };
}
/** Read online only: too heavy to be kept on every phone in advance. */
const EN_LIGNE = ['encyclopedie.html', 'assets/encyclopedie-*', 'nanou/**'];

export default defineConfig({
  root: here('app'),
  base: './',
  plugins: [
    preact(),
    appVersion(),
    adresse(),
    voixLegere(),
    encyclopedie(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: [],
      includeManifestIcons: false,
      workbox: {
        // the sounds are not precached (tens of MB): each file is kept the first time it is read,
        // and son/horsLigne.ts reads them all, quietly, once the app is there
        globPatterns: ['**/*.{js,css,html,svg,png,webp,woff2,json,glb,bin,ktx2,txt}'],
        globIgnores: EN_LIGNE,
        navigateFallbackDenylist: [/\/encyclopedie\.html/],
        maximumFileSizeToCacheInBytes: 12 * 1024 * 1024,
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            // names carry a hash of their content: a file never changes under its name
            urlPattern: /\/assets\/[^?#]+\.(?:mp3|m4a|ogg|opus|wav)$/,
            handler: 'CacheFirst',
            options: { cacheableResponse: { statuses: [200] } }, // son/horsLigne.ts takes away those no longer used
          },
        ],
      },
      manifest: {
        name: 'Aplomb',
        short_name: 'Aplomb',
        description: 'Quinze minutes par jour : pilates, renforcement, abdominaux, souplesse.',
        lang: 'fr',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#23706f',
        theme_color: '#23706f',
        categories: ['health', 'fitness'],
        icons: [
          { src: 'icone-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icone-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icone-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: 'icone.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
        ],
      },
    }),
  ],
  build: {
    outDir: here('dist'),
    emptyOutDir: true,
    // the oldest browsers served; index.html tells the others
    target: ['chrome97', 'safari15.4', 'firefox104'],
    assetsInlineLimit: 0,
    license: { fileName: 'licences.txt' }, // the texts the libraries ask to be handed on with them; the help leads there
    chunkSizeWarningLimit: 1200,
    rolldownOptions: { input: { main: here('app/index.html'), aide: here('app/aide.html'), encyclopedie: here('app/encyclopedie.html') } },
  },
  server: { host: true, fs: { allow: [here('.')] } },
  preview: { host: true },
});
