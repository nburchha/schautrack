import { test, expect } from '@playwright/test';
import { psql, bcryptHash, createIsolatedUser, addFoodTrigger } from './fixtures/helpers';
import { openPerson } from './fixtures/today';

const baseURL = process.env.E2E_BASE_URL || 'http://localhost:3001';
let user: { email: string; password: string; id: string };
let linkUser: { email: string; password: string; id: string };

function cleanupLinks() {
  if (!user?.id || !linkUser?.id) return;
  psql(`DELETE FROM account_links WHERE (requester_id = ${user.id} AND target_id = ${linkUser.id}) OR (requester_id = ${linkUser.id} AND target_id = ${user.id})`);
}

test.describe('Account Linking', () => {
  test.describe.configure({ mode: 'serial' });

  test.beforeAll(() => {
    user = createIsolatedUser('linking');
    linkUser = createIsolatedUser('linking-target');
    cleanupLinks();
    // Clean up dummy links from max-links test (from previous runs)
    for (const email of Array.from({ length: 10 }, (_, i) => `dummy${i + 1}@test.local`)) {
      const dummyId = psql(`SELECT id FROM users WHERE email = '${email}'`);
      if (dummyId && user.id) {
        psql(`DELETE FROM account_links WHERE (requester_id = ${user.id} AND target_id = ${dummyId}) OR (requester_id = ${dummyId} AND target_id = ${user.id})`);
      }
    }
  });

  async function loginAndGo(page: import('@playwright/test').Page, path = '/today') {
    await page.goto(`${baseURL}/login`);
    await page.waitForLoadState('domcontentloaded');
    await page.getByLabel('Email').fill(user.email);
    await page.getByLabel('Password').fill(user.password);
    await page.getByRole('button', { name: 'Log In' }).click();
    await page.waitForURL(/\/today/, { timeout: 15000 });
    if (path !== '/today') {
      await page.goto(`${baseURL}${path}`);
      await page.waitForURL(new RegExp(path.replace('/', '\\/')), { timeout: 10000 });
    }
  }

  async function loginAsLinkUser(browser: import('@playwright/test').Browser) {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const page = await ctx.newPage();
    await page.goto(`${baseURL}/login`);
    await page.waitForLoadState('domcontentloaded');
    await page.getByLabel('Email').fill(linkUser.email);
    await page.getByLabel('Password').fill(linkUser.password);
    await page.getByRole('button', { name: 'Log In' }).click();
    await page.waitForURL(/\/today/, { timeout: 15000 });
    return { ctx, page };
  }

  test('send link request', async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const page = await ctx.newPage();
    await loginAndGo(page, '/settings/linked');

    const emailInput = page.getByLabel('Link by email');
    await emailInput.fill(linkUser.email);
    await page.getByTestId('link-send').click();

    await expect(page.getByText('Pending', { exact: true })).toBeVisible({ timeout: 5000 });
    await expect(page.getByTestId('link-request').filter({ hasText: linkUser.email })).toBeVisible();
    await ctx.close();
  });

  test('accept link request from other user', async ({ browser }) => {
    const { ctx, page } = await loginAsLinkUser(browser);

    await page.goto(`${baseURL}/settings/linked`);
    await page.waitForURL(/\/settings\/linked/, { timeout: 10000 });

    await expect(page.getByText('Incoming', { exact: true })).toBeVisible({ timeout: 5000 });
    await expect(page.getByTestId('link-request').filter({ hasText: user.email })).toBeVisible();

    await page.getByRole('button', { name: 'Accept' }).click();
    await expect(page.locator('[data-testid^="link-open-"]').filter({ hasText: user.email })).toBeVisible({ timeout: 5000 });

    // Sharing is opt-in and defaults off; grant full sharing in both directions
    // so the subsequent "view linked user data on dashboard" assertion (which
    // predates granular sharing) still finds the friend's card.
    psql(`UPDATE account_links
      SET requester_shares = '{"nutrition":true,"weight":true,"todos":true,"notes":true}'::jsonb,
          target_shares    = '{"nutrition":true,"weight":true,"todos":true,"notes":true}'::jsonb
      WHERE (requester_id = ${user.id} AND target_id = ${linkUser.id})
         OR (requester_id = ${linkUser.id} AND target_id = ${user.id})`);

    await ctx.close();
  });

  test('a linked person has a read-only day under Settings', async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const page = await ctx.newPage();
    await loginAndGo(page, '/today');

    // The person is not on Today any more; Settings lists them and opens their day.
    await openPerson(page, user.id, linkUser.id);
    await expect(page.getByText(linkUser.email.split('@')[0]).first()).toBeVisible({ timeout: 5000 });
    await ctx.close();
  });

  test('set custom label on linked user', async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const page = await ctx.newPage();
    await loginAndGo(page, '/settings/linked');

    // Label lives on the person's sharing page (their day › ⋯).
    const open = page.locator('[data-testid^="link-open-"]').filter({ hasText: linkUser.email });
    await expect(open).toBeVisible({ timeout: 10000 });
    await open.click();
    await page.getByTestId('person-sharing-link').click();

    const labelInput = page.getByTestId('link-label-input');
    await expect(labelInput).toBeVisible({ timeout: 5000 });
    await labelInput.fill('My Test Partner');
    await labelInput.press('Enter');

    await page.waitForTimeout(800);
    await page.goto(`${baseURL}/settings/linked`);
    await page.waitForURL(/\/settings\/linked/, { timeout: 10000 });
    await expect(page.getByText('My Test Partner')).toBeVisible({ timeout: 5000 });
    await ctx.close();
  });

  test('linked user entries are read-only', async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const page = await ctx.newPage();
    await loginAndGo(page, '/today');

    await openPerson(page, user.id, linkUser.id);
    await expect(page.getByText('My Test Partner').first()).toBeVisible({ timeout: 5000 });
    // A friend's day is read-only: no add-food control, so no way into the Add sheet.
    await expect(page.getByTestId('person-day')).toBeVisible({ timeout: 5000 });
    await expect(page.getByTestId('person-day').locator('[data-testid="add-button"], [data-testid="sidebar-add"]')).toHaveCount(0);
    await expect(page.getByTestId('today-edit')).toHaveCount(0);
    await ctx.close();
  });

  test('remove link', async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const page = await ctx.newPage();
    await loginAndGo(page, '/settings/linked');

    await page.locator('[data-testid^="link-open-"]').filter({ hasText: 'My Test Partner' }).click();
    await page.getByTestId('person-sharing-link').click();
    await page.getByTestId('link-remove').click();
    await page.getByTestId('link-remove-confirm').click();
    await page.waitForURL(/\/settings\/linked$/, { timeout: 10000 });

    // Count, not visibility: while the pushed layers slide out several elements carry the name.
    await expect(page.getByText('My Test Partner')).toHaveCount(0, { timeout: 10000 });
    await ctx.close();
  });

  test('decline link request', async ({ browser }) => {
    cleanupLinks();

    // Send a fresh link request from main user to link user
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const page = await ctx.newPage();
    await loginAndGo(page, '/settings/linked');

    const emailInput = page.getByLabel('Link by email');
    await emailInput.fill(linkUser.email);
    await page.getByTestId('link-send').click();
    await expect(page.getByText('Pending', { exact: true })).toBeVisible({ timeout: 5000 });

    // Log in as link user and decline
    const { ctx: linkCtx, page: linkPage } = await loginAsLinkUser(browser);

    await linkPage.goto(`${baseURL}/settings/linked`);
    await linkPage.waitForURL(/\/settings\/linked/, { timeout: 10000 });

    await expect(linkPage.getByText('Incoming', { exact: true })).toBeVisible({ timeout: 5000 });
    await expect(linkPage.getByTestId('link-request').filter({ hasText: user.email })).toBeVisible();

    await linkPage.getByRole('button', { name: 'Decline' }).click();
    await expect(linkPage.getByTestId('link-request').filter({ hasText: user.email })).toHaveCount(0, { timeout: 5000 });

    await linkCtx.close();

    // Verify from main user's side that it's no longer pending
    await page.reload();
    await page.waitForURL(/\/settings\/linked/, { timeout: 10000 });
    await page.waitForTimeout(500);
    await expect(page.getByTestId('link-send')).toBeVisible({ timeout: 5000 });
    await expect(page.getByTestId('link-request')).toHaveCount(0);

    await ctx.close();
  });

  test('link cap enforced', async ({ browser }) => {
    // Fill every slot (handler.MaxLinks = 10) directly in the DB
    const dummyEmails = Array.from({ length: 10 }, (_, i) => `dummy${i + 1}@test.local`);
    const hash = bcryptHash('dummy1234');

    for (const email of dummyEmails) {
      const exists = psql(`SELECT id FROM users WHERE email = '${email}'`);
      if (!exists) {
        psql(`INSERT INTO users (email, password_hash, email_verified) VALUES ('${email}', '${hash}', true)`);
      }
      const dummyId = psql(`SELECT id FROM users WHERE email = '${email}'`);
      const linkExists = psql(`SELECT id FROM account_links WHERE requester_id = ${user.id} AND target_id = ${dummyId} AND status = 'accepted'`);
      if (!linkExists) {
        psql(`INSERT INTO account_links (requester_id, target_id, status) VALUES (${user.id}, ${dummyId}, 'accepted')`);
      }
    }

    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const page = await ctx.newPage();
    await loginAndGo(page, '/settings/linked');

    await expect(page.getByTestId('linked-accounts')).toBeVisible({ timeout: 10000 });
    await expect(page.getByTestId('link-email')).toHaveCount(0);

    // Cleanup: remove the dummy links
    for (const email of dummyEmails) {
      const dummyId = psql(`SELECT id FROM users WHERE email = '${email}'`);
      psql(`DELETE FROM account_links WHERE (requester_id = ${user.id} AND target_id = ${dummyId}) OR (requester_id = ${dummyId} AND target_id = ${user.id})`);
    }

    await ctx.close();
  });
});
