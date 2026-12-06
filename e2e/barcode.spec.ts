import { test, expect } from './fixtures/auth';
import { login } from './fixtures/auth';
import { openAddFood } from './fixtures/helpers';

test.describe('Barcode Lookup', () => {
  test('a scanned product becomes a line in the basket', async ({ page }) => {
    await login(page);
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
  });
});
