import { test, expect } from '@playwright/test';

test('the start page loads and shows the app name', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (r) => requests.push(r.url()));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'KompassMe' })).toBeVisible();
  await expect(page.getByTestId('status')).toContainText('Kommt bald');
  // Privacy promise: nothing is loaded from other sites.
  expect(requests.filter((u) => !u.startsWith('http://localhost:4173'))).toEqual([]);
});
