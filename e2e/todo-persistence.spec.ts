import { test, expect } from '@playwright/test';
import { psql, createIsolatedUser, loginUser } from './fixtures/helpers';
import { selectDay } from './fixtures/today';

let user: { email: string; password: string; id: string };

const TODAY = new Date().toLocaleDateString('en-CA', { timeZone: 'UTC' });
const YESTERDAY = new Date(Date.now() - 86400000).toLocaleDateString('en-CA', { timeZone: 'UTC' });

test.describe('Todo Persistence', () => {
  test.beforeAll(() => {
    user = createIsolatedUser('todo-persistence');
  });

  test('daily todo shows on multiple days', async ({ browser }) => {
    // Insert the todo INSIDE the test to guarantee it's in DB before loginUser runs
    const todoId = psql(
      `INSERT INTO todos (user_id, name, schedule) VALUES (${user.id}, 'Persistent Daily Todo', '{"type":"daily"}') RETURNING id`
    );

    try {
      const { context: ctx, page } = await loginUser(browser, user.email, user.password);

      try {
        await page.goto('/today');
        await page.waitForLoadState('domcontentloaded');

        // Verify the todo is visible on today's view (allow up to 15s for API chain to complete)
        await expect(page.getByTestId('todo-row').filter({ hasText: 'Persistent Daily Todo' })).toBeVisible({ timeout: 15000 });

        // Yesterday is always inside the week strip (or one step back on a Monday).
        await selectDay(page, YESTERDAY);

        // The daily todo should still be listed on yesterday's date
        await expect(page.getByTestId('todo-row').filter({ hasText: 'Persistent Daily Todo' })).toBeVisible({ timeout: 8000 });
      } finally {
        await ctx.close();
      }
    } finally {
      // Cleanup regardless of test outcome
      if (todoId) {
        psql(`DELETE FROM todo_completions WHERE todo_id = ${todoId}`);
        psql(`DELETE FROM todos WHERE id = ${todoId}`);
      }
    }
  });
});
