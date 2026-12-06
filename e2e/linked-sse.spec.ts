import { test, expect } from '@playwright/test';
import { psql, createIsolatedUser, loginUser, addFoodTrigger } from './fixtures/helpers';
import { addDirectEntry, entryRow, openPerson } from './fixtures/today';

// SSE propagation for linked users:
// User B views User A's data via the share card. When User A adds an entry (via the app UI),
// the Go handler fires broker.BroadcastEntryChange which User B's SSE subscription picks up.
// User B's view should then refresh and show the new entry.

const TODAY = new Date().toLocaleDateString('en-CA', { timeZone: 'UTC' });

let userA: { email: string; password: string; id: string };
let userB: { email: string; password: string; id: string };

test.describe('Linked User SSE Propagation', () => {
  test.describe.configure({ mode: 'serial' });

  test.beforeAll(() => {
    userA = createIsolatedUser('linked-sse-a');
    userB = createIsolatedUser('linked-sse-b');

    // Bidirectional accepted link: B → A (B can see A's data)
    psql(`
      INSERT INTO account_links (requester_id, target_id, status)
      VALUES (${userB.id}, ${userA.id}, 'accepted')
      ON CONFLICT DO NOTHING
    `);

    // Sharing is opt-in and defaults off; grant full sharing in both directions
    // so this spec's existing assertions (which predate granular sharing) pass.
    psql(`UPDATE account_links
      SET requester_shares = '{"nutrition":true,"weight":true,"todos":true,"notes":true}'::jsonb,
          target_shares    = '{"nutrition":true,"weight":true,"todos":true,"notes":true}'::jsonb
      WHERE (requester_id = ${userB.id} AND target_id = ${userA.id})
         OR (requester_id = ${userA.id} AND target_id = ${userB.id})`);
  });

  test.afterAll(() => {
    psql(`DELETE FROM calorie_entries WHERE user_id = ${userA.id}`);
    psql(`DELETE FROM account_links WHERE requester_id = ${userB.id} AND target_id = ${userA.id}`);
  });

  test('linked user entry propagates via SSE to viewer without reload', async ({ browser }) => {
    // Login User A
    const { context: ctxA, page: pageA } = await loginUser(browser, userA.email, userA.password);
    // Login User B
    const { context: ctxB, page: pageB } = await loginUser(browser, userB.email, userB.password);

    try {
      // Load both dashboards
      await pageA.goto('/today');
      await pageA.waitForLoadState('domcontentloaded');
      await expect(addFoodTrigger(pageA)).toBeVisible({ timeout: 10000 });

      await pageB.goto('/today');
      await pageB.waitForLoadState('domcontentloaded');

      // B opens A's day (Settings › linked person); it stays open while A logs.
      await openPerson(pageB, userB.id, userA.id);
      const today = pageB.getByTestId('person-day');
      await expect(today).toBeVisible({ timeout: 20000 });

      // Now User A adds an entry via the UI (this fires the SSE event)
      const entryName = `SSE Linked Entry ${Date.now()}`;
      await addDirectEntry(pageA, { name: entryName, kcal: 444 });
      await expect(pageA.getByText('Entry tracked')).toBeVisible({ timeout: 5000 });

      // User B's page (viewing User A) should show the new entry without a manual reload
      // SSE fires a broadcast that triggers a refetch in the viewer's day view
      await expect(entryRow(pageB, entryName)).toBeVisible({ timeout: 15000 });
    } finally {
      await ctxA.close();
      await ctxB.close();
    }
  });

  test('share permission changes propagate to the linked viewer without reload', async ({ browser }) => {
    // User A is target_id, so target_shares controls what A shares with B.
    // Start with nutrition as the only shared category: disabling it should
    // leave B's already-open view of A's day with nothing shared.
    psql(`UPDATE account_links
      SET target_shares = '{"nutrition":true,"weight":false,"todos":false,"notes":false}'::jsonb
      WHERE requester_id = ${userB.id} AND target_id = ${userA.id}`);

    const { context: ctxA, page: pageA } = await loginUser(browser, userA.email, userA.password);
    const { context: ctxB, page: pageB } = await loginUser(browser, userB.email, userB.password);

    try {
      await openPerson(pageB, userB.id, userA.id);
      await expect(pageB.getByTestId('person-day')).toBeVisible({ timeout: 20000 });

      // A (the owner) toggles sharing on the person's sharing page.
      const linkId = psql(`SELECT id FROM account_links WHERE requester_id = ${userB.id} AND target_id = ${userA.id}`).trim();
      await pageA.goto(`/settings/linked/${linkId}/sharing`);
      const nutrition = pageA.getByTestId('share-toggle-nutrition');
      await expect(nutrition).toBeVisible({ timeout: 10000 });
      await expect(nutrition).toBeChecked();
      await nutrition.click();

      await expect(pageB.getByTestId('person-nothing-shared')).toBeVisible({ timeout: 15000 });
    } finally {
      await ctxA.close();
      await ctxB.close();
    }
  });
});
