import { expect, test } from '@playwright/test';

/** Runs on emulated phones only (see playwright.config.ts): `touchUi="auto"` becomes a bottom sheet. */
test('touchUi="auto" opens a bottom sheet on a phone, and the backdrop closes it', async ({ page }) => {
  await page.goto('/date-picker');
  const picker = page.locator('mtr-date-picker').filter({ has: page.getByRole('textbox', { name: 'Adaptive', exact: true }) });
  await picker.getByRole('button', { name: 'Open calendar' }).tap();

  const sheet = page.locator('.cdk-overlay-container .mtr-popup.mtr-touch');
  await expect(sheet).toBeVisible();
  const box = await sheet.boundingBox();
  const viewport = page.viewportSize()!;
  expect(box!.width).toBeGreaterThanOrEqual(viewport.width - 1); // spans the viewport
  expect(Math.round(box!.y + box!.height)).toBeGreaterThanOrEqual(viewport.height - 1); // sits at the bottom

  const cell = sheet.locator('button.mtr-cell').first();
  const cellBox = await cell.boundingBox();
  expect(cellBox!.height).toBeGreaterThanOrEqual(44); // touch-sized targets

  await page.locator('.cdk-overlay-backdrop').tap({ position: { x: 10, y: 10 } });
  await expect(sheet).toBeHidden();
});
