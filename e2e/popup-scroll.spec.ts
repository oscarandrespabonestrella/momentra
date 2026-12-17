import { expect, test, type Page } from '@playwright/test';

/**
 * A field inside an element that scrolls on its own (a dialog body, a side panel): the popup is rendered
 * outside it, so it has to follow the field. Scroll events of inner elements do not bubble to the document.
 */
const popup = (page: Page) => page.locator('.cdk-overlay-container .mtr-popup');

/** Puts the demo of `picker` in a 160px high scrolling panel with room to scroll. */
async function putInScrollingPanel(page: Page, picker: string): Promise<void> {
  await page.locator(picker).first().evaluate((el) => {
    const panel = el.closest<HTMLElement>('.live')!;
    panel.id = 'panel';
    panel.style.cssText = 'display:block; height:160px; overflow:auto';
    panel.append(Object.assign(document.createElement('div'), { style: 'height:600px' }));
  });
}

/** Distance from the bottom of the field to the top of the popup. */
async function gap(page: Page, picker: string): Promise<number> {
  const field = await page.locator(picker).first().locator('.mtr-box').boundingBox();
  const box = await popup(page).boundingBox();
  return Math.round(box!.y - (field!.y + field!.height));
}

for (const [path, picker] of [
  ['/date-picker', 'mtr-date-picker'],
  ['/time-picker', 'mtr-time-picker'],
  ['/datetime-picker', 'mtr-datetime-picker'],
  ['/date-range', 'mtr-date-range-picker'],
]) {
  test(`${picker}: the popup follows the field when an inner panel scrolls`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 1200 });
    await page.goto(path);
    await putInScrollingPanel(page, picker);
    await page.locator(picker).first().getByRole('textbox').first().press('Alt+ArrowDown');
    await expect(popup(page)).toBeVisible();
    const before = await gap(page, picker);
    expect(before).toBeGreaterThanOrEqual(0);

    const scrolled = await page.locator('#panel').evaluate((el) => {
      el.scrollTop = 25;
      return el.scrollTop;
    });
    expect(scrolled).toBe(25);

    await expect.poll(() => gap(page, picker)).toBe(before);
    await expect(popup(page)).toBeVisible();
  });
}

test('scrolling a list inside the popup does not move it', async ({ page }) => {
  await page.goto('/time-picker');
  await page.locator('mtr-time-picker').first().getByRole('textbox').press('Alt+ArrowDown');
  const before = await popup(page).boundingBox();
  await popup(page).getByRole('listbox').first().evaluate((el) => (el.scrollTop += 60));
  await page.waitForTimeout(200);
  expect(await popup(page).boundingBox()).toEqual(before);
});
