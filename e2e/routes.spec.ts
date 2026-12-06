import { test, expect } from '@playwright/test';

// The URL contract of the three-tab shell: where retired paths land, which
// paths are SPA routes, and that no SPA path is shadowed by a server route.
// Runs signed in (the shared chromium session).

test.describe('Routes', () => {
  const REDIRECTS: [from: string, to: RegExp][] = [
    ['/dashboard', /\/today$/],
    ['/dashboard?add=1', /\/today(\?|$)/],
    ['/plan', /\/trends$/],
    ['/account', /\/settings\/account$/],
    ['/admin', /\/settings\/admin$|\/settings$/],
    ['/delete', /\/settings\/delete-account$/],
  ];

  for (const [from, to] of REDIRECTS) {
    test(`${from} still resolves`, async ({ page }) => {
      await page.goto(from);
      await expect(page).toHaveURL(to, { timeout: 15000 });
    });
  }

  test('a retired entry URL keeps its id and ?user', async ({ page }) => {
    await page.goto('/entries/999999?user=1');
    await expect(page).toHaveURL(/\/today\/entries\/999999\?user=1$/, { timeout: 15000 });
  });

  for (const path of ['/today', '/trends', '/settings', '/settings/tracking', '/settings/account']) {
    test(`${path} is served by the SPA, not a server handler`, async ({ page }) => {
      const res = await page.goto(path);
      expect(res?.status()).toBe(200);
      expect(res?.headers()['content-type']).toContain('text/html');
      await expect(page.locator('#root')).not.toBeEmpty();
    });
  }

  test('the three tabs are the only top-level destinations', async ({ page }) => {
    await page.goto('/today');
    const visible = (name: string) => page.locator(`[data-testid="tab-${name}"]:visible, [data-testid="sidebar-${name}"]:visible`);
    for (const name of ['today', 'trends', 'settings']) {
      await expect(visible(name)).toHaveCount(1, { timeout: 15000 });
    }
    // Sharing is not a tab.
    await expect(page.locator('[data-testid="tab-sharing"], [data-testid="sidebar-sharing"]')).toHaveCount(0);
  });
});
