import { test, expect } from '@playwright/test';
import { psql, createIsolatedUser } from './fixtures/helpers';

const baseURL = process.env.E2E_BASE_URL || 'http://localhost:3001';
let user: { email: string; password: string; id: string };

test.describe.serial('Todos', () => {
  test.beforeAll(() => {
    user = createIsolatedUser('todos');
    // Suppress the welcome tour. createIsolatedUser leaves
    // onboarding_completed_at NULL, so the tour auto-opens and its dialog
    // intercepts the clicks these specs make. Same suppression the API and
    // onboarding specs use.
    psql(`UPDATE users SET onboarding_completed_at = NOW() WHERE id = ${user.id}`);
  });

  /** Open the tap-only time picker and choose an hour and minute chip. */
  async function pickTime(page: import('@playwright/test').Page, hour: string, minute: string) {
    await page.getByTestId('time-picker-trigger').click();
    const sheet = page.getByRole('dialog', { name: 'Time of day' });
    await expect(sheet).toBeVisible({ timeout: 5000 });
    await sheet.getByRole('group', { name: 'Hour' }).getByRole('button', { name: hour, exact: true }).click();
    await sheet.getByRole('group', { name: 'Minute' }).getByRole('button', { name: minute, exact: true }).click();
    await sheet.getByRole('button', { name: 'Done' }).click();
    await expect(sheet).toBeHidden();
  }

  /** Push the manager page from the todos section on Today. */
  async function openManager(page: import('@playwright/test').Page) {
    await page.getByTestId('todos-manage').click();
    await expect(page.getByTestId('todos-manage-page')).toBeVisible({ timeout: 10000 });
  }

  /** Open the add form on the manager page and type the name; the caller finishes and submits. */
  async function startTodo(page: import('@playwright/test').Page, name: string) {
    await page.getByTestId('todo-add').click();
    const nameInput = page.locator('input[placeholder="Todo name"]');
    await expect(nameInput).toBeVisible({ timeout: 5000 });
    await nameInput.fill(name);
  }

  const managerRow = (page: import('@playwright/test').Page, name: string) =>
    page.getByTestId('todo-manage-row').filter({ hasText: name });

  /** Remove a todo from the manager page, confirming the dialog. */
  async function removeTodo(page: import('@playwright/test').Page, name: string) {
    await managerRow(page, name).getByRole('button', { name: 'Remove' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Remove' }).click();
    await expect(managerRow(page, name)).toHaveCount(0, { timeout: 5000 });
  }

  async function loginAndGo(page: import('@playwright/test').Page, path = '/today') {
    await page.goto(`${baseURL}/login`);
    await page.waitForLoadState('domcontentloaded');
    await page.getByLabel('Email').fill(user.email);
    await page.getByLabel('Password').fill(user.password);
    await page.getByRole('button', { name: 'Log In' }).click();
    await page.waitForURL(/\/today/, { timeout: 15000 });
    if (path !== '/today') {
      await page.goto(`${baseURL}${path}`);
      await page.waitForURL(new RegExp(path), { timeout: 10000 });
    }
  }

  test('create, complete, and delete a todo', async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const page = await ctx.newPage();
    await loginAndGo(page);

    // With no todos the section is just its "Add a todo" row
    await expect(page.getByTestId('todos-section')).toBeVisible({ timeout: 10000 });
    await openManager(page);

    await startTodo(page, 'E2E Test Todo');
    await page.getByRole('button', { name: 'Add', exact: true }).click();
    await expect(managerRow(page, 'E2E Test Todo')).toBeVisible({ timeout: 5000 });

    // Back to Today: the todo appears in the list
    await page.goBack();
    const todoRow = page.getByTestId('todo-row').filter({ hasText: 'E2E Test Todo' });
    await expect(todoRow).toBeVisible({ timeout: 5000 });

    // Toggle complete (the round checkbox on the left)
    await todoRow.getByRole('checkbox').click();
    await expect(todoRow.locator('.line-through')).toBeVisible({ timeout: 3000 });

    // Delete from the manager
    await openManager(page);
    await removeTodo(page, 'E2E Test Todo');

    await page.goBack();
    await expect(page.getByText('E2E Test Todo')).not.toBeVisible({ timeout: 5000 });

    await ctx.close();
  });

  test('edit todo name persists after reload', async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const page = await ctx.newPage();
    await loginAndGo(page);

    await openManager(page);
    await startTodo(page, 'Todo To Edit');
    await page.getByRole('button', { name: 'Add', exact: true }).click();
    await expect(managerRow(page, 'Todo To Edit')).toBeVisible({ timeout: 5000 });

    // Edit swaps the row for the inline form
    await managerRow(page, 'Todo To Edit').getByRole('button', { name: 'Edit' }).click();
    const editInput = page.locator('input[maxlength="100"]').first();
    await expect(editInput).toBeVisible({ timeout: 5000 });
    await editInput.fill('Renamed Todo');
    await page.getByRole('button', { name: 'Save', exact: true }).first().click();
    await expect(managerRow(page, 'Renamed Todo')).toBeVisible({ timeout: 5000 });

    // Back on Today, the renamed todo is listed
    await page.goBack();
    await expect(page.getByTestId('todo-row').filter({ hasText: 'Renamed Todo' })).toBeVisible({ timeout: 5000 });

    // Reload and verify persistence
    await page.reload();
    await page.waitForURL(/\/today/);
    await page.waitForLoadState('domcontentloaded');
    await expect(page.getByText('Renamed Todo')).toBeVisible({ timeout: 10000 });

    // Clean up: delete the renamed todo
    await openManager(page);
    await removeTodo(page, 'Renamed Todo');

    await ctx.close();
  });

  test('todo with specific weekdays shows schedule in manager', async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const page = await ctx.newPage();
    await loginAndGo(page);

    await openManager(page);
    await startTodo(page, 'Weekday Todo');

    // Switch to "Specific days" schedule
    await page.getByRole('radio', { name: 'Specific days' }).click();

    // Default is Mon–Fri selected; deselect Tue, Thu, Fri to leave Mon and Wed
    await page.getByRole('button', { name: 'Tue' }).click();
    await page.getByRole('button', { name: 'Thu' }).click();
    await page.getByRole('button', { name: 'Fri' }).click();

    await page.getByRole('button', { name: 'Add', exact: true }).click();

    // The manager row shows the schedule in its sub-label ("Mon, Wed")
    const weekdayRow = managerRow(page, 'Weekday Todo');
    await expect(weekdayRow).toBeVisible({ timeout: 5000 });
    await expect(weekdayRow.getByText(/Mon.*Wed/)).toBeVisible({ timeout: 3000 });

    // Clean up
    await removeTodo(page, 'Weekday Todo');

    await ctx.close();
  });

  test('streak counter shows after consecutive completions', async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const page = await ctx.newPage();

    const today = new Date().toISOString().split('T')[0];
    const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
    const dayBefore = new Date(Date.now() - 2 * 86400000).toISOString().split('T')[0];

    // Create the todo
    const todoId = psql(
      `INSERT INTO todos (user_id, name, schedule) VALUES (${user.id}, 'Streak Test Todo', '{"type":"daily"}') RETURNING id`
    );

    // Insert completions for 3 consecutive days
    psql(`
      INSERT INTO todo_completions (todo_id, user_id, completion_date) VALUES
        (${todoId}, ${user.id}, '${dayBefore}'),
        (${todoId}, ${user.id}, '${yesterday}'),
        (${todoId}, ${user.id}, '${today}')
      ON CONFLICT DO NOTHING
    `);

    await loginAndGo(page);

    const todoRow = page.getByTestId('todo-row').filter({ hasText: 'Streak Test Todo' });
    await expect(todoRow).toBeVisible({ timeout: 10000 });

    // The streak shows when it is longer than one day — three consecutive days reads "3d"
    await expect(todoRow.getByText('3d')).toBeVisible({ timeout: 5000 });

    // Cleanup
    psql(`DELETE FROM todos WHERE id = ${todoId}`);

    await ctx.close();
  });

  test('streak resets after missed day', async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const page = await ctx.newPage();

    const today = new Date().toISOString().split('T')[0];
    // Skip yesterday — gap means streak resets to 1
    const threeDaysAgo = new Date(Date.now() - 3 * 86400000).toISOString().split('T')[0];

    const todoId = psql(
      `INSERT INTO todos (user_id, name, schedule) VALUES (${user.id}, 'Reset Streak Todo', '{"type":"daily"}') RETURNING id`
    );

    // Completions for today and 3 days ago (yesterday is missing — streak breaks)
    psql(`
      INSERT INTO todo_completions (todo_id, user_id, completion_date) VALUES
        (${todoId}, ${user.id}, '${threeDaysAgo}'),
        (${todoId}, ${user.id}, '${today}')
      ON CONFLICT DO NOTHING
    `);

    await loginAndGo(page);

    const todoRow = page.getByTestId('todo-row').filter({ hasText: 'Reset Streak Todo' });
    await expect(todoRow).toBeVisible({ timeout: 10000 });

    // Streak is 1 (today only), so no streak label is rendered (it needs > 1)
    await expect(todoRow.getByText('3d')).not.toBeVisible({ timeout: 2000 });
    await expect(todoRow.getByText('2d')).not.toBeVisible({ timeout: 2000 });

    // Cleanup
    psql(`DELETE FROM todos WHERE id = ${todoId}`);

    await ctx.close();
  });

  test('todo time of day displays in list', async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const page = await ctx.newPage();
    await loginAndGo(page);

    await openManager(page);
    await startTodo(page, 'Timed Todo');

    // Pick a time by tapping — no typing anywhere in this flow
    await pickTime(page, '08', '00');

    await page.getByRole('button', { name: 'Add', exact: true }).click();
    await expect(managerRow(page, 'Timed Todo')).toBeVisible({ timeout: 5000 });

    // The todo row on Today shows the time
    await page.goBack();
    const todoRow = page.getByTestId('todo-row').filter({ hasText: 'Timed Todo' });
    await expect(todoRow).toBeVisible({ timeout: 5000 });
    await expect(todoRow.getByText(/08:00/)).toBeVisible({ timeout: 3000 });

    // Clean up
    await openManager(page);
    await removeTodo(page, 'Timed Todo');

    await ctx.close();
  });

  test('Clear button empties the time picker and persists the cleared time', async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const page = await ctx.newPage();
    await loginAndGo(page);

    // Create a todo that has a time of day
    await openManager(page);
    await startTodo(page, 'Clearable Todo');
    await pickTime(page, '09', '30');
    await page.getByRole('button', { name: 'Add', exact: true }).click();

    // Reopen it for editing — the saved time should be loaded into the picker
    const row = managerRow(page, 'Clearable Todo');
    await expect(row).toBeVisible({ timeout: 5000 });
    await row.getByRole('button', { name: 'Edit' }).click();
    const timeInput = page.getByTestId('time-picker-trigger');
    await expect(timeInput).toHaveText('09:30');

    // The Clear button must not be covered by anything. The icon this field
    // once rendered was absolutely positioned against the wrapper that also
    // holds this button, so it landed on top of the label ("Clea🕑") and made
    // the button look broken. Assert no unrelated element overlaps its box.
    const clearBtn = page.getByRole('button', { name: 'Clear' });
    await expect(clearBtn).toBeVisible();
    const clearBox = (await clearBtn.boundingBox())!;
    const timeBox = (await timeInput.boundingBox())!;
    expect(timeBox.x + timeBox.width).toBeLessThanOrEqual(clearBox.x);

    const overlapping = await clearBtn.evaluate((btn) => {
      const target = btn.getBoundingClientRect();
      return [...(btn.closest('[data-stack-layer]') ?? document.body).querySelectorAll('*')]
        .filter((el) => el !== btn && !el.contains(btn) && !btn.contains(el))
        .filter((el) => {
          const r = el.getBoundingClientRect();
          return (
            r.width > 0 &&
            r.height > 0 &&
            r.left < target.right &&
            r.right > target.left &&
            r.top < target.bottom &&
            r.bottom > target.top
          );
        })
        // The shell's chrome (tab bar, add button) floats over the page by design.
        .filter((el) => !el.closest('[data-testid="tab-bar"], nav, [data-testid="toast"]'))
        .map((el) => `${el.tagName.toLowerCase()}:${(el.textContent ?? '').trim().slice(0, 12)}`);
    });
    expect(overlapping).toEqual([]);

    // Clearing empties the picker and hides the button
    await clearBtn.click();
    await expect(timeInput).toHaveText('Set time');
    await expect(clearBtn).toBeHidden();

    // Saving persists the cleared time
    await page.getByTestId('todo-form').getByRole('button', { name: 'Save' }).click();
    await expect(page.getByTestId('todo-form')).toBeHidden({ timeout: 5000 });
    await expect(managerRow(page, 'Clearable Todo').getByText(/09:30/)).toBeHidden();
    expect(
      psql(`SELECT COALESCE(time_of_day::text, 'NULL') FROM todos WHERE user_id = :id AND name = 'Clearable Todo'`, {
        id: user.id,
      })
    ).toBe('NULL');

    // Clean up
    await removeTodo(page, 'Clearable Todo');

    await ctx.close();
  });
});

// Its own user and its own describe: the suite above is describe.serial with a
// shared user, so a failure there leaves todos behind that would change which
// buttons this test sees.
test.describe('Todo time picker on a phone', () => {
  let mobileUser: { email: string; password: string; id: string };

  test.beforeAll(() => {
    mobileUser = createIsolatedUser('todos-mobile');
    psql(`UPDATE users SET onboarding_completed_at = NOW() WHERE id = ${mobileUser.id}`);
  });

  async function login(page: import('@playwright/test').Page, u: { email: string; password: string }) {
    await page.goto(`${baseURL}/login`);
    await page.waitForLoadState('domcontentloaded');
    await page.getByLabel('Email').fill(u.email);
    await page.getByLabel('Password').fill(u.password);
    await page.getByRole('button', { name: 'Log In' }).click();
    await page.waitForURL(/\/today/, { timeout: 15000 });
  }

  test('time is set by tapping only, with no typeable field, on a phone viewport', async ({ browser }) => {
    const ctx = await browser.newContext({
      storageState: { cookies: [], origins: [] },
      viewport: { width: 375, height: 812 },
      hasTouch: true,
      isMobile: true,
    });
    const page = await ctx.newPage();
    await login(page, mobileUser);

    await page.getByTestId('todos-manage').tap();
    await expect(page.getByTestId('todos-manage-page')).toBeVisible({ timeout: 10000 });
    await page.getByTestId('todo-add').tap();
    const nameInput = page.locator('input[placeholder="Todo name"]');
    await expect(nameInput).toBeVisible({ timeout: 5000 });
    await nameInput.fill('Tap Only Todo');

    // The time control must not be a field that raises a keyboard. A native
    // <input type="time"> counts as typing: on desktop it is a text field with
    // segments, and that is what this replaced.
    const trigger = page.getByTestId('time-picker-trigger');
    await expect(trigger).toBeVisible();
    expect(await trigger.evaluate((el) => el.tagName)).toBe('BUTTON');
    await expect(page.locator('input[type="time"]')).toHaveCount(0);
    await expect(page.locator('input[type="datetime-local"]')).toHaveCount(0);

    // Every hour and every minute step is reachable by tap
    await trigger.tap();
    const sheet = page.getByRole('dialog', { name: 'Time of day' });
    await expect(sheet).toBeVisible({ timeout: 5000 });
    await expect(sheet.getByRole('group', { name: 'Hour' }).getByRole('button')).toHaveCount(24);
    await expect(sheet.getByRole('group', { name: 'Minute' }).getByRole('button')).toHaveCount(12);
    await expect(sheet.locator('input')).toHaveCount(0);

    // Chips are comfortable touch targets and the sheet does not overflow
    const chip = sheet.getByRole('group', { name: 'Hour' }).getByRole('button', { name: '07', exact: true });
    const box = (await chip.boundingBox())!;
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);

    await chip.tap();
    await sheet.getByRole('group', { name: 'Minute' }).getByRole('button', { name: '45', exact: true }).tap();
    await sheet.getByRole('button', { name: 'Done' }).tap();
    await expect(trigger).toHaveText('07:45');

    await page.getByRole('button', { name: 'Add', exact: true }).tap();

    // Wait for the write to land before reading it back from the database
    const createdRow = page.getByTestId('todo-manage-row').filter({ hasText: 'Tap Only Todo' });
    await expect(createdRow).toBeVisible({ timeout: 5000 });
    expect(
      psql(`SELECT time_of_day FROM todos WHERE user_id = :id AND name = 'Tap Only Todo'`, { id: mobileUser.id })
    ).toBe('07:45');

    // Clean up
    await createdRow.getByRole('button', { name: 'Remove' }).tap();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Remove' }).tap();
    await expect(createdRow).toHaveCount(0, { timeout: 5000 });

    await ctx.close();
  });
});
