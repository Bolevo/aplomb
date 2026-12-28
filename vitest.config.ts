import { defineConfig } from 'vitest/config';

export default defineConfig({ test: { include: ['{app,exercices,personnage,audio,encyclopedie}/**/*.test.{ts,js}'], environment: 'node', testTimeout: 20_000 } });
