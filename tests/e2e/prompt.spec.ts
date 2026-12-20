import { test, expect } from '@playwright/test';
import { assistantInstructions, makePrompt } from '../../packages/core/src/index.ts';
import { openParent, setup, url } from './helpers.ts';

test.beforeEach(async ({ page }) => {
  // record what the app copies (the real clipboard is not reachable in every test browser)
  await page.addInitScript(() => {
    const w = window as unknown as { copied: string[] };
    w.copied = [];
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async (t: string) => void w.copied.push(t) },
      configurable: true,
    });
  });
});

test('prompt builder: the copied prompt is exactly the generator output for the chosen settings', async ({
  page,
}) => {
  await page.goto(url());
  await setup(page, 'Mia', /10 oder 11/, 'Eule');
  await openParent(page);
  await page.getByRole('button', { name: 'Lernpakete' }).click();
  await page.getByRole('button', { name: 'Lernpaket hinzufügen' }).click();
  await page.getByRole('button', { name: 'Anleitung für den KI-Chat' }).click();
  await page.getByText('Lernwörter', { exact: true }).click();
  await page.getByLabel('Fach').fill('Deutsch');
  await page.getByLabel('Klasse (freiwillig)').fill('4. Klasse Volksschule');
  await page.getByLabel('Wie viele Seiten/Fotos?').fill('2');
  await page.getByLabel('Testtermin (freiwillig)').fill('2026-12-18');
  await page.getByRole('button', { name: 'Anleitung kopieren' }).click();
  await expect(page.getByRole('button', { name: 'Kopiert!' })).toBeVisible();
  const copied = await page.evaluate(() => (window as unknown as { copied: string[] }).copied);
  expect(copied).toEqual([
    makePrompt({
      kind: 'woerter',
      band: '10-11',
      subject: 'Deutsch',
      grade: '4. Klasse Volksschule',
      pages: 2,
      examDate: '2026-12-18',
    }),
  ]);
  // the saved-assistant instructions
  await page.getByText('Für öfter: einen KompassMe-Helfer einrichten').click();
  await page.getByRole('button', { name: 'Helfer-Anweisungen kopieren' }).click();
  const all = await page.evaluate(() => (window as unknown as { copied: string[] }).copied);
  expect(all[1]).toBe(assistantInstructions());
  // on to pasting the answer
  await page.getByRole('button', { name: 'Antwort einfügen' }).click();
  await expect(page.getByLabel('Antwort aus dem KI-Chat')).toBeFocused();
});
