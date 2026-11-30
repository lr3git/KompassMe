import { test, expect } from '@playwright/test';
import { addPack, golden, openParent, playRound, setup, url } from './helpers.ts';

test('two children: own progress, opens on "Wer lernt heute?", visible switch button', async ({
  page: first,
}) => {
  test.setTimeout(60000);
  let page = first;
  await page.goto(url());
  await setup(page, 'Mia', /8 oder 9/, 'Eule');
  await openParent(page);
  await page.getByRole('button', { name: 'Einstellungen' }).click();
  await page.getByRole('button', { name: 'Kind hinzufügen' }).click();
  await page.getByLabel('Name oder Spitzname').fill('Jonas');
  await page.getByRole('button', { name: 'Weiter' }).click();
  await page.getByRole('radio', { name: /6 oder 7/ }).click();
  await page.getByRole('button', { name: 'Weiter' }).click();
  await page.getByRole('radio', { name: 'Fuchs' }).click();
  await page.getByRole('button', { name: 'Speichern' }).click();
  await expect(page.getByText('Jonas ist dabei.')).toBeVisible();
  await addPack(page, { file: golden('sonnensystem') }, { kids: ['Mia', 'Jonas'] });
  await page.getByRole('button', { name: 'Zurück zu „Lernen“' }).click();

  // Mia practises a round
  await page.getByRole('button', { name: "Los geht's" }).click();
  await playRound(page);
  await page.getByRole('button', { name: 'Zurück zum Regal' }).click();

  // the visible switch button leads to "Wer lernt heute?"
  await page.getByRole('button', { name: 'Mia – Kind wechseln' }).click();
  await expect(page.getByRole('heading', { name: 'Wer lernt heute?' })).toBeVisible();
  await page.getByRole('button', { name: /Jonas/ }).click();
  await expect(page.getByRole('heading', { name: 'Hallo Jonas!' })).toBeVisible();
  await expect(page.getByRole('button', { name: "Los geht's" })).toBeVisible();
  await expect(page.getByText(/Lernfeuer/)).toHaveCount(0);

  // the child changes their own picture
  await page.getByRole('button', { name: 'Mein Bild ändern' }).click();
  await page.getByRole('radio', { name: 'Pinguin' }).click();
  await page.getByRole('radio', { name: 'Flieder' }).click();
  await page.getByRole('button', { name: 'Speichern' }).click();
  await expect(page.getByRole('button', { name: 'Mein Bild ändern' })).toContainText('Pinguin');

  // a new start of the app with two children asks who is learning
  const again = await page.context().newPage();
  await again.goto(url());
  await expect(again.getByRole('heading', { name: 'Wer lernt heute?' })).toBeVisible();

  // the parent sees separate numbers
  await openParent(again);
  page = again;
  await expect(page.getByText(/letzte 14 Tage · 1 Tage geübt/)).toBeVisible();
  await page.getByRole('button', { name: 'Jonas' }).click();
  await expect(page.getByText('Noch nicht geübt.', { exact: false })).toBeVisible();
});

test('random tapping and typing does not open "Für Eltern"', async ({ page }) => {
  await page.goto(url());
  await setup(page);
  await page.getByRole('button', { name: 'Für Eltern' }).click();
  const hold = page.getByRole('button', { name: 'Gedrückt halten zum Öffnen' });
  // quick taps never complete the two-second hold
  for (let i = 0; i < 40; i++) await hold.click({ delay: 50 });
  await expect(page.getByText(/Wie viel ist/)).toHaveCount(0);
  // a child who holds long enough still meets the sum: random numbers do not solve it
  const box = await hold.boundingBox();
  await page.mouse.move(box!.x + 20, box!.y + 10);
  await page.mouse.down();
  await page.waitForTimeout(2200);
  await page.mouse.up();
  const input = page.getByRole('textbox');
  let rnd = 7;
  for (let i = 0; i < 60; i++) {
    rnd = (rnd * 37 + 11) % 100;
    const q = await page.getByText(/Wie viel ist (\d+) \+ (\d+)\?/).textContent();
    const [, a, b] = /(\d+) \+ (\d+)/.exec(q!)!;
    const guess = String(rnd === +a + +b ? rnd + 1 : rnd);
    await input.fill(guess);
    await input.press('Enter');
  }
  await expect(page.getByRole('heading', { name: 'Für Eltern' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Fortschritt' })).toHaveCount(0);
});

test('Familien-Sicherung: saved in one browser, restored identically in another', async ({
  page,
  browser,
}) => {
  test.setTimeout(60000);
  await page.goto(url());
  await setup(page, 'Mia');
  await openParent(page);
  await addPack(page, { file: golden('sonnensystem') }, { date: '2026-12-10' });
  await page.getByRole('button', { name: 'Zurück zu „Lernen“' }).click();
  await page.getByRole('button', { name: "Los geht's" }).click();
  await playRound(page);
  await page.getByRole('button', { name: 'Zurück zum Regal' }).click();
  await openParent(page);
  await expect(page.getByText(/noch keine Familien-Sicherung|Familien-Sicherung ist/)).toHaveCount(
    0,
  );
  await page.getByRole('button', { name: 'Einstellungen' }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Sicherung erstellen' }).click();
  const file = await (await download).path();
  await expect(page.getByText(/Letzte Sicherung:/)).toBeVisible();
  const before = await page.evaluate(
    () =>
      new Promise((ok) => {
        const r = indexedDB.open('kompassme');
        r.onsuccess = () => {
          const tx = r.result.transaction('progress');
          const q = tx.objectStore('progress').getAll();
          q.onsuccess = () => ok(q.result);
        };
      }),
  );

  const other = await browser.newContext();
  const p2 = await other.newPage();
  await p2.goto(url());
  await setup(p2, 'Lena', /10 oder 11/, 'Hase');
  await openParent(p2);
  await p2.getByRole('button', { name: 'Einstellungen' }).click();
  await p2.getByLabel('Sicherungsdatei auswählen').setInputFiles(file!);
  await expect(p2.getByRole('dialog', { name: 'Sicherung zurückholen?' })).toContainText('Mia');
  await expect(p2.getByRole('dialog')).toContainText('Sonnensystem');
  await p2.getByRole('button', { name: 'Ersetzen und zurückholen' }).click();
  await expect(p2.getByText('Die Sicherung wurde zurückgeholt.')).toBeVisible();
  const after = await p2.evaluate(
    () =>
      new Promise((ok) => {
        const r = indexedDB.open('kompassme');
        r.onsuccess = () => {
          const tx = r.result.transaction('progress');
          const q = tx.objectStore('progress').getAll();
          q.onsuccess = () => ok(q.result);
        };
      }),
  );
  expect(after).toEqual(before);
  await p2.getByRole('button', { name: 'Zurück zu „Lernen“' }).click();
  await expect(p2.getByRole('heading', { name: 'Hallo Mia!' })).toBeVisible();
  await expect(p2.getByText('1 Tag Lernfeuer')).toBeVisible();
  await other.close();
});

test('broken chat text shows what to fix and a fix request to copy', async ({ page }) => {
  await page.goto(url());
  await setup(page);
  await openParent(page);
  await page.getByRole('button', { name: 'Lernpakete' }).click();
  await page.getByRole('button', { name: 'Lernpaket hinzufügen' }).click();
  await page
    .getByLabel('Antwort aus dem KI-Chat')
    .fill(
      'Hier:\n```json\n{"id":"wald","title":"Der Wald","topics":[{"id":"w","name":"Wald","units":[{"q":"Wie heißt die unterste Schicht?","answer":"Bodenschicht","origin":"parent"},]}]}\n```',
    );
  await page.getByRole('button', { name: 'Prüfen', exact: true }).click();
  await expect(page.getByText(/gefunden, die der KI-Chat korrigieren muss/)).toBeVisible();
  await expect(page.getByText(/falsche Antworten/).first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Fix-Anfrage kopieren' })).toBeVisible();
  await expect(page.getByText(/Schon automatisch erledigt/)).toBeVisible();
});
