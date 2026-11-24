import { expect, test } from '@playwright/test';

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
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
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
});
