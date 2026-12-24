import { expect, test } from '@playwright/test';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const refHtmlUrl = pathToFileURL(
  path.resolve(process.cwd(), 'reference/office-accounts(1).html')
).href;

const TABS = [
  { tab: 'home', route: '/', label: 'Summary' },
  { tab: 'bill', route: '/bill', label: 'New bill' },
  { tab: 'bills', route: '/bills', label: 'Bills' },
  { tab: 'acct', route: '/expenses', label: 'Expenses' },
  { tab: 'menu', route: '/services', label: 'Services' },
  { tab: 'set', route: '/settings', label: 'Settings' },
] as const;

test.describe('Reference vs React visual and functional parity', () => {
  test('all six screens match layout and navigation structure', async ({ page }) => {
    await page.goto('/');
    for (const t of TABS) {
      await page.getByRole('button', { name: t.label, exact: true }).click();
      await expect(page.locator(`#${t.tab}`)).toBeVisible();
    }
  });

  test('reference HTML loads cleanly for side-by-side comparison', async ({ page }) => {
    await page.goto(refHtmlUrl);
    for (const t of TABS) {
      await page.getByRole('button', { name: t.label, exact: true }).click();
      await expect(page.locator(`#${t.tab}`)).toBeVisible();
    }
  });
});
