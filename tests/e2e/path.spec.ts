import { test, expect } from '@playwright/test';
import { addPack, golden, openParent, playRound, setup, url } from './helpers.ts';

test('Meine Karte: path with topic stops, rocks after mistakes, "Steine wegräumen" round', async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.goto(url());
  await setup(page);
  await openParent(page);
  await addPack(page, { file: golden('sonnensystem') }, { date: '2026-12-10' });
  await page.getByRole('button', { name: 'Zurück zu „Lernen“' }).click();
  await page.getByRole('button', { name: 'Meine Karte' }).click();
  await page.getByRole('button', { name: /Sonnensystem/ }).click();
  await expect(page.getByRole('img', { name: /Dein Weg: 0 von \d+ Schritten/ })).toBeVisible();
  await expect(page.locator('.rock')).toHaveCount(0);
  // Answering at random leaves mistakes, so rocks appear (a few rounds make that near certain).
  for (let r = 0; r < 4 && (await page.locator('.rock').count()) === 0; r++) {
    await page.getByRole('button', { name: 'Zurück' }).click();
    await page.getByRole('button', { name: 'Heute' }).click();
    const go = page.getByRole('button', { name: /Los geht's|Noch eine Runde/ });
    await go.click();
    await playRound(page);
    await page.getByRole('button', { name: 'Meine Karte' }).click();
  }
  const rock = page.getByRole('button', { name: /^Stein bei .* wegräumen$/ }).first();
  await expect(rock).toBeVisible();
  await rock.click();
  // a short round: at most five questions, then back on the map
  const progress = await page.getByText(/Frage 1 von (\d)/).textContent();
  expect(Number(/von (\d)/.exec(progress!)![1])).toBeLessThanOrEqual(5);
  for (let i = 0; i < 30; i++) {
    if (await page.getByRole('heading', { name: 'Meine Karte' }).isVisible()) break;
    const next = page.locator('.k-feedback').getByRole('button', { name: 'Weiter' });
    if (await next.isVisible()) await next.click();
    else {
      await page.locator('.qview .k-tile:not([disabled])').first().click();
      const check = page.getByRole('button', { name: 'Prüfen', exact: true });
      if ((await check.isVisible()) && (await check.isEnabled())) await check.click();
    }
  }
  await expect(page.getByRole('heading', { name: 'Meine Karte' })).toBeVisible();
});

test('a test date inside the pack is suggested when adding it', async ({ page }) => {
  await page.goto(url());
  await setup(page);
  await openParent(page);
  const pack = JSON.parse(golden('sonnensystem'));
  pack.pack.examDate = '2026-12-12';
  await page.getByRole('button', { name: 'Lernpakete' }).click();
  await page.getByRole('button', { name: 'Lernpaket hinzufügen' }).click();
  await page.getByLabel('Lernpaket-Datei auswählen').setInputFiles({
    name: 'paket.lernpaket',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(pack)),
  });
  await expect(page.getByText(/2 Papieraufgaben zum Ausdrucken/)).toBeVisible();
  await page.getByRole('button', { name: 'Karten passen' }).click();
  await expect(page.getByLabel(/Wann ist der Test/)).toHaveValue('2026-12-12');
});
