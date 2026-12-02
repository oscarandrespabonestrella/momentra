import { expect, test, type Page } from '@playwright/test';

/** The text field of the date picker named `label` on the docs page. */
const dateField = (page: Page, label: string) => page.getByRole('textbox', { name: label, exact: true });
const popup = (page: Page) => page.locator('.cdk-overlay-container .mtr-popup');
const focusedCell = (page: Page) => page.locator('.cdk-overlay-container button.mtr-cell:focus');

test.describe('date picker', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/date-picker');
    await expect(dateField(page, 'Date')).toBeVisible();
  });

  test('keyboard: Alt+↓ opens, arrows move, Enter selects and focus returns to the field', async ({ page }) => {
    const field = dateField(page, 'Date');
    await field.click();
    await field.fill('11/10/2026');
    await field.press('Alt+ArrowDown');

    await expect(popup(page)).toBeVisible();
    await expect(focusedCell(page)).toHaveText('10');
    await page.keyboard.press('ArrowRight');
    await expect(focusedCell(page)).toHaveText('11');
    await page.keyboard.press('Enter');

    await expect(popup(page)).toBeHidden();
    await expect(field).toBeFocused();
    await expect(field).toHaveValue('11/11/2026');
  });

  test('typing holds back a date that may still grow, and commits it on Tab', async ({ page }) => {
    const field = dateField(page, 'Date');
    const value = page.locator('doc-demo').first().getByText(/^Value:/);
    await field.click();
    await field.fill('');
    await field.pressSequentially('2026-11-2');

    await expect(value).toHaveText('Value: null');
    await expect(field).not.toHaveAttribute('aria-invalid', 'true');
    await field.press('Tab');

    await expect(field).toHaveValue('11/02/2026');
    await expect(value).not.toHaveText('Value: null');
  });

  test('an outside click returns focus from the popup to the field', async ({ page }) => {
    const field = dateField(page, 'Date');
    await field.press('Alt+ArrowDown');
    await expect(focusedCell(page)).toBeVisible();

    await page.getByRole('heading', { level: 1 }).click(); // plain content inside <main tabindex="-1">

    await expect(popup(page)).toBeHidden();
    await expect(field).toBeFocused();
  });

  test('an outside click on another field keeps focus there', async ({ page }) => {
    await dateField(page, 'Date').press('Alt+ArrowDown');
    await expect(focusedCell(page)).toBeVisible();

    const other = dateField(page, 'Weekdays this month');
    await other.click();

    await expect(popup(page)).toBeHidden();
    await expect(other).toBeFocused();
  });

  test('Escape closes the popup and Tab stays inside it while open', async ({ page }) => {
    const field = dateField(page, 'Date');
    await field.press('Alt+ArrowDown');
    await expect(focusedCell(page)).toBeVisible();

    for (let i = 0; i < 6; i++) {
      await page.keyboard.press('Tab');
      await expect(page.locator('.cdk-overlay-container :focus')).toHaveCount(1);
    }
    await page.keyboard.press('Escape');

    await expect(popup(page)).toBeHidden();
    await expect(field).toBeFocused();
  });
});

test.describe('date range picker', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/date-range');
  });

  const rangeInputs = (page: Page) => page.locator('mtr-date-range-picker').first().locator('input');

  test('completes a typed start with a mouse pick in the right-hand month', async ({ page }) => {
    const [start, end] = [rangeInputs(page).nth(0), rangeInputs(page).nth(1)];
    await start.fill('11/20/2026'); // the popup then opens on November and December 2026
    await start.press('Alt+ArrowDown');
    await page.locator('.cdk-overlay-container').getByRole('gridcell', { name: /^Friday, December 4, 2026/ }).click();

    await expect(popup(page)).toBeHidden();
    await expect(start).toHaveValue('11/20/2026');
    await expect(end).toHaveValue('12/04/2026');
  });

  test('closing returns focus to the input the popup was opened from', async ({ page }) => {
    const end = rangeInputs(page).nth(1);
    await end.click();
    await end.press('Alt+ArrowDown');
    await expect(focusedCell(page)).toBeVisible();

    await page.keyboard.press('Escape');

    await expect(end).toBeFocused();
  });
});

test.describe('right-to-left', () => {
  test('arrow keys follow the visual direction under dir="rtl"', async ({ page }) => {
    await page.goto('/date-picker');
    await page.evaluate(() => document.documentElement.setAttribute('dir', 'rtl'));
    const field = dateField(page, 'Date');
    await field.fill('11/10/2026');
    await field.press('Alt+ArrowDown');
    await expect(focusedCell(page)).toHaveText('10');

    await page.keyboard.press('ArrowLeft'); // in RTL, ← is the next day

    await expect(focusedCell(page)).toHaveText('11');
    await expect(page.locator('.cdk-overlay-container .mtr-popup')).toHaveAttribute('dir', 'rtl');
  });
});
