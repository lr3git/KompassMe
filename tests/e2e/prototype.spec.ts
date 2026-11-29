import { test, expect } from '@playwright/test';

test('prototype: a child can do a whole session without dead ends', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/prototype/');
  await page.getByRole('button', { name: /Mia/ }).click();
  await expect(page.getByRole('heading', { name: 'Hallo Mia!' })).toBeVisible();
  await page.getByRole('button', { name: "Los geht's" }).click();
  for (let i = 0; i < 30; i++) {
    if (await page.getByRole('heading', { name: /Super gemacht/ }).count()) break;
    const got = page.getByRole('button', { name: 'Verstanden' });
    if (await got.count()) {
      await got.click();
      continue;
    }
    const tiles = page.locator('button.k-tile:not([disabled])');
    const input = page.locator('input.k-input');
    const pad = page.locator('.k-pad__key');
    if (await pad.count()) {
      await pad.first().click();
      await page.getByRole('button', { name: 'Prüfen', exact: true }).click();
    } else if (await input.count()) {
      await input.fill('Test');
      await page.getByRole('button', { name: 'Prüfen', exact: true }).click();
    } else if (await tiles.count()) {
      const n = await tiles.count();
      for (let k = 0; k < n; k++) {
        const t = page.locator('button.k-tile:not([disabled])').first();
        if (!(await t.count())) break;
        await t.click();
        if (await page.getByRole('status').count()) break;
      }
      const check = page.getByRole('button', { name: 'Prüfen', exact: true });
      if (await check.count()) await check.click();
    }
    await page.getByRole('button', { name: 'Weiter' }).click();
  }
  await expect(page.getByRole('heading', { name: /Super gemacht/ })).toBeVisible();
  expect(errors).toEqual([]);
});

test('prototype: the parent flow finds errors in pasted chat text', async ({ page }) => {
  await page.goto('/prototype/');
  await page.getByRole('button', { name: 'Eltern', exact: true }).click();
  await page.getByRole('button', { name: /Gedrückt halten/ }).press('Enter');
  await page.locator('input').fill('12');
  await page.getByRole('button', { name: 'Öffnen' }).click();
  await expect(page.getByRole('heading', { name: 'Stolpersteine' })).toBeVisible();
  await page.getByRole('button', { name: 'Lernpaket hinzufügen' }).click();
  await page.getByRole('button', { name: 'Beispiel mit Fehlern' }).click();
  await page.getByRole('button', { name: 'Prüfen', exact: true }).click();
  await expect(page.getByText('Die App hat 2 Stellen gefunden')).toBeVisible();
  await page.getByRole('button', { name: 'Neue Antwort einfügen' }).click();
  await page.getByRole('button', { name: 'Beispiel ohne Fehler' }).click();
  await page.getByRole('button', { name: 'Prüfen', exact: true }).click();
  await expect(page.getByText(/„Der Wald“ ist in Ordnung/)).toBeVisible();
});

test('prototype: every studio step is reachable', async ({ page }) => {
  await page.goto('/prototype/');
  await page.getByRole('button', { name: 'Lern-Studio' }).click();
  await page.getByRole('button', { name: 'Weiter', exact: true }).click();
  await page.getByRole('button', { name: 'Lesen starten' }).click();
  await page.getByRole('button', { name: 'Karten prüfen' }).click({ timeout: 10000 });
  await page.getByRole('button', { name: 'Weiter zur Kontrolle' }).click();
  await page.getByRole('button', { name: 'Weiter', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Lernpaket speichern' })).toBeVisible();
});
