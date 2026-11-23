// A browser older than the app needs (here: no CSS zoom, as Firefox before 126): the
// parent reads what to do, and the app does not start behind the message.

import { expect, test } from '@playwright/test';
import { shot } from './robot.ts';
import ui from '../src/content/ui.el.json' with { type: 'json' };

test('an old browser gets a message for the parent, not an empty screen', async ({ page }, info) => {
  await page.addInitScript(() => {
    const supports = CSS.supports.bind(CSS);
    CSS.supports = ((a: string, b?: string) => (a === 'zoom' ? false : b === undefined ? supports(a) : supports(a, b))) as typeof CSS.supports;
  });
  await page.goto('./');
  await expect(page.getByText(ui['start.old.body'])).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-old-browser', '');
  await page.waitForTimeout(1000);
  await expect(page.locator('.go')).toHaveCount(0);
  await shot(page, info, 'old browser');
});

test('a current browser goes straight to the app', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('.go')).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText(ui['start.old.body'])).toHaveCount(0);
});
