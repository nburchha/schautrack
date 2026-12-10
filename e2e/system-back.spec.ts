import { test, expect, type Page } from '@playwright/test';
import { createIsolatedUser, loginUser, psql } from './fixtures/helpers';
import { entryRow } from './fixtures/today';

/**
 * WebKit (iOS, an installed PWA included) animates a history pop itself — the
 * edge swipe slides a snapshot away and commits the navigation — and the app only
 * sees a `popstate`. Playing its own exit as well made the page you had just
 * swiped away slide in again from the right, and out a second time, once the
 * snapshot lifted (layer still ~half on screen, the page below still dimmed and
 * shifted).
 *
 * Chromium has no such gesture, so the pop is `history.back()` and the engine is
 * told it is WebKit via `navigator.vendor`, which is the only thing the app reads.
 * The viewport is a phone's so the layer travels a real distance.
 */
const PHONE = { width: 393, height: 852 };
const WEBKIT = 'Apple Computer, Inc.';

let user: { email: string; password: string; id: string };

test.describe('Back, when the system already animated it', () => {
  test.beforeAll(() => {
    user = createIsolatedUser('system-back');
    // A fresh user's welcome tour would open over Today and swallow the tap on the row.
    psql(`UPDATE users SET onboarding_completed_at = NOW() WHERE id = ${user.id}`);
    psql(`INSERT INTO calorie_entries (user_id, entry_date, amount, entry_name) VALUES (${user.id}, CURRENT_DATE, 472, 'Back swipe meal')`);
  });

  async function openEntry(browser: import('@playwright/test').Browser, vendor: string, standalone = true) {
    const { context, page } = await loginUser(browser, user.email, user.password);
    await page.setViewportSize(PHONE);
    await context.addInitScript(
      ({ v, installed }) => {
        Object.defineProperty(navigator, 'vendor', { get: () => v });
        Object.defineProperty(navigator, 'standalone', { value: installed });
      },
      { v: vendor, installed: standalone },
    );
    await page.goto('/today');
    const row = entryRow(page, 'Back swipe meal');
    await expect(row).toBeVisible({ timeout: 15000 });
    await row.click();
    await page.waitForSelector('[data-stack-layer][data-state="open"]', { timeout: 10000 });
    // Let the push settle: the page below is now shifted and dimmed.
    await page.waitForTimeout(700);
    return { context, page };
  }

  /** Run `trigger` in the page and sample the top layer and the page below every frame for `ms`. */
  async function sample(page: Page, trigger: 'history.back()' | 'nav-back', ms = 900) {
    if (trigger === 'nav-back') {
      await page.evaluate(() => {
        (window as unknown as { __go: () => void }).__go = () => (document.querySelector('[data-testid=nav-back]') as HTMLElement).click();
      });
    } else {
      await page.evaluate(() => {
        (window as unknown as { __go: () => void }).__go = () => history.back();
      });
    }
    return page.evaluate(
      (duration) =>
        new Promise<{ layerX: number | null; belowX: number; belowOpacity: number }[]>((resolve) => {
          const out: { layerX: number | null; belowX: number; belowOpacity: number }[] = [];
          const t0 = performance.now();
          // Sample where the browser is about to paint, not inside a rAF callback: motion applies
          // its values in its own frame callback, and a ResizeObserver callback runs after every
          // rAF callback of the frame. Resizing a 1px probe each frame makes it fire every frame.
          const probe = document.createElement('div');
          probe.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;pointer-events:none';
          document.body.appendChild(probe);
          const ro = new ResizeObserver(() => {
            const layer = document.querySelector('[data-stack-layer]');
            const below = document.querySelector('[data-stack-content]') as HTMLElement;
            out.push({
              layerX: layer ? Math.round(layer.getBoundingClientRect().x) : null,
              belowX: Math.round(below.getBoundingClientRect().x),
              belowOpacity: +getComputedStyle(below).opacity,
            });
            if (performance.now() - t0 >= duration) {
              ro.disconnect();
              probe.remove();
              resolve(out);
            }
          });
          ro.observe(probe);
          let wide = false;
          const tick = () => {
            wide = !wide;
            probe.style.width = wide ? '2px' : '1px';
            requestAnimationFrame(tick);
          };
          (window as unknown as { __go: () => void }).__go();
          requestAnimationFrame(tick);
        }),
      ms,
    );
  }

  test('a system pop leaves no second slide: the layer is gone and the page below is already at rest', async ({ browser }) => {
    const { context, page } = await openEntry(browser, WEBKIT);
    const frames = await sample(page, 'history.back()');
    await expect(page).toHaveURL(/\/today(\?|$)/);

    // The layer never starts moving …
    expect(frames.filter((f) => f.layerX !== null && f.layerX > 0)).toEqual([]);
    // … and from the first frame it is gone, the page below is neither shifted nor dimmed.
    const gone = frames.filter((f) => f.layerX === null);
    expect(gone.length).toBeGreaterThan(0);
    for (const f of gone) {
      expect(f.belowX).toBe(0);
      expect(f.belowOpacity).toBe(1);
    }
    await context.close();
  });

  test('in a Safari tab, the toolbar back button (no system animation) still slides the layer out', async ({ browser }) => {
    const { context, page } = await openEntry(browser, WEBKIT, false);
    const frames = await sample(page, 'history.back()');
    expect(frames.filter((f) => f.layerX !== null && f.layerX > 20 && f.layerX < PHONE.width - 20).length).toBeGreaterThan(6);
    await context.close();
  });

  test('in a Safari tab, a pop that follows an edge touch is the system swipe: no second slide', async ({ browser }) => {
    const { context, page } = await openEntry(browser, WEBKIT, false);
    // What WebKit delivers when the finger goes down at the left edge.
    await page.evaluate(() => window.dispatchEvent(Object.assign(new Event('touchstart'), { touches: [{ clientX: 5 }] })));
    const frames = await sample(page, 'history.back()');
    expect(frames.filter((f) => f.layerX !== null && f.layerX > 0)).toEqual([]);
    expect(frames.some((f) => f.layerX === null)).toBe(true);
    await context.close();
  });

  test('the Back button still slides the layer out, even in WebKit', async ({ browser }) => {
    const { context, page } = await openEntry(browser, WEBKIT);
    const frames = await sample(page, 'nav-back');
    await expect(page).toHaveURL(/\/today(\?|$)/);
    // A real slide: many frames part-way across the screen, not a jump.
    expect(frames.filter((f) => f.layerX !== null && f.layerX > 20 && f.layerX < PHONE.width - 20).length).toBeGreaterThan(6);
    await context.close();
  });

  test('without a system animation (Chromium) a browser back still slides the layer out', async ({ browser }) => {
    const { context, page } = await openEntry(browser, 'Google Inc.');
    const frames = await sample(page, 'history.back()');
    expect(frames.filter((f) => f.layerX !== null && f.layerX > 20 && f.layerX < PHONE.width - 20).length).toBeGreaterThan(6);
    await context.close();
  });
});
