import { describe, expect, it } from 'vitest';
import { buildStructureManifest } from './build-structure.mjs';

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
    expect(manifest.folders.find((f) => f.path === 'packages/atlas')?.description).toBeTruthy();
  });

  it('resolves cross-package edges inside the remaining workspace', () => {
    const atlasApp = file('apps/reference/src/components/atlas/AtlasApp.tsx');
    expect(atlasApp?.imports?.length).toBeGreaterThan(0);
    expect(file('packages/atlas/src/index.ts')?.dependents?.length).toBeGreaterThan(0);
    expect(file('apps/reference/src/styles/reference.css')?.imports).toContain(
      'apps/reference/src/styles/cinema.css',
    );
  });
});
