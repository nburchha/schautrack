import { test, expect } from '@playwright/test';
import { createIsolatedUser, loginUser, psql } from './fixtures/helpers';
import { entryRow } from './fixtures/today';

let user: { email: string; password: string; id: string };

test.describe('Entry context menu', () => {
  test.beforeAll(() => {
    user = createIsolatedUser('ctx-menu');
  });

  test('right-click offers Delete, and deleting can be undone', async ({ browser }) => {
    psql(`DELETE FROM calorie_entries WHERE user_id = ${user.id}`);
    psql(`INSERT INTO calorie_entries (user_id, entry_date, amount, entry_name) VALUES (${user.id}, CURRENT_DATE, 321, 'E2E ctx meal')`);
    const { context, page } = await loginUser(browser, user.email, user.password);
    await page.goto('/today');

    const row = entryRow(page, 'E2E ctx meal');
    await expect(row).toBeVisible({ timeout: 15000 });
    await row.click({ button: 'right' });

    await page.getByTestId('entry-context-delete').click();
    await expect(entryRow(page, 'E2E ctx meal')).toHaveCount(0, { timeout: 10000 });
    // Same Undo toast as the swipe and the entry page.
    await page.getByRole('button', { name: 'Undo' }).click();
    await expect(entryRow(page, 'E2E ctx meal')).toBeVisible({ timeout: 10000 });

    await context.close();
  });

  test('a linked person\'s entries have no context menu', async ({ browser }) => {
    const other = createIsolatedUser('ctx-menu-other');
    psql(`INSERT INTO account_links (requester_id, target_id, status, target_shares) VALUES (${user.id}, ${other.id}, 'accepted', '{"nutrition":true}'::jsonb) ON CONFLICT DO NOTHING`);
    psql(`INSERT INTO calorie_entries (user_id, entry_date, amount, entry_name) VALUES (${other.id}, CURRENT_DATE, 111, 'E2E other meal')`);
    const linkId = psql(`SELECT id FROM account_links WHERE requester_id = ${user.id} AND target_id = ${other.id}`).trim();

    const { context, page } = await loginUser(browser, user.email, user.password);
    await page.goto(`/settings/linked/${linkId}`);
    const row = entryRow(page, 'E2E other meal');
    await expect(row).toBeVisible({ timeout: 15000 });
    await row.click({ button: 'right' });
    await expect(page.getByTestId('entry-context-delete')).toHaveCount(0);

    psql(`DELETE FROM account_links WHERE id = ${linkId}`);
    await context.close();
  });
});
