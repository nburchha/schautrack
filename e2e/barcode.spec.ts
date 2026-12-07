import { test, expect } from './fixtures/auth';
import { login } from './fixtures/auth';
import { openAddFood, psql } from './fixtures/helpers';

test.describe('Barcode Lookup', () => {
  test('a scanned product becomes a line in the basket', async ({ page }) => {
    // The server answers a scan with the catalog food; seeding it and answering
    // the lookup here keeps the spec off Open Food Facts (rate limits, outages).
    const ean = '4000417025005';
    psql(`DELETE FROM foods WHERE source = 'off' AND source_code = '${ean}'`);
    const foodId = psql(
      `INSERT INTO foods (source, source_code, name, kcal_100g, protein_100g, carbs_100g, fat_100g)
       VALUES ('off', '${ean}', 'Test Chocolate Bar', 540, 7, 57, 31) RETURNING id`,
    );

    await login(page);
    await page.route('**/api/barcode/*', (route) => route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        ok: true,
        name: 'Test Chocolate Bar',
        caloriesPer100g: 540,
        macrosPer100g: { protein: 7, carbs: 57, fat: 31 },
        servingSize: '40g',
        servingQuantity: 40,
        food: {
          id: Number(foodId),
          source: 'off',
          source_code: ean,
          name: 'Test Chocolate Bar',
          source_classification: null,
          calories_per_100g: 540,
          macros_per_100g: { protein_g: 7, carbs_g: 57, fat_g: 31, fiber_g: null, sugar_g: null },
        },
      }),
    }));
    await openAddFood(page);

    // The scanner sits beside the food search: a scan adds a component.
    await page.getByTestId('food-search-scan').click();

    // Modal should open. Scoped to the scanner layer: the add-food sheet that
    // holds the scan button is a dialog too.
    const modal = page.locator('[data-modal-layer="scanner"]');
    await expect(modal).toBeVisible();

    // Switch to Manual tab
    await modal.getByRole('button', { name: 'Manual' }).click();

    // Enter barcode and look up
    await modal.locator('input[inputmode="numeric"]').fill('4000417025005');
    await modal.getByRole('button', { name: 'Look up' }).click();

    // Wait for result (external API call)
    await expect(modal.getByTestId('barcode-kcal')).toBeVisible({ timeout: 15000 });

    // Choose the amount and add it
    await modal.getByTestId('barcode-grams').fill('40');
    await modal.getByTestId('barcode-pick').click();

    // Modal closes; the product is a line in the basket with those grams.
    await expect(modal).not.toBeVisible();
    const sheet = page.getByRole('dialog', { name: 'Add food' });
    await sheet.getByTestId('basket-summary').click();
    await expect(sheet.getByTestId('basket-line')).toHaveCount(1);
    await expect(sheet.getByTestId('basket-grams')).toHaveValue('40');

    psql(`DELETE FROM foods WHERE id = ${foodId}`);
  });
});
