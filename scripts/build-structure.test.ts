import { describe, expect, it } from 'vitest';
import { buildStructureManifest, componentDocsHref } from './build-structure.mjs';

describe('buildStructureManifest', () => {
  const manifest = buildStructureManifest();
  const file = (path: string) => manifest.files.find((f) => f.path === path);

  it('scans the workspace through the atlas engine', () => {
    expect(manifest.schemaVersion).toBe(1);
    expect(manifest.projectName).toBe('design-system');
    expect(manifest.totalFiles).toBeGreaterThan(50);
    expect(manifest.totalEdges).toBeGreaterThan(40);
    expect(manifest.files.some((f) => f.path.includes('/test/fixtures/'))).toBe(false);
    expect(manifest.files.some((f) => f.path.startsWith('apps/reference/src/generated/'))).toBe(
      false,
    );
    expect(
      manifest.folders.find((f) => f.path === 'packages/components')?.description,
    ).toBeTruthy();
  });

  it('resolves cross-package and component edges with docs links', () => {
    const mediaCard = file('packages/components/src/blocks/MediaCard/MediaCard.astro');
    expect(mediaCard?.role).toBe('block');
    expect(mediaCard?.docsHref).toBe('/components/media-card');
    expect(mediaCard?.imports).toContain('packages/components/src/ui/Card/index.ts');
    expect(mediaCard?.imports).toContain('packages/components/src/ui/Button/index.ts');

    expect(file('packages/components/src/ui/Card/index.ts')?.dependents).toContain(
      'packages/components/src/blocks/MediaCard/MediaCard.astro',
    );
    expect(file('apps/reference/src/styles/reference.css')?.imports).toContain(
      'packages/tokens/src/generated/tokens.css',
    );
  });

  it('maps component folders to docs pages', () => {
    expect(componentDocsHref('packages/components/src/ui/Button/Button.astro')).toBe(
      '/components/button',
    );
    expect(componentDocsHref('packages/components/src/sections/CTASection/index.ts')).toBe(
      '/components/cta-section',
    );
    expect(componentDocsHref('packages/content/src/index.ts')).toBeNull();
  });
});
