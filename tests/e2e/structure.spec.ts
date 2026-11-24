import { expect, test } from '@playwright/test';

test.describe('Project Structure Explorer (/structure)', () => {
  test('syncs Tree View, 2D SVG Dependency Graph, Inspector, and URL hash state', async ({
    page,
  }) => {
    await page.goto('/structure');

    const explorer = page.locator('[data-structure-ready="true"]');
    await explorer.scrollIntoViewIfNeeded();
    await expect(explorer).toBeVisible();

    // Default selection shows MediaCard inspector & component docs link
    const inspector = page.getByLabel('Selected module details');
    await expect(inspector).toContainText(
      'packages/components/src/blocks/MediaCard/MediaCard.astro',
    );
    await expect(inspector.getByRole('link', { name: /Open Component Docs/ })).toHaveAttribute(
      'href',
      '/components/media-card',
    );

    // Clicking a node in the 2D SVG Dependency Graph updates URL hash, Tree selection, and Inspector
    const heroGraphNode = page.locator(
      'g[data-graph-node="packages/components/src/sections/Hero/Hero.astro"]',
    );
    await heroGraphNode.click();

    await expect
      .poll(() => new URL(page.url()).hash)
      .toBe(`#path=${encodeURIComponent('packages/components/src/sections/Hero/Hero.astro')}`);
    await expect(inspector).toContainText('packages/components/src/sections/Hero/Hero.astro');
    await expect(
      page.locator('button[data-tree-path="packages/components/src/sections/Hero/Hero.astro"]'),
    ).toHaveAttribute('aria-pressed', 'true');

    // Filtering the Tree View and selecting an item updates Graph + Inspector + Hash
    const filterInput = page.getByPlaceholder('Filter files by path, layer, or folder summary...');
    await filterInput.fill('CtaBanner.astro');

    const ctaTreeBtn = page.locator(
      'button[data-tree-path="packages/components/src/sections/CtaBanner/CtaBanner.astro"]',
    );
    await ctaTreeBtn.click();

    await expect
      .poll(() => new URL(page.url()).hash)
      .toBe(
        `#path=${encodeURIComponent('packages/components/src/sections/CtaBanner/CtaBanner.astro')}`,
      );
    await expect(inspector).toContainText(
      'packages/components/src/sections/CtaBanner/CtaBanner.astro',
    );
    await expect(inspector.getByRole('link', { name: /Open Component Docs/ })).toHaveAttribute(
      'href',
      '/components/cta-banner',
    );

    // Zoom controls update SVG group transform cleanly
    await page.getByRole('button', { name: 'Clear filter' }).click();
    await page.getByRole('button', { name: 'Zoom in graph' }).click();
    await expect(
      page
        .getByRole('region', {
          name: '2D layered dependency graph showing module import direction',
        })
        .locator('svg > g')
        .first(),
    ).toHaveAttribute('transform', /scale\(1\)/);
  });

  test('hydrates directly from #path=... URL hash deep link', async ({ page }) => {
    const target = 'packages/components/src/ui/Button/Button.astro';
    await page.goto(`/structure#path=${encodeURIComponent(target)}`);

    const explorer = page.locator('[data-structure-ready="true"]');
    await explorer.scrollIntoViewIfNeeded();
    await expect(explorer).toBeVisible();

    const inspector = page.getByLabel('Selected module details');
    await expect(inspector).toContainText(target);
    await expect(inspector.getByRole('link', { name: /Open Component Docs/ })).toHaveAttribute(
      'href',
      '/components/button',
    );
  });
});
