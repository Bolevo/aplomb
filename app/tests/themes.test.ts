import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import * as exercices from '../../exercices/index';

test('each theme has its colour, and the exercises are put away under the same themes', () => {
  const css = readFileSync(new URL('../src/themes.css', import.meta.url), 'utf8');
  const colores = [...css.matchAll(/\[data-theme='(.+?)'\]/g)].map((m) => m[1]);
  const themes = exercices.THEMES.map((t) => t.id);
  expect([...colores].sort()).toEqual([...themes].sort());
  for (const c of exercices.CATEGORIES) expect(themes).toContain(c.id);
  for (const id of Object.keys(exercices.EXERCICES)) expect(themes).toContain(exercices.themeDeExercice(id));
  for (const t of exercices.THEMES) expect(t.court.length).toBeLessThanOrEqual(8);
});
