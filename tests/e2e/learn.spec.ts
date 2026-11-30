import { test, expect } from '@playwright/test';
import { addPack, golden, openParent, playRound, quelle, setup, url } from './helpers.ts';

test('a whole round over the Sonnensystem pack, saved across a reload', async ({ page }) => {
  test.setTimeout(90000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url());
  await setup(page);
  await expect(page.getByText('Noch kein Lernpaket da.')).toBeVisible();
  await openParent(page);
  await addPack(page, { file: golden('sonnensystem') }, { date: '2026-12-10' });
  await page.getByRole('button', { name: 'Zurück zu „Lernen“' }).click();
  await expect(page.getByRole('heading', { name: 'Sonnensystem' })).toBeVisible();
  await expect(page.getByText('Test in 9 Tagen')).toBeVisible();
  await page.getByRole('button', { name: "Los geht's" }).click();
  const steps = await playRound(page);
  expect(steps).toBeGreaterThan(5);
  await expect(page.getByText(/Du hast heute \d+ Fragen geübt/)).toBeVisible();
  await page.getByRole('button', { name: 'Zurück zum Regal' }).click();
  // Wrong answers come back the same day until everything of today's plan has been met.
  for (let r = 0; r < 25; r++) {
    const again = page.getByRole('button', { name: "Los geht's" });
    if (!(await again.isVisible())) break;
    await again.click();
    await playRound(page);
    await page.getByRole('button', { name: 'Zurück zum Regal' }).click();
  }
  await expect(page.getByText('Für heute ist alles geübt.')).toBeVisible();
  await expect(page.getByText('1 Tag Lernfeuer')).toBeVisible();
  await page.reload();
  await expect(page.getByText('Für heute ist alles geübt.')).toBeVisible();
  await openParent(page);
  await expect(page.getByRole('heading', { name: 'Stolpersteine' })).toBeVisible();
  await expect(page.getByText(/% sicher/).first()).toBeVisible();
  await expect(page.getByText(/letzte 14 Tage · 1 Tage geübt/)).toBeVisible();
  expect(errors).toEqual([]);
});

test('Lernwörter: article, letters and the rule are shown; maths shows the worked solution', async ({
  page,
}) => {
  await page.goto(url('&ohne-stimme'));
  await setup(page);
  await openParent(page);
  await addPack(page, { text: 'Hier ist das Paket:\n```json\n' + quelle('lernwoerter') + '\n```' });
  await addPack(page, { text: quelle('mathe') });
  await page.getByRole('button', { name: 'Zurück zu „Lernen“' }).click();
  // Lernwörter first: a new word card shows the article and plural from the material.
  await page.getByRole('button', { name: 'Freies Üben' }).click();
  await page.getByRole('button', { name: /Lernwörter Woche 12/ }).click();
  await expect(page.getByText('Neues Lernwort')).toBeVisible();
  await expect(page.locator('.bigword').first()).toHaveText(/^(der|die|das) |^[a-zß]+$/);
  await playRound(page);
  // Maths: a wrong answer shows the steps.
  await page.getByRole('button', { name: 'Zurück zum Regal' }).click();
  await page.getByRole('button', { name: 'Freies Üben' }).click();
  await page.getByRole('button', { name: /Einmaleins/ }).click();
  for (let i = 0; i < 60; i++) {
    const gotIt = page.getByRole('button', { name: 'Verstanden' });
    if (await gotIt.isVisible()) await gotIt.click();
    const pad = page.locator('.k-pad__key', { hasText: /^0$/ });
    if (await pad.isVisible()) {
      await pad.click();
      await page.getByRole('button', { name: 'Prüfen', exact: true }).click();
      await expect(page.getByText("So geht's Schritt für Schritt:")).toBeVisible();
      return;
    }
    const tile = page.locator('.qview .k-tile:not([disabled])').first();
    if (await tile.isVisible()) {
      await tile.click();
      const fb = page.locator('.k-feedback');
      if ((await fb.textContent())?.includes('Noch nicht ganz')) {
        // a wrong choice explains the calculation
        await expect(fb).toContainText('=');
        return;
      }
      await fb.getByRole('button', { name: 'Weiter' }).click();
    }
  }
  throw new Error('Keine falsche Matheantwort zum Prüfen.');
});

test('a typed Lernwort with a wrong capital names the rule', async ({ page }) => {
  test.setTimeout(90000);
  await page.goto(url('&ohne-stimme'));
  await setup(page);
  await openParent(page);
  // A one-word list, so the second level comes on the next day.
  const one = JSON.parse(quelle('lernwoerter'));
  one.topics[0].units = one.topics[0].units.filter((u: { word: string }) => u.word === 'Fahrrad');
  one.sources[0].parts = one.sources[0].parts.slice(0, 1);
  await addPack(page, { text: JSON.stringify(one) });
  await page.getByRole('button', { name: 'Zurück zu „Lernen“' }).click();
  // Day 1: learn the word and answer its first question right.
  await page.getByRole('button', { name: "Los geht's" }).click();
  await page.getByRole('button', { name: 'Verstanden' }).click();
  await page
    .locator('.qview .k-tile', { hasText: /^(Fahrrad|das|Fahrräder)$/ })
    .first()
    .click();
  await page.locator('.k-feedback').getByRole('button', { name: 'Weiter' }).click();
  // Day 2: level 2. The kind of question is picked at random, so start until it is the spelling one.
  await page.goto(url('&ohne-stimme').replace('2026-12-01', '2026-12-02'));
  for (let i = 0; i < 40; i++) {
    await page.getByRole('button', { name: "Los geht's" }).click();
    if (await page.locator('.masked').isVisible()) {
      await expect(page.locator('.masked')).toHaveText(/^das /);
      await page.getByLabel('Deine Antwort').fill('das fahrrad');
      await page.getByRole('button', { name: 'Prüfen', exact: true }).click();
      await expect(page.getByText('Nomen schreibt man groß.')).toBeVisible();
      await expect(page.locator('.k-letters')).toBeVisible();
      return;
    }
    await page.getByRole('button', { name: 'Pause' }).click();
  }
  throw new Error('Keine getippte Rechtschreibfrage erschienen.');
});
