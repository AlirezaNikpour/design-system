import { describe, expect, it } from 'vitest';
import { buildStructureManifest } from './build-structure.mjs';

describe('buildStructureManifest', () => {
  it('scans workspace files, folder READMEs, and resolves cross-layer dependency edges', () => {
    const manifest = buildStructureManifest();

    expect(manifest.totalFiles).toBeGreaterThan(50);
    expect(manifest.totalEdges).toBeGreaterThan(40);
    expect(manifest.folderDescriptions['packages/components']).toBeTruthy();

    const mediaCard = manifest.files.find(
      (f) => f.path === 'packages/components/src/blocks/MediaCard/MediaCard.astro',
    );
    expect(mediaCard).toBeDefined();
    expect(mediaCard?.layer).toBe('blocks');
    expect(mediaCard?.componentSlug).toBe('media-card');
    expect(mediaCard?.imports).toContain('packages/components/src/ui/Card/index.ts');
    expect(mediaCard?.imports).toContain('packages/components/src/ui/Button/index.ts');

    const cardIndex = manifest.files.find(
      (f) => f.path === 'packages/components/src/ui/Card/index.ts',
    );
    expect(cardIndex?.dependents).toContain(
      'packages/components/src/blocks/MediaCard/MediaCard.astro',
    );

    const refCss = manifest.files.find((f) => f.path === 'apps/reference/src/styles/reference.css');
    expect(refCss?.imports).toContain('packages/tokens/src/generated/tokens.css');
  });
});
