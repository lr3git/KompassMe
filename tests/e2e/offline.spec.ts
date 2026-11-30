import { test, expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { setup, url } from './helpers.ts';

test('works in flight mode after the first visit', async ({ page, context, browserName }) => {
  test.skip(
    browserName === 'webkit',
    'Playwright cannot switch WebKit offline with a service worker',
  );
  await page.goto(url());
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Willkommen bei KompassMe' })).toBeVisible();
  await context.setOffline(true);
  await page.reload();
  await setup(page);
  await expect(page.getByText('Noch kein Lernpaket da.')).toBeVisible();
  await context.setOffline(false);
});

test('the single file opens from disk and keeps working', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'opening local files is checked in Chromium');
  const file = pathToFileURL(resolve('site/kompassme-offline.html')).href;
  const requests: string[] = [];
  page.on('request', (r) => requests.push(r.url()));
  await page.goto(file + '?heute=2026-12-01');
  await setup(page);
  // give the browser a moment to finish writing before the page goes away
  await page.waitForTimeout(500);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Hallo Mia!' })).toBeVisible();
  expect(requests.filter((u) => !u.startsWith('file:') && !u.startsWith('data:'))).toEqual([]);
});
