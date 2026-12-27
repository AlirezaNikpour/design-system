import { expect, test, type Page } from '@playwright/test';

/** WebGL output differs between GPUs and software renderers, so scenes are removed before capture. */
async function hideWebGl(page: Page, selector: string) {
  await page.evaluate((sel) => {
    for (const el of document.querySelectorAll<HTMLElement>(sel)) {
      el.style.setProperty('display', 'none', 'important');
    }
  }, selector);
}

test.describe('Visual Regression Baselines', () => {
  test('representative Atlas pages match tablet 768px and desktop 1440px baselines', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/?demo');
    await expect(page.locator('[data-atlas-ready="true"]')).toBeVisible({ timeout: 20_000 });
    await hideWebGl(page, '[data-atlas-view]');
    await expect(page).toHaveScreenshot('reference-home-1440.png', {
      animations: 'disabled',
      maxDiffPixelRatio: 0.01,
    });

    await page.setViewportSize({ width: 768, height: 1024 });
    await page.goto('/guide');
    await expect(page).toHaveScreenshot('reference-guide-768.png', {
      animations: 'disabled',
      maxDiffPixelRatio: 0.01,
    });
  });

  test('Atlas panels match the desktop baseline with the 3D stage hidden', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/?demo');
    await expect(page.locator('[data-atlas-ready="true"]')).toBeVisible({ timeout: 20_000 });
    await hideWebGl(page, '[data-atlas-view]');
    await expect(page).toHaveScreenshot('reference-atlas-1440.png', {
      animations: 'disabled',
      maxDiffPixelRatio: 0.02,
    });
  });
});
