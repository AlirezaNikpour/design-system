import { analyzeProject, type AtlasInputFile } from '@agency/atlas';
import { describe, expect, it } from 'vitest';
import { computeGalaxyLayout } from './layout';
import { layoutInputFor } from './pipeline';
import { computeFlowLayout, computeTree2DLayout, computeTreeLayout } from './scene/layouts';
import { parseSnapshot } from './snapshot';
import { buildIndex, useAtlas } from './store';

const FILES: AtlasInputFile[] = [
  {
    path: 'package.json',
    content: JSON.stringify({ name: 'demo', dependencies: { react: '19' } }),
  },
  { path: 'src/main.tsx', content: "import { App } from './App';\nApp();\n" },
  {
    path: 'src/App.tsx',
    content: "import { Card } from './components/Card';\nexport const App = () => Card();\n",
  },
  {
    path: 'src/components/Card.tsx',
    content: "import './Card.css';\nexport const Card = () => null;\n",
  },
  { path: 'src/components/Card.css', content: '.card { color: red; }\n' },
  { path: 'src/lib/format.ts', content: 'export const format = (n: number) => `${n}`;\n' },
  { path: 'README.md', content: '# Demo\n' },
];

const manifest = analyzeProject(FILES, { projectName: 'demo' });

describe('Atlas client helpers', () => {
  it('indexes folders and their direct children', () => {
    const index = buildIndex(manifest);
    expect(index.files.size).toBe(manifest.files.length);
    expect(index.children.get('.')?.folders).toContain('src');
    expect(index.children.get('src/components')?.files).toEqual(
      expect.arrayContaining(['src/components/Card.tsx', 'src/components/Card.css']),
    );
    expect(index.order.get(manifest.files[0]!.path)).toBe(0);
  });

  it('computes a deterministic, finite galaxy layout', () => {
    const input = layoutInputFor(manifest);
    const a = computeGalaxyLayout(input);
    const b = computeGalaxyLayout(input);
    expect(a).toHaveLength(manifest.files.length * 3);
    expect(Array.from(a).every(Number.isFinite)).toBe(true);
    expect(Array.from(a)).toEqual(Array.from(b));
  });

  it('lays out the expanded tree with the root above its children', () => {
    const index = buildIndex(manifest);
    const nodes = computeTreeLayout(index, new Set(['.', 'src', 'src/components']), 'demo');
    const root = nodes.find((n) => n.parent === null);
    const card = nodes.find((n) => n.path === 'src/components/Card.tsx');
    expect(root).toBeDefined();
    expect(card).toBeDefined();
    expect(card!.position[1]).toBeLessThan(root!.position[1]);
    // Collapsed folders hide their files
    const collapsed = computeTreeLayout(index, new Set(['.']), 'demo');
    expect(collapsed.some((n) => n.path === 'src/components/Card.tsx')).toBe(false);
  });

  it('hides file leaves in compact tree mode', () => {
    const index = buildIndex(manifest);
    const dense = computeTreeLayout(
      index,
      new Set(['.', 'src', 'src/components']),
      'demo',
      'compact',
    );
    expect(dense.some((n) => n.kind === 'file')).toBe(false);
    expect(dense.some((n) => n.kind === 'folder')).toBe(true);
  });

  it('builds a 2D icicle with positive dimensions', () => {
    const index = buildIndex(manifest);
    const map = computeTree2DLayout(
      index,
      new Set(['.', 'src', 'src/components']),
      'demo',
      'files',
    );
    expect(map.width).toBeGreaterThan(0);
    expect(map.height).toBeGreaterThan(0);
    expect(map.nodes.some((n) => n.kind === 'file')).toBe(true);
  });

  it('spaces the files of an open folder so no two tree dots overlap', () => {
    const index = buildIndex(manifest);
    const nodes = computeTreeLayout(index, new Set(['.', 'src', 'src/components']), 'demo');
    const files = nodes.filter((n) => n.kind === 'file');
    expect(files.length).toBeGreaterThan(1);
    let closest = Infinity;
    for (let i = 0; i < files.length; i += 1) {
      for (let j = i + 1; j < files.length; j += 1) {
        const a = files[i]!.position;
        const b = files[j]!.position;
        closest = Math.min(closest, Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]));
      }
    }
    expect(closest).toBeGreaterThan(0.8);
  });

  it('places every flow stage file in its own lane', () => {
    const { stages } = computeFlowLayout(manifest);
    expect(stages.length).toBe(manifest.flow.stages.length);
    const xs = stages.map((s) => s.x);
    expect(new Set(xs).size).toBe(xs.length);
  });

  it('round-trips snapshots and rejects unrelated JSON', () => {
    const wrapped = JSON.stringify({
      format: 'agency-atlas-snapshot',
      version: 1,
      exportedAt: new Date().toISOString(),
      manifest,
    });
    expect(parseSnapshot(wrapped).projectName).toBe('demo');
    expect(parseSnapshot(JSON.stringify(manifest)).files).toHaveLength(manifest.files.length);
    expect(() => parseSnapshot('{"hello":"world"}')).toThrow();
    expect(() => parseSnapshot('not json')).toThrow();
  });

  it('keeps the GitHub project on a GitHub map and clears it for a local drop', () => {
    useAtlas.getState().setProject({
      manifest,
      origin: 'github',
      positions: null,
      sources: null,
      githubProject: {
        id: '00000000-0000-4000-8000-000000000001',
        fullName: 'acme/app',
        access: 'owner',
        private: true,
      },
    });
    expect(useAtlas.getState().githubProject?.fullName).toBe('acme/app');
    useAtlas
      .getState()
      .setShareTarget({ id: '00000000-0000-4000-8000-000000000001', fullName: 'acme/app' });
    useAtlas.getState().setProject({
      manifest,
      origin: 'drop',
      positions: null,
      sources: {},
    });
    expect(useAtlas.getState().origin).toBe('drop');
    expect(useAtlas.getState().githubProject).toBeNull();
    expect(useAtlas.getState().shareTarget).toBeNull();
  });
});
