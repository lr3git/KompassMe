import { test } from 'node:test';
import assert from 'node:assert/strict';
import { colors, contrast, contrastPairs, tokensCss } from '../src/tokens.ts';

for (const theme of ['light', 'dark'] as const)
  for (const [fg, bg] of contrastPairs)
    test(`contrast ${theme}: ${fg} on ${bg} meets WCAG AA`, () => {
      const c = contrast(colors[theme][fg], colors[theme][bg]);
      assert.ok(c >= 4.5, `${fg} on ${bg} in ${theme}: ${c.toFixed(2)}:1`);
    });

test('the CSS has both themes, both densities and reduced motion', () => {
  const css = tokensCss();
  for (const s of [
    '--ink:',
    "data-theme='dark'",
    '.density-child',
    '.density-parent',
    'prefers-reduced-motion',
    'prefers-color-scheme',
  ])
    assert.ok(css.includes(s), s);
});
