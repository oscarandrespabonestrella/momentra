import { expect, test, type Locator, type Page } from '@playwright/test';

/** What only a real browser can tell: rendered colours, corners, widths and scrolling. */

const popup = (page: Page) => page.locator('.cdk-overlay-container .mtr-popup');
const field = (page: Page, name: string) => page.getByRole('textbox', { name, exact: true });

/** WCAG contrast of a computed colour property of `target` against the first opaque background behind it. */
async function contrast(target: Locator, property: 'borderTopColor' | 'outlineColor'): Promise<number> {
  return target.evaluate((el, prop) => {
    const rgba = (css: string) => {
      const n = css.match(/[\d.]+/g)!.map(Number);
      return { rgb: n.slice(0, 3), alpha: n[3] ?? 1 };
    };
    let behind = el.parentElement;
    while (behind && rgba(getComputedStyle(behind).backgroundColor).alpha < 1) {
      behind = behind.parentElement;
    }
    const back = behind ? rgba(getComputedStyle(behind).backgroundColor).rgb : [255, 255, 255];
    const front = rgba(getComputedStyle(el)[prop]);
    const mixed = front.rgb.map((c, i) => c * front.alpha + back[i] * (1 - front.alpha));
    const luminance = (rgb: number[]) => {
      const [r, g, b] = rgb.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const [hi, lo] = [luminance(mixed), luminance(back)].sort((a, b) => b - a);
    return (hi + 0.05) / (lo + 0.05);
  }, property);
}

for (const scheme of ['light', 'dark'] as const) {
  test.describe(`${scheme} theme`, () => {
    test.use({ colorScheme: scheme });

    test('the field border has 3:1 contrast', async ({ page }) => {
      await page.goto('/date-picker');
      const box = page.locator('mtr-date-picker .mtr-box').first();
      await expect(box).toBeVisible();
      expect(await contrast(box, 'borderTopColor')).toBeGreaterThanOrEqual(3);
    });

    test('focus on header, day, footer and tab buttons has a 3:1 outline', async ({ page }) => {
      await page.goto('/datetime-picker');
      const check = async (selector: string) => {
        const button = popup(page).locator(selector).first();
        await button.focus();
        await page.keyboard.press('Shift'); // keyboard modality, so `:focus-visible` applies
        await expect(button).toBeFocused();
        expect(await button.evaluate((el) => parseFloat(getComputedStyle(el).outlineWidth)), selector).toBeGreaterThanOrEqual(2);
        expect(await contrast(button, 'outlineColor'), selector).toBeGreaterThanOrEqual(3);
      };
      await field(page, 'Appointment').fill('11/10/2026 10:00 AM');
      await field(page, 'Appointment').press('Alt+ArrowDown');
      for (const selector of ['.mtr-title', '.mtr-nav-next', 'button.mtr-cell.mtr-selected', '.mtr-btn-primary']) {
        await check(selector);
      }
      await page.keyboard.press('Escape');
      await field(page, 'Tabbed').press('Alt+ArrowDown');
      await check('[role="tab"][aria-selected="true"]');
    });
  });
}

test('range ends are rounded on their outer side in both directions', async ({ page }) => {
  const corners = async (selector: string) =>
    popup(page).locator(selector).first().evaluate((el) => {
      const style = getComputedStyle(el);
      return [style.borderTopLeftRadius, style.borderTopRightRadius].map((r) => parseFloat(r) > 0);
    });
  for (const dir of ['ltr', 'rtl']) {
    await page.goto('/date-range');
    await page.evaluate((value) => document.documentElement.setAttribute('dir', value), dir);
    const picker = page.locator('mtr-date-range-picker').first();
    await picker.getByRole('textbox').first().fill('2026-11-10');
    await picker.getByRole('textbox').last().fill('2026-11-12');
    await picker.getByRole('textbox').last().press('Alt+ArrowDown');
    await expect(popup(page)).toBeVisible();
    expect(await corners('.mtr-range-start'), `start, ${dir}`).toEqual(dir === 'ltr' ? [true, false] : [false, true]);
    expect(await corners('.mtr-range-end'), `end, ${dir}`).toEqual(dir === 'ltr' ? [false, true] : [true, false]);
  }
});

test('a header arrow at the limit keeps keyboard focus', async ({ page }) => {
  await page.goto('/date-picker');
  await field(page, 'Weekdays this month').press('Alt+ArrowDown');
  const next = popup(page).locator('.mtr-nav-next');
  await expect(next).toHaveAttribute('aria-disabled', 'true');
  await next.focus();
  await expect(next).toBeFocused();
  const title = await popup(page).locator('.mtr-title').textContent();
  await page.keyboard.press('Enter');
  await expect(next).toBeFocused();
  await expect(popup(page).locator('.mtr-title')).toHaveText(title!);
});

test('the infinite calendar fits a 320px wide screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto('/calendar');
  const calendar = page.locator('mtr-infinite-calendar').first();
  await calendar.scrollIntoViewIfNeeded();
  const host = (await calendar.boundingBox())!;
  const days = await calendar.locator('button.mtr-cell').evaluateAll((cells) =>
    cells.map((cell) => cell.getBoundingClientRect()).map(({ left, right, width }) => ({ left, right, width })),
  );
  expect(Math.max(...days.map((d) => d.right))).toBeLessThanOrEqual(host.x + host.width);
  expect(Math.min(...days.map((d) => d.width))).toBeGreaterThanOrEqual(24); // WCAG 2.5.8
});

test.describe('with reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('the infinite calendar jumps to a month instead of gliding', async ({ page }) => {
    await page.goto('/calendar');
    const calendar = page.locator('mtr-infinite-calendar').first();
    await calendar.scrollIntoViewIfNeeded();
    await page.waitForTimeout(300); // let the first scroll settle
    const positions = await calendar.evaluate(async (el) => {
      const scroller = el.querySelector('.mtr-inf-scroll')!;
      const before = scroller.scrollTop;
      const seen = new Set<number>();
      el.querySelectorAll<HTMLElement>('.mtr-inf-rail-item')[8].click();
      for (let i = 0; i < 60; i++) {
        await new Promise((resolve) => requestAnimationFrame(resolve));
        seen.add(Math.round(scroller.scrollTop));
      }
      seen.delete(Math.round(before));
      return [...seen];
    });
    expect(positions).toHaveLength(1);
  });
});
