/**
 * Captures the README screenshots from the seeded demo account, in light and
 * dark, on a desktop and a phone viewport.
 *
 *   npm run screenshots          # stack + seed + capture (see package.json)
 *   npx tsx scripts/screenshots.ts   # capture only, against a running stack
 *
 * Writes docs/screenshots/{name}-{desktop|mobile}-{light|dark}.png:
 * today, add-sheet, entry, trends, settings and person (a linked account's
 * read-only day). hero.png is composed from the light captures.
 */
import { chromium, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { mkdirSync, readFileSync } from 'fs';

const BASE = process.env.SCREENSHOT_BASE_URL || 'http://localhost:3001';
const OUT = 'docs/screenshots';
const EMAIL = 'demo@schautrack.app';
const PASSWORD = 'demo1234demo';

type Scheme = 'light' | 'dark';
type Device = 'desktop' | 'mobile';

const DEVICES: Record<Device, { viewport: { width: number; height: number }; deviceScaleFactor: number; isMobile: boolean; hasTouch: boolean }> = {
  desktop: { viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2, isMobile: false, hasTouch: false },
  mobile: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
};

/**
 * Wait for the view to stop moving. Rings and bars animate on mount, so a
 * capture taken too early freezes them mid-sweep.
 */
async function settle(page: Page) {
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.waitForTimeout(1200);
}

async function login(page: Page) {
  await page.goto(`${BASE}/login`);
  await page.waitForLoadState('domcontentloaded');
  await page.getByLabel('Email').fill(EMAIL);
  await page.getByLabel('Password').fill(PASSWORD);
  const captcha = page.getByLabel(/captcha|challenge/i).first();
  if (await captcha.isVisible({ timeout: 800 }).catch(() => false)) await captcha.fill('1');
  await page.getByRole('button', { name: 'Log In', exact: true }).click();
  await page.waitForURL(/\/today/, { timeout: 20000 });
  // A first login opens the welcome sheet over everything; dismiss it for good.
  const welcome = page.getByTestId('welcome-tour-close');
  if (await welcome.isVisible({ timeout: 2500 }).catch(() => false)) {
    await welcome.click();
    await page.getByTestId('welcome-tour').waitFor({ state: 'detached', timeout: 5000 }).catch(() => {});
  }
  await settle(page);
}

/** Locator.isVisible() does not wait; this does, up to `ms`. */
const appears = (l: ReturnType<Page['locator']>, ms = 5000) => l.waitFor({ timeout: ms }).then(() => true, () => false);

async function shot(page: Page, name: string, device: Device, scheme: Scheme, fullPage = false) {
  await settle(page);
  const file = `${OUT}/${name}-${device}-${scheme}.png`;
  await page.screenshot({ path: file, fullPage });
  console.log(`  ${file}`);
}

async function captureSet(context: BrowserContext, device: Device, scheme: Scheme) {
  const page = await context.newPage();
  await login(page);
  const shoot = (name: string, fullPage = false) => shot(page, name, device, scheme, fullPage);

  // Today
  await page.goto(`${BASE}/today`);
  await shoot('today');

  // Entry detail: the first row of the day.
  const row = page.getByTestId('entry-row').first();
  if (await appears(row)) {
    await row.click();
    await page.getByTestId('meal-title').waitFor({ timeout: 10000 });
    await shoot('entry');
  }

  // Add sheet, with the favorites visible. The phone has a floating button; the sidebar has its own.
  await page.goto(`${BASE}/today`);
  await settle(page);
  const add = device === 'mobile' ? page.getByTestId('add-button') : page.getByTestId('sidebar-add');
  await add.click();
  await page.getByRole('dialog').first().waitFor({ timeout: 10000 });
  await shoot('add-sheet');

  // Trends
  await page.goto(`${BASE}/trends`);
  await page.getByTestId('trends-page').waitFor({ timeout: 10000 });
  await shoot('trends', true);

  // Settings
  await page.goto(`${BASE}/settings`);
  await page.getByTestId('settings-root').waitFor({ timeout: 10000 });
  await shoot('settings', true);

  // A linked account's read-only day.
  await page.goto(`${BASE}/settings/linked`);
  const person = page.locator('[data-testid^="link-open-"]').first();
  if (await appears(person)) {
    await person.click();
    await page.getByTestId('person-day').waitFor({ timeout: 10000 });
    await shoot('person');
  } else {
    console.log('  (no linked account on the demo user; skipping person)');
  }

  await page.close();
}

/**
 * Compose the README hero: the desktop app with two phones in front of it.
 *
 * Rendered as a page and screenshotted rather than stitched with an image
 * library — the browser is already here, and CSS gives us rounded corners,
 * bezels and shadows for free. Source images are inlined so the page has no
 * external requests to wait on.
 */
async function composeHero(browser: Browser) {
  const inline = (file: string) => `data:image/png;base64,${readFileSync(`${OUT}/${file}`).toString('base64')}`;

  const html = `<!doctype html><html><head><meta charset="utf-8"><style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { width: 1600px; height: 900px; background: #f2f2f7; display: grid; place-items: center; }
    .stage {
      position: relative; width: 1600px; height: 900px; overflow: hidden;
      background: linear-gradient(160deg, #eef3ee 0%, #f2f2f7 55%, #e7efe9 100%);
    }
    .desktop {
      position: absolute; right: 60px; top: 130px; width: 1010px; height: 616px;
      overflow: hidden; border-radius: 18px;
      box-shadow: 0 0 0 1px rgba(0,0,0,0.08), 0 40px 90px rgba(0,0,0,0.28);
    }
    .desktop img { width: 100%; display: block; }
    .phone {
      position: absolute; width: 250px; overflow: hidden;
      border-radius: 38px; border: 8px solid #1c1c1e; background: #1c1c1e;
      box-shadow: 0 0 0 1px rgba(0,0,0,0.2), 0 34px 74px rgba(0,0,0,0.38);
    }
    .phone img { width: 100%; display: block; }
    .phone-back { left: 70px; top: 140px; }
    .phone-front { left: 310px; top: 285px; }
  </style></head><body>
    <div class="stage">
      <div class="desktop"><img src="${inline('today-desktop-light.png')}"></div>
      <div class="phone phone-back"><img src="${inline('today-mobile-light.png')}"></div>
      <div class="phone phone-front"><img src="${inline('add-sheet-mobile-light.png')}"></div>
    </div>
  </body></html>`;

  const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 2 });
  await page.setContent(html, { waitUntil: 'load' });
  await page.locator('.stage').screenshot({ path: `${OUT}/hero.png` });
  await page.close();
  console.log(`  ${OUT}/hero.png (composed)`);
}

(async () => {
  mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  console.log(`capturing from ${BASE}`);

  for (const scheme of ['light', 'dark'] as Scheme[]) {
    // The landing page is a guest page: no session needed.
    const guest = await browser.newContext({ ...DEVICES.desktop, colorScheme: scheme });
    const landing = await guest.newPage();
    await landing.goto(`${BASE}/`);
    await shot(landing, 'landing', 'desktop', scheme);
    await guest.close();

    for (const device of ['desktop', 'mobile'] as Device[]) {
      const context = await browser.newContext({ ...DEVICES[device], colorScheme: scheme });
      await captureSet(context, device, scheme);
      await context.close();
    }
  }

  await composeHero(browser);
  await browser.close();
})();
