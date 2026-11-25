import { expect, test, type Page } from '@playwright/test';

/** WebGL output differs between GPUs and software renderers, so scenes are removed before capture. */
async function hideWebGl(page: Page, selector: string) {
  await page.evaluate((sel) => {
    for (const el of document.querySelectorAll<HTMLElement>(sel)) {
      el.style.setProperty('display', 'none', 'important');
    }
  }, selector);
}

const STORY_SLUGS = ['button', 'card', 'media-card', 'hero', 'faq', 'cta-banner'] as const;
const THEMES = ['default', 'dark'] as const;

test.describe('Visual Regression Baselines', () => {
  for (const slug of STORY_SLUGS) {
    for (const theme of THEMES) {
      test(`story "${slug}" (${theme}) matches baseline at desktop`, async ({ page }) => {
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto(`/stories/${slug}?theme=${theme}`);
        await page.waitForSelector('[data-story-preview]');
        await expect(page.locator('[data-story-preview]')).toHaveScreenshot(
          `story-${slug}-${theme}-1440.png`,
          { animations: 'disabled', maxDiffPixelRatio: 0.01 },
        );
      });
    }
  }

  test('Hero story matches mobile 390px baseline in client-x sample theme', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/stories/hero?theme=client-x');
    await page.waitForSelector('[data-story-preview]');
    await expect(page.locator('[data-story-preview]')).toHaveScreenshot(
      'story-hero-client-x-390.png',
      { animations: 'disabled', maxDiffPixelRatio: 0.01 },
    );
  });

  test('representative reference pages match tablet 768px and desktop 1440px baselines', async ({
    page,
  }) => {
    // Reduced motion renders the final state of scroll and text reveals deterministically
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    // The constellation swaps its SVG poster for WebGL at an arbitrary moment, so drop both
    await hideWebGl(page, '[data-hero-stage]');
    await expect(page).toHaveScreenshot('reference-home-1440.png', {
      animations: 'disabled',
      maxDiffPixelRatio: 0.01,
    });

    await page.setViewportSize({ width: 768, height: 1024 });
    await page.goto('/tokens');
    await expect(page).toHaveScreenshot('reference-tokens-768.png', {
      animations: 'disabled',
      maxDiffPixelRatio: 0.01,
    });
  });

  test('Atlas panels match the desktop baseline with the 3D stage hidden', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/structure?demo');
    await expect(page.locator('[data-atlas-ready="true"]')).toBeVisible({ timeout: 20_000 });
    await hideWebGl(page, '[data-atlas-view]');
    await expect(page).toHaveScreenshot('reference-atlas-1440.png', {
      animations: 'disabled',
      maxDiffPixelRatio: 0.02,
    });
  });
});
