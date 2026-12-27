import { expect, test } from '@playwright/test';

test.describe('Atlas keyboard navigation', () => {
  test('skip link and primary navigation are reachable with Tab', async ({ page }) => {
    await page.goto('/guide');
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Skip to main content' })).toBeFocused();

    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Project Atlas' })).toBeFocused();

    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Guide' })).toBeFocused();
  });
});
