import { test, expect } from '@playwright/test';
import { createIsolatedUser } from './fixtures/helpers';

const baseURL = process.env.E2E_BASE_URL || 'http://localhost:3001';
let user: { email: string; password: string; id: string };

test.describe('PWA', () => {
  test.beforeAll(() => {
    user = createIsolatedUser('pwa');
  });

  test('manifest is installable', async ({ request }) => {
    const res = await request.get(`${baseURL}/manifest.webmanifest`);
    expect(res.status()).toBe(200);
    expect(res.headers()['content-type']).toContain('application/manifest+json');
    expect(res.headers()['cache-control']).toBe('no-cache');

    const manifest = await res.json();
    expect(manifest.display).toBe('standalone');
    expect(manifest.start_url).toBe('/');
    const icons = manifest.icons as Array<{ sizes: string; purpose?: string }>;
    expect(icons.some((i) => i.sizes === '192x192')).toBe(true);
    expect(icons.some((i) => i.sizes === '512x512')).toBe(true);
    expect(icons.some((i) => i.purpose === 'maskable')).toBe(true);
    for (const icon of manifest.icons as Array<{ src: string }>) {
      const r = await request.get(`${baseURL}${icon.src}`);
      expect(r.status(), icon.src).toBe(200);
    }
  });

  test('service worker is served as a revalidated script', async ({ request }) => {
    const res = await request.get(`${baseURL}/sw.js`);
    expect(res.status()).toBe(200);
    expect(res.headers()['content-type']).toMatch(/javascript/);
    expect(res.headers()['cache-control']).toBe('no-cache');
  });

  test('app shell and saved data open while offline', async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] }, viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();

    await page.goto(`${baseURL}/login`);
    await page.getByLabel('Email').fill(user.email);
    await page.getByLabel('Password').fill(user.password);
    await page.getByRole('button', { name: 'Log In' }).click();
    await page.waitForURL(/\/dashboard/, { timeout: 15000 });
    await expect(page.getByRole('button', { name: 'Add food' })).toBeVisible();

    // Wait until a worker controls the page and the query cache hit storage.
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.reload();
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    // The cache is written shortly after the first data arrives; wait for the
    // dashboard query itself, not just for the key to exist.
    await page.waitForFunction(
      () => (window.localStorage.getItem('schautrack.queryCache') ?? '').includes('"dashboard"'),
      undefined,
      { timeout: 10000 },
    );

    await ctx.setOffline(true);
    await page.reload();

    await expect(page.getByText('Something went wrong')).not.toBeVisible();
    await expect(page.getByRole('status').filter({ hasText: /offline/i })).toBeVisible();
    // Writes are not offered offline.
    await expect(page.getByRole('button', { name: 'Add food' })).toBeDisabled();

    await ctx.setOffline(false);
    await expect(page.getByRole('button', { name: 'Add food' })).toBeEnabled();
    await ctx.close();
  });

  test('logout leaves no saved data on the device', async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] }, viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    await page.goto(`${baseURL}/login`);
    await page.getByLabel('Email').fill(user.email);
    await page.getByLabel('Password').fill(user.password);
    await page.getByRole('button', { name: 'Log In' }).click();
    await page.waitForURL(/\/dashboard/, { timeout: 15000 });

    await page.getByRole('link', { name: 'Account' }).click();
    await page.getByRole('button', { name: 'Logout' }).click();
    await page.waitForURL(/\/login/);

    const stored = await page.evaluate(() => ({
      cache: window.localStorage.getItem('schautrack.queryCache'),
      session: window.localStorage.getItem('schautrack.session'),
    }));
    expect(stored.session).toBeNull();
    expect(stored.cache === null || !stored.cache.includes('"queries":[{')).toBe(true);
    await ctx.close();
  });
});
