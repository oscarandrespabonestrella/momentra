import { expect, test, type Locator, type Page } from '@playwright/test';

const popup = (page: Page) => page.locator('.cdk-overlay-container .mtr-popup');
const field = (page: Page, name: string) => page.getByRole('textbox', { name, exact: true });

/** In forced-colours mode shadows and backgrounds are dropped: only an outline shows where focus is. */
async function expectOutline(target: Locator): Promise<void> {
  await expect(target).toBeFocused();
  const outline = await target.evaluate((el) => {
    const style = getComputedStyle(el);
    return { style: style.outlineStyle, width: parseFloat(style.outlineWidth) };
  });
  expect(outline.style).toBe('solid');
  expect(outline.width).toBeGreaterThanOrEqual(2);
}

test.describe('time lists on a narrow screen', () => {
  test.use({ viewport: { width: 375, height: 800 } });

  for (const [path, name] of [
    ['/time-picker', 'Time'],
    ['/datetime-picker', 'Tabbed'],
  ]) {
    test(`scroll inside the popup (${name})`, async ({ page }) => {
      await page.goto(path);
      await field(page, name).press('Alt+ArrowDown');
      if (name === 'Tabbed') {
        await popup(page).getByRole('tab', { name: 'Time' }).click();
      }
      const list = popup(page).getByRole('listbox').first();
      await expect(list).toBeVisible();
      const size = await list.evaluate((el) => ({ shown: el.clientHeight, content: el.scrollHeight }));
      expect(size.shown).toBeLessThan(300);
      expect(size.content).toBeGreaterThan(size.shown);
      const button = popup(page).getByRole('button', { name: /^(Done|Set)$/ });
      const box = await button.boundingBox();
      expect(box!.y + box!.height).toBeLessThanOrEqual(800);
    });
  }
});

test.describe('focus is outlined for forced-colours mode', () => {
  test.use({ forcedColors: 'active' });

  test('calendar days, header buttons and popup buttons', async ({ page }) => {
    await page.goto('/datetime-picker');
    await field(page, 'Appointment').press('Alt+ArrowDown');
    await expectOutline(popup(page).locator('button.mtr-cell[tabindex="0"]'));
    for (const button of [popup(page).locator('.mtr-title'), popup(page).locator('.mtr-btn-primary')]) {
      await button.focus();
      await page.keyboard.press('Shift'); // keyboard modality, so `:focus-visible` applies
      await expectOutline(button);
    }
  });

  test('tabs and the month rail', async ({ page }) => {
    await page.goto('/datetime-picker');
    await field(page, 'Tabbed').press('Alt+ArrowDown');
    const date = popup(page).getByRole('tab', { name: 'Date' });
    await date.focus();
    await page.keyboard.press('ArrowRight');
    await expectOutline(popup(page).getByRole('tab', { name: 'Time' }));
    await page.goto('/calendar');
    const month = page.locator('.mtr-inf-rail-item').first();
    await month.focus();
    await page.keyboard.press('Shift');
    await expectOutline(month);
  });
});

test.describe('tabbed date-time picker', () => {
  test('works from the keyboard: day, time, Set', async ({ page }) => {
    await page.goto('/datetime-picker');
    const input = field(page, 'Tabbed');
    await input.press('Alt+ArrowDown');
    const day = popup(page).locator('button.mtr-cell:focus');
    await expect(day).toBeInViewport();
    await page.keyboard.press('PageDown');
    await expect(day).toBeInViewport({ ratio: 1 });
    await page.keyboard.press('Enter');
    await expect(popup(page).getByRole('option').and(page.locator(':focus'))).toBeVisible();
    await page.keyboard.press('ArrowDown');
    const set = popup(page).getByRole('button', { name: 'Set' });
    await expect(set).toBeEnabled(); // on the render after a time is chosen; `press` does not wait for it
    await set.press('Enter');
    await expect(popup(page)).toBeHidden();
    await expect(input).toBeFocused();
    await expect(input).not.toHaveValue('');
  });
});

test('picking a day does not scroll the infinite calendar', async ({ page }) => {
  await page.goto('/calendar');
  const scroller = page.locator('mtr-infinite-calendar .mtr-inf-scroll').first();
  await scroller.scrollIntoViewIfNeeded();
  await scroller.evaluate((el) => (el.scrollTop += 700));
  await page.waitForTimeout(200); // let the scroll handler settle
  const day = scroller.locator('button.mtr-cell').nth(await scroller.evaluate((el) => {
    const box = el.getBoundingClientRect();
    return Array.from(el.querySelectorAll('button.mtr-cell')).findIndex((b) => b.getBoundingClientRect().top > box.top + 60);
  }));
  const label = await day.getAttribute('aria-label');
  const before = await scroller.evaluate((el) => el.scrollTop);
  await day.click();
  await page.waitForTimeout(500);
  await expect(scroller.locator(`button.mtr-cell[aria-label="${label}"]`)).toBeFocused();
  expect(Math.abs((await scroller.evaluate((el) => el.scrollTop)) - before)).toBeLessThan(2);
});
