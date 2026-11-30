import { expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

export const DAY = '2026-12-01';
export const url = (extra = '') => `/?heute=${DAY}${extra}`;
export const golden = (name: string) => readFileSync(`tests/golden/${name}.pack.json`, 'utf8');
export const quelle = (name: string) => readFileSync(`examples/${name}/quelle.json`, 'utf8');

/** First start: name, age group, picture. */
export async function setup(page: Page, name = 'Mia', band = /8 oder 9/, animal = 'Eule') {
  await page.getByLabel('Name oder Spitzname').fill(name);
  await page.getByRole('button', { name: 'Weiter' }).click();
  await page.getByRole('radio', { name: band }).click();
  await page.getByRole('button', { name: 'Weiter' }).click();
  await page.getByRole('radio', { name: animal }).click();
  await page.getByRole('button', { name: "Los geht's" }).click();
  await expect(page.getByRole('heading', { name: `Hallo ${name}!` })).toBeVisible();
}

/** Opens "Für Eltern" through the lock: hold, then solve the sum. */
export async function openParent(page: Page) {
  await page.getByRole('button', { name: 'Für Eltern' }).click();
  const hold = page.getByRole('button', { name: 'Gedrückt halten zum Öffnen' });
  await hold.hover();
  await page.mouse.down();
  await page.waitForTimeout(2200);
  await page.mouse.up();
  const q = await page.getByText(/Wie viel ist \d+ \+ \d+\?/).textContent();
  const [, a, b] = /(\d+) \+ (\d+)/.exec(q!)!;
  await page.getByRole('textbox').fill(String(+a + +b));
  await page.getByRole('button', { name: 'Öffnen' }).click();
  await expect(page.getByRole('heading', { name: 'Für Eltern' })).toBeVisible();
}

/** Adds a pack from a file (finished .lernpaket) or pasted chat text. */
export async function addPack(
  page: Page,
  input: { file?: string; text?: string },
  opts: { date?: string; kids?: string[] } = {},
) {
  await page.getByRole('button', { name: 'Lernpakete' }).click();
  await page.getByRole('button', { name: 'Lernpaket hinzufügen' }).click();
  if (input.file)
    await page.getByLabel('Lernpaket-Datei auswählen').setInputFiles({
      name: 'paket.lernpaket',
      mimeType: 'application/json',
      buffer: Buffer.from(input.file),
    });
  else {
    await page.getByLabel('Antwort aus dem KI-Chat').fill(input.text!);
    await page.getByRole('button', { name: 'Prüfen', exact: true }).click();
  }
  await expect(page.getByText(/ist in Ordnung/)).toBeVisible();
  await page.getByRole('button', { name: 'Karten passen' }).click();
  for (const k of opts.kids || []) await page.getByRole('checkbox', { name: k }).check();
  if (opts.date) await page.getByLabel(/Wann ist der Test/).fill(opts.date);
  await page.getByRole('button', { name: 'Ins Regal stellen' }).click();
  await expect(page.getByText(/ist jetzt im Regal/)).toBeVisible();
}

/** Answers every question of a round (right or wrong does not matter) until "Super gemacht". */
export async function playRound(page: Page, max = 160) {
  for (let i = 0; i < max; i++) {
    // every picture on the screen must really show (an SVG without its namespace would not)
    const broken = await page.evaluate(() =>
      [...document.images]
        .filter((im) => im.complete && im.naturalWidth === 0)
        .map((im) => im.alt || im.src.slice(0, 40)),
    );
    expect(broken, 'pictures that do not show').toEqual([]);
    if (await page.getByRole('heading', { name: /Super gemacht/ }).isVisible()) return i;
    const next = page.locator('.k-feedback').getByRole('button', { name: 'Weiter' });
    if (await next.isVisible()) {
      await next.click();
      continue;
    }
    const gotIt = page.getByRole('button', { name: 'Verstanden' });
    if (await gotIt.isVisible()) {
      await gotIt.click();
      continue;
    }
    const check = page.getByRole('button', { name: 'Prüfen', exact: true });
    const answer = page.getByLabel('Deine Antwort');
    if (await answer.isVisible()) {
      await expect(answer).toBeEnabled({ timeout: 6000 });
      await answer.fill('Antwort');
      await check.click();
      continue;
    }
    const pad = page.locator('.k-pad__key', { hasText: /^1$/ });
    if (await pad.isVisible()) {
      await pad.click();
      await check.click();
      continue;
    }
    const tile = page.locator('.qview .k-tile:not([disabled])').first();
    if (await tile.isVisible()) {
      await tile.click();
      if ((await check.isVisible()) && (await check.isEnabled())) await check.click();
      continue;
    }
    await page.waitForTimeout(100);
  }
  throw new Error('Die Runde wurde nicht fertig.');
}
