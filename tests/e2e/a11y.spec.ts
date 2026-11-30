import { test, expect, type Page } from '@playwright/test';
import { createRequire } from 'node:module';
import { addPack, golden, openParent, quelle, setup, url } from './helpers.ts';

const axePath = createRequire(import.meta.url).resolve('axe-core/axe.min.js');

/** Runs axe on the current screen (WCAG 2.1 A and AA) and returns the violations. */
async function axe(page: Page, where: string) {
  await page.addScriptTag({ path: axePath });
  const v = await page.evaluate(async () => {
    // @ts-expect-error axe is injected above
    const r = await window.axe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
    });
    return r.violations.map(
      (x: { id: string; nodes: { target: string[] }[] }) =>
        `${x.id}: ${x.nodes.map((n) => n.target.join(' ')).join(', ')}`,
    );
  });
  expect(v, `axe on ${where}`).toEqual([]);
}

test('no accessibility violations on the main screens', async ({ page }) => {
  test.setTimeout(90000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(url('&ohne-stimme'));
  await axe(page, 'setup');
  await setup(page);
  await axe(page, 'empty home');
  await openParent(page);
  await addPack(page, { file: golden('sonnensystem') }, { date: '2026-12-10' });
  await addPack(page, { text: quelle('lernwoerter') });
  await axe(page, 'Lernpakete');
  await page.getByRole('button', { name: 'Fortschritt' }).click();
  await axe(page, 'Fortschritt');
  await page.getByRole('button', { name: 'Einstellungen' }).click();
  await axe(page, 'Einstellungen');
  await page.getByRole('button', { name: 'Zurück zu „Lernen“' }).click();
  await axe(page, 'home');
  await page.getByRole('button', { name: "Los geht's" }).click();
  await axe(page, 'new card');
  await page.getByRole('button', { name: 'Verstanden' }).click();
  await axe(page, 'question');
  await page.locator('.qview .k-tile').first().click();
  await axe(page, 'feedback');
});

test('keyboard only: a question can be answered and the round continues', async ({ page }) => {
  await page.goto(url('&ohne-stimme'));
  await setup(page);
  await openParent(page);
  await addPack(page, { file: golden('sonnensystem') });
  await page.getByRole('button', { name: 'Zurück zu „Lernen“' }).click();
  await page.getByRole('button', { name: "Los geht's" }).focus();
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Verstanden' }).focus();
  await page.keyboard.press('Enter');
  await page.locator('.qview .k-tile').first().focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.k-feedback')).toBeVisible();
  // "Weiter" takes the focus, so Enter moves on
  await expect(page.locator('.k-feedback').getByRole('button', { name: 'Weiter' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('.k-feedback')).toHaveCount(0);
});
