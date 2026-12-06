import { test, expect } from '@playwright/test';
import { psql, createIsolatedUser } from './fixtures/helpers';
import { addDirectEntry, deleteEntry, entryRow, logWeight } from './fixtures/today';

const baseURL = process.env.E2E_BASE_URL || 'http://localhost:3001';
let user: { email: string; password: string; id: string };

test.describe('SSE Real-time Updates', () => {
  test.beforeAll(() => {
    user = createIsolatedUser('sse');
  });

  /**
   * Log in and wait until the tab is actually *subscribed* to the event stream.
   *
   * The broker fans out only to clients it currently holds a channel for
   * (internal/sse/broker.go: Subscribe / getTargets). An event broadcast before
   * a tab's EventSource exists is therefore lost for good — nothing replays it
   * on connect, so the observing tab waits out its whole timeout on an update
   * that will never arrive.
   *
   * Reaching /dashboard is far too early a signal: `useSSE` only opens
   * `/events/entries` once App has mounted, several hundred ms of hydration and
   * initial queries later. Every "propagates via SSE" test was racing that gap,
   * and the todo test papered over it with `waitForTimeout(2000)`.
   *
   * Waiting on the stream's response instead closes the gap deterministically:
   * the handler flushes those headers and then subscribes the channel with no
   * I/O in between. Armed before the login so a fast connect cannot slip past.
   */
  async function loginAndGo(page: import('@playwright/test').Page, targetPath = '/today') {
    const streamOpen = page.waitForResponse(
      (res) => res.url().includes('/events/entries') && res.status() === 200,
      { timeout: 30000 },
    );
    await page.goto(`${baseURL}/login`);
    await page.waitForLoadState('domcontentloaded');
    await page.getByLabel('Email').fill(user.email);
    await page.getByLabel('Password').fill(user.password);
    await page.getByRole('button', { name: 'Log In' }).click();
    await page.waitForURL(/\/today/, { timeout: 15000 });
    await streamOpen;
    if (targetPath !== '/today') {
      await page.goto(`${baseURL}${targetPath}`);
      await page.waitForURL(new RegExp(targetPath), { timeout: 10000 });
    }
  }

  test('entry appears in second tab via SSE', async ({ browser }) => {
    const contextA = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const contextB = await browser.newContext({ storageState: { cookies: [], origins: [] } });

    const pageA = await contextA.newPage();
    const pageB = await contextB.newPage();

    await loginAndGo(pageA);
    await loginAndGo(pageB);

    // Add an entry on page A
    await addDirectEntry(pageA, { name: 'SSE Test Entry', kcal: 123 });
    await expect(pageA.getByText('Entry tracked')).toBeVisible({ timeout: 5000 });

    // Page B should receive the update via SSE without reloading
    await expect(entryRow(pageB, 'SSE Test Entry')).toBeVisible({ timeout: 10000 });

    // Clean up: delete the entry on page A
    await deleteEntry(pageA, 'SSE Test Entry');
    await expect(entryRow(pageA, 'SSE Test Entry')).toHaveCount(0, { timeout: 5000 });

    await contextA.close();
    await contextB.close();
  });

  test('todo completion propagates via SSE', async ({ browser }) => {
    const todoId = psql(
      `INSERT INTO todos (user_id, name, schedule) VALUES (${user.id}, 'SSE Todo Test', '{"type":"daily"}') RETURNING id`
    );

    const contextA = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const contextB = await browser.newContext({ storageState: { cookies: [], origins: [] } });

    const pageA = await contextA.newPage();
    const pageB = await contextB.newPage();

    await loginAndGo(pageA);
    await loginAndGo(pageB);

    // No sleep needed to let the streams settle — loginAndGo already waited for
    // each tab's /events/entries response, which is what that guessed at.

    // Complete the todo on page A
    const todoRowA = pageA.getByTestId('todo-row').filter({ hasText: 'SSE Todo Test' });
    await todoRowA.scrollIntoViewIfNeeded({ timeout: 5000 }).catch(() => {});
    await expect(todoRowA).toBeVisible({ timeout: 10000 });

    const checkboxA = todoRowA.getByRole('checkbox');
    await checkboxA.click();

    // The todo should appear completed (line-through) on page A
    await expect(todoRowA.locator('.line-through')).toBeVisible({ timeout: 5000 });

    // Page B should receive todo-change via SSE and show the same todo as completed
    const todoRowB = pageB.getByTestId('todo-row').filter({ hasText: 'SSE Todo Test' });
    await todoRowB.scrollIntoViewIfNeeded({ timeout: 5000 }).catch(() => {});
    await expect(todoRowB.locator('.line-through')).toBeVisible({ timeout: 20000 });

    await contextA.close();
    await contextB.close();

    // Cleanup
    psql(`DELETE FROM todos WHERE id = ${todoId}`);
  });

  test('note change propagates via SSE', async ({ browser }) => {
    // notes_enabled is already set by createIsolatedUser — no conditional needed
    const contextA = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const contextB = await browser.newContext({ storageState: { cookies: [], origins: [] } });

    const pageA = await contextA.newPage();
    const pageB = await contextB.newPage();

    await loginAndGo(pageA);
    await loginAndGo(pageB);

    // Write a note on page A (the note lives on its own pushed page)
    await pageA.getByTestId('note-row').click();
    const textareaA = pageA.getByTestId('note-input');
    await expect(textareaA).toBeVisible({ timeout: 10000 });

    const noteContent = `SSE Note Test ${Date.now()}`;
    await textareaA.fill(noteContent);
    // Blur saves immediately (otherwise a 1s debounce does)
    await textareaA.blur();

    // Page B receives the note-change event and refetches: its row shows the first line.
    await expect(pageB.getByTestId('note-row')).toContainText(noteContent, { timeout: 15000 });

    // Cleanup: clear the note
    await textareaA.fill('');
    await textareaA.blur();
    await pageA.waitForTimeout(1500);

    await contextA.close();
    await contextB.close();
  });

  // NOTE: Testing that a linked user's entry propagates via SSE to a viewer is not straightforward
  // because SSE is only fired when the *app itself* creates an entry via the API (see handler/entries.go
  // calling broker.BroadcastEntryChange). Inserting a row directly into the DB via psql bypasses the
  // Go handler, so no SSE event is emitted and the viewer's page will not update automatically.
  // This scenario is therefore not covered by an automated E2E test.

  test('weight update propagates via SSE', async ({ browser }) => {
    const contextA = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const contextB = await browser.newContext({ storageState: { cookies: [], origins: [] } });

    const pageA = await contextA.newPage();
    const pageB = await contextB.newPage();

    await loginAndGo(pageA);
    await loginAndGo(pageB);

    // Enter weight on page A
    await expect(pageA.getByTestId('weight-row')).toBeVisible({ timeout: 10000 });
    await logWeight(pageA, 75);
    await expect(pageA.getByText('Weight tracked')).toBeVisible({ timeout: 5000 });

    // Page B shows the new weight via SSE without reloading
    await expect(pageB.getByTestId('weight-value')).toContainText('75', { timeout: 10000 });

    // Clean up: delete the weight entry on page A
    await pageA.getByTestId('weight-row').click();
    await pageA.getByRole('button', { name: 'Delete weight entry' }).click();
    await expect(pageA.getByTestId('weight-sheet')).toBeHidden({ timeout: 5000 });

    await contextA.close();
    await contextB.close();
  });
});
