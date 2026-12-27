import { expect, test } from '@playwright/test';

test.describe('Atlas website interactions', () => {
  test('home and guide load with zero console errors or failed requests', async ({ page }) => {
    const errors: string[] = [];
    const failedAssets: string[] = [];

    page.on('console', (msg) => {
      if (msg.type() !== 'error') return;
      const text = msg.text();
      // Local preview has no Vercel insights script, and auth-off returns 503 for session checks.
      if (text.includes('Failed to load resource')) return;
      errors.push(text);
    });
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('response', (res) => {
      const url = res.url();
      if (res.status() < 400 || url.includes('favicon')) return;
      if (url.includes('/_vercel/insights/')) return;
      if (url.includes('/api/auth/get-session') && res.status() === 503) return;
      failedAssets.push(`${res.status()} ${url}`);
    });

    await page.goto('/guide');
    await expect(page.locator('h1').first()).toBeVisible();
    await page.goto('/?demo');
    await expect(page.locator('[data-atlas-ready="true"]')).toBeVisible({ timeout: 20_000 });

    expect(errors).toEqual([]);
    expect(failedAssets).toEqual([]);
  });

  test('retired design-system routes send visitors back to Atlas', async ({ page }) => {
    for (const url of ['/tokens', '/system/overview', '/components/button', '/stories/hero']) {
      await page.goto(url);
      await expect(page.getByRole('link', { name: 'Components' })).toHaveCount(0);
      await expect(page.getByRole('link', { name: 'Tokens' })).toHaveCount(0);
      await expect(page).not.toHaveURL(new RegExp(url.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
      const atlasHome = page.getByRole('button', { name: 'Load project' });
      const signIn = page.getByRole('heading', { name: /sign in/i });
      await expect(atlasHome.or(signIn).first()).toBeVisible({ timeout: 20_000 });
    }
  });
});
