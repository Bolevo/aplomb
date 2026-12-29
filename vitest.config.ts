import { defineConfig } from 'vitest/config';

// One limit for all, against a test that never ends: it does not measure speed, as GitHub's machines take twice as long some days.
export default defineConfig({ test: { include: ['{app,exercices,personnage,audio,encyclopedie}/**/*.test.{ts,js}'], environment: 'node', testTimeout: 120_000 } });
