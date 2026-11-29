import { expect, test, type Page } from '@playwright/test';

/**
 * axe in a real browser, with colour contrast (jsdom cannot compute colours, so the unit tests skip
 * that rule). Checks the components and their open popups in the light and dark themes; the docs
 * page around them is excluded.
 */
const axePath = require.resolve('axe-core/axe.min.js'); // Playwright loads specs as CommonJS

interface AxeViolation {
  id: string;
  help: string;
  nodes: { target: string[] }[];
}

async function axe(page: Page): Promise<AxeViolation[]> {
  await page.addScriptTag({ path: axePath });
  return page.evaluate(async () => {
    const w = window as unknown as { axe: { run(context: unknown, options: unknown): Promise<{ violations: AxeViolation[] }> } };
    const result = await w.axe.run(
      { include: [['mtr-date-picker'], ['mtr-date-range-picker'], ['mtr-calendar'], ['.cdk-overlay-container']] },
      { resultTypes: ['violations'] },
    );
    return result.violations.map((v) => ({ id: v.id, help: v.help, nodes: v.nodes.map((n) => ({ target: n.target })) }));
  });
}

const summary = (violations: AxeViolation[]) =>
  violations.map((v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(' ')).join(', ')})`);

for (const scheme of ['light', 'dark'] as const) {
  test.describe(`${scheme} theme`, () => {
    test.use({ colorScheme: scheme });

    test('date picker and its open popup pass axe, colour contrast included', async ({ page }) => {
      await page.goto('/date-picker');
      await page.getByRole('textbox', { name: 'Date', exact: true }).press('Alt+ArrowDown');
      await expect(page.locator('.cdk-overlay-container .mtr-popup')).toBeVisible();

      expect(summary(await axe(page))).toEqual([]);
    });

    test('range picker and its two-month popup pass axe, colour contrast included', async ({ page }) => {
      await page.goto('/date-range');
      await page.locator('mtr-date-range-picker').first().locator('input').first().press('Alt+ArrowDown');
      await expect(page.locator('.cdk-overlay-container .mtr-popup')).toBeVisible();

      expect(summary(await axe(page))).toEqual([]);
    });
  });
}
