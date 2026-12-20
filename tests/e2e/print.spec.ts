import { test, expect } from '@playwright/test';
import { addPack, golden, openParent, quelle, setup, url } from './helpers.ts';

test.beforeEach(async ({ page }) => {
  // The test cannot press the real print dialog; it records that printing was asked for.
  await page.addInitScript(() => {
    (window as unknown as { printed: number }).printed = 0;
    window.print = () => {
      (window as unknown as { printed: number }).printed++;
    };
  });
});

test('Drucken: choose sheets, preview, print with answer sheet, enter results afterwards', async ({
  page,
}) => {
  test.setTimeout(60000);
  await page.goto(url());
  await setup(page);
  await openParent(page);
  await addPack(page, { text: quelle('lernwoerter') });
  await page
    .locator('.k-card', { hasText: 'Lernwörter Woche 12' })
    .getByRole('button', { name: 'Drucken' })
    .click();
  await expect(page.getByRole('heading', { name: 'Drucken: Lernwörter Woche 12' })).toBeVisible();
  for (const name of [
    'Heute auf Papier',
    'Lernwörter abschreiben',
    'Lückenwörter',
    'Wörter-Tabelle',
    'Papieraufgaben',
  ])
    await expect(page.getByLabel(new RegExp(name))).toBeVisible();
  await page.getByLabel(/Lückenwörter/).check();
  await expect(page.locator('.preview .p-answers')).toHaveCount(0);
  await page.getByLabel(/Lösungsblatt mitdrucken/).check();
  // the preview now shows the answer sheet under the sheet
  await expect(page.locator('.preview .p-title').first()).toHaveText('Lernwörter abschreiben');
  await expect(page.locator('.preview .p-answers .p-title')).toHaveText(
    'Lösungen: Lernwörter abschreiben',
  );
  await page.getByRole('button', { name: '2', exact: true }).click();
  await expect(page.locator('.preview .p-title').first()).toHaveText('Lückenwörter');
  await page.getByRole('button', { name: 'Drucken', exact: true }).click();
  // the sheets and the answer sheets are on the print page
  await expect(page.locator('#print-root .p-page')).toHaveCount(4);
  await expect(page.locator('#print-root')).toContainText('Lösungen: Lückenwörter');
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { printed: number }).printed))
    .toBe(1);

  // results are optional; entering two of them counts them as practice
  await page.getByRole('button', { name: 'Eintragen' }).first().click();
  await page.getByRole('button', { name: 'Aufgabe 1 richtig' }).click();
  await page.getByRole('button', { name: 'Aufgabe 2 falsch' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Eintragen' }).click();
  await expect(page.getByText('2 Ergebnisse eingetragen.')).toBeVisible();
  await page.getByRole('button', { name: 'Fortschritt' }).click();
  await expect(page.getByText(/letzte 14 Tage · 1 Tage geübt/)).toBeVisible();
});

test('library: grouped by subject, archive after the test date, search', async ({ page }) => {
  test.setTimeout(60000);
  await page.goto(url());
  await setup(page);
  await openParent(page);
  await addPack(page, { file: golden('sonnensystem') }, { date: '2026-12-10' });
  await addPack(page, { text: quelle('lernwoerter') });
  await addPack(page, { text: quelle('mathe') });
  const old = JSON.parse(golden('formen-fakt'));
  old.pack.subject = 'Sachunterricht';
  await addPack(page, { file: JSON.stringify(old) }, { date: '2026-12-02' });
  // two days later the Wasserkreislauf test is over (give the last save a moment first)
  await page.waitForTimeout(500);
  await page.goto(url().replace('2026-12-01', '2026-12-03'));
  await page.getByRole('button', { name: 'Für Eltern' }).click();
  await page.getByRole('button', { name: /Zurück zu/ }).click();
  await openParent(page);
  await page.getByRole('button', { name: 'Lernpakete' }).click();
  await expect(page.locator('.libhead').first()).toHaveText('Deutsch');
  await expect(page.getByRole('heading', { name: 'Mathematik' })).toBeVisible();
  await expect(page.getByText(/Archiv – Test vorbei \(1\)/)).toBeVisible();
  await page.getByLabel('Lernpakete suchen').fill('mathe');
  await expect(page.locator('.k-card h3')).toHaveCount(1);
  await expect(page.locator('.k-card h3')).toHaveText('Einmaleins und Plus');
});
