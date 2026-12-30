import { test, expect } from '@playwright/test';

const URL = 'https://mantesalva.vercel.app/';

test.describe.configure({ mode: 'serial' });

test.describe('Mantesalva Restaurant Web App', () => {
  test('1. Page loads with no console errors or failed requests', async ({ page }) => {
    const consoleErrors = [];
    const failedRequests = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('response', (res) => {
      if (res.status() >= 400) failedRequests.push(`${res.status()} ${res.url()}`);
    });

    const response = await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 45000 });
    expect(response?.ok()).toBe(true);
    await expect(page.locator('body')).toBeVisible();
    await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});

    expect(failedRequests).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test('2. Waiter and Water service buttons are visible and enabled', async ({ page }) => {
    await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 45000 });

    const waiterBtn = page.getByRole('button', { name: /waiter/i });
    const waterBtn = page.getByRole('button', { name: 'Water', exact: true });

    await expect(waiterBtn).toBeVisible();
    await expect(waiterBtn).toBeEnabled();
    await expect(waterBtn).toBeVisible();
    await expect(waterBtn).toBeEnabled();
  });

  test('3. Menu item variant button (Watermelon Mojito) is clickable', async ({ page }) => {
    await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 45000 });

    const watermelonBtn = page.getByRole('button', { name: /watermelon/i });
    await expect(watermelonBtn).toBeVisible();
    await watermelonBtn.click();
  });

  test('4. Mobile viewport (iPhone-like) renders without horizontal overflow', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 45000 });

    const hasHorizontalScroll = await page.evaluate(() => {
      return document.documentElement.scrollWidth > document.documentElement.clientWidth;
    });
    expect(hasHorizontalScroll).toBe(false);
    await expect(page.getByRole('button', { name: 'Water', exact: true })).toBeVisible();
  });
});
