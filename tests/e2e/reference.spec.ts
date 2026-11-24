import { expect, test } from '@playwright/test';

test.describe('Reference Website Interactions & Asset Integrity', () => {
  test('overview, token explorer, and component pages load with zero console errors or failed requests', async ({
    page,
  }) => {
    const errors: string[] = [];
    const failedAssets: string[] = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('response', (res) => {
      if (res.status() >= 400 && !res.url().includes('favicon')) {
        failedAssets.push(`${res.status()} ${res.url()}`);
      }
    });

    for (const url of [
      '/',
      '/tokens',
      '/components/button',
      '/components/media-card',
      '/components/hero',
    ]) {
      await page.goto(url);
      await expect(page.locator('h1').first()).toBeVisible();
    }

    expect(errors).toEqual([]);
    expect(failedAssets).toEqual([]);
  });

  test('search supports instant filtering and empty state reset', async ({ page }) => {
    await page.goto('/');
    const searchInput = page.locator('input[data-search-ready="true"]');
    await expect(searchInput).toBeVisible();
    await searchInput.click();
    await searchInput.fill('MediaCard');
    await expect(page.getByRole('region', { name: 'Search results' })).toContainText('MediaCard');

    await searchInput.fill('nonexistent-xyz-component');
    await expect(page.getByRole('region', { name: 'Search results' })).toContainText(
      'No matches for',
    );
    await page.getByRole('button', { name: 'Clear search' }).click();
    await expect(searchInput).toHaveValue('');
  });

  test('theme switcher, viewport switcher, props controls, and sandboxed CodeMirror playground work', async ({
    page,
  }) => {
    await page.goto('/components/button');

    // Theme switcher
    const themeSelect = page.locator('select[data-theme-ready="true"]');
    await expect(themeSelect).toBeVisible();
    await themeSelect.selectOption('client-x');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'client-x');

    // Scroll playground into view so client:visible hydrates
    const playgroundBanner = page.getByText('Astro components are compiled at build time.');
    await playgroundBanner.scrollIntoViewIfNeeded();
    await expect(page.locator('[data-playground-ready="true"]')).toBeVisible();

    // Viewport switcher
    await page.getByRole('button', { name: '390px' }).click();
    await expect(page.locator('#preview-frame-button')).toHaveCSS('max-width', '390px');
    await page.getByRole('button', { name: '1440px' }).click();
    await expect(page.locator('#preview-frame-button')).toHaveCSS('max-width', '1440px');

    // Props controls update rendered variant & text
    await page.getByLabel('Variant', { exact: true }).selectOption('outline');
    await page.getByLabel('Label Text', { exact: true }).fill('Custom Button Label');
    await expect(page.locator('#live-preview-button')).toContainText('Custom Button Label');
    await expect(page.getByLabel('Current control props JSON')).toContainText('"outline"');

    // Sandboxed iframe excludes allow-same-origin and renders initial component
    const iframe = page.locator('iframe[title="Button isolated sandbox preview"]');
    await expect(iframe).toHaveAttribute('sandbox', 'allow-scripts');
    const sandboxAttr = await iframe.getAttribute('sandbox');
    expect(sandboxAttr).not.toContain('allow-same-origin');

    // CodeMirror editor mounts and live-updates sandboxed iframe
    const cmContent = page.locator('[data-cm-panel="html"] .cm-content');
    await expect(cmContent).toBeVisible();
    await cmContent.click();
    await page.keyboard.press('Control+A');
    await page.keyboard.type('<button id="sandbox-edited">Live Edited Sandbox</button>');

    await expect(
      page
        .frameLocator('iframe[title="Button isolated sandbox preview"]')
        .locator('#sandbox-edited'),
    ).toHaveText('Live Edited Sandbox');

    // Reset restores original build-rendered HTML
    await page.getByRole('button', { name: 'Reset Playground' }).click();
    await expect(
      page
        .frameLocator('iframe[title="Button isolated sandbox preview"]')
        .locator('#sandbox-edited'),
    ).toHaveCount(0);
  });
});
