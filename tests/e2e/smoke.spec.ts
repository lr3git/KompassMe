import { test, expect } from '@playwright/test';
import { url } from './helpers.ts';

test('the app starts with the first-start setup and loads nothing from other sites', async ({
  page,
}) => {
  const requests: string[] = [];
  page.on('request', (r) => requests.push(r.url()));
  await page.goto(url());
  await expect(page.getByRole('heading', { name: 'Willkommen bei KompassMe' })).toBeVisible();
  await expect(page.getByLabel('Name oder Spitzname')).toBeVisible();
  // Privacy promise: nothing is loaded from other sites.
  expect(requests.filter((u) => !u.startsWith('http://localhost:4173'))).toEqual([]);
});
