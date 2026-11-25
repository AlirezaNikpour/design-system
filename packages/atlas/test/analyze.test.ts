import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  analyzeProject,
  findCycles,
  isBinaryPath,
  type AtlasInputFile,
  type AtlasManifest,
} from '../src/index.ts';

const FIXTURE = fileURLToPath(new URL('./fixtures/astro-site', import.meta.url));

function readTree(root: string): AtlasInputFile[] {
  const out: AtlasInputFile[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const abs = join(dir, name);
      if (statSync(abs).isDirectory()) {
        walk(abs);
        continue;
      }
      const path = relative(root, abs).split(sep).join('/');
      out.push({
        path,
        size: statSync(abs).size,
        content: isBinaryPath(path) ? null : readFileSync(abs, 'utf8'),
      });
    }
  };
  walk(root);
  return out;
}

const fixtureFiles = readTree(FIXTURE);
const manifest: AtlasManifest = analyzeProject(
  [
    ...fixtureFiles,
    { path: 'node_modules/astro/index.js', content: 'export {}' },
    { path: 'package-lock.json', content: '{}' },
  ],
  { now: new Date('2026-01-01T00:00:00Z') },
);
const file = (path: string) => {
  const found = manifest.files.find((f) => f.path === path);
  if (!found) throw new Error(`missing ${path}`);
  return found;
};

describe('analyzeProject on an Astro fixture', () => {
  it('skips dependencies and lockfiles and keeps every source file', () => {
    expect(manifest.totalFiles).toBe(fixtureFiles.length);
    expect(manifest.skippedCount).toBe(2);
    expect(manifest.generatedAt).toBe('2026-01-01T00:00:00.000Z');
    expect(manifest.projectName).toBe('harbor-studio');
  });

  it('detects the stack from package.json and config files', () => {
    const ids = manifest.stack.map((s) => s.id);
    expect(ids).toEqual(
      expect.arrayContaining([
        'astro',
        'react',
        'typescript',
        'zod',
        'mdx',
        'playwright',
        'vercel',
      ]),
    );
  });

  it('classifies roles and derives routes', () => {
    expect(file('src/pages/index.astro')).toMatchObject({ role: 'route', route: '/' });
    expect(file('src/pages/projects/[slug].astro')).toMatchObject({
      role: 'route',
      route: '/projects/[slug]',
    });
    expect(file('src/pages/rss.xml.ts')).toMatchObject({ role: 'route', route: '/rss.xml' });
    expect(file('api/quote.ts')).toMatchObject({ role: 'api', route: '/api/quote' });
    expect(file('src/pages/_README.md').role).toBe('doc');
    expect(file('src/content.config.ts').role).toBe('schema');
    expect(file('src/schemas/project.ts').role).toBe('schema');
    expect(file('src/content/projects/alpha.md').role).toBe('content');
    expect(file('src/lib/content.ts').role).toBe('lib');
    expect(file('src/layouts/BaseLayout.astro').role).toBe('layout');
    expect(file('src/templates/ProjectTemplate.astro').role).toBe('template');
    expect(file('src/components/sections/Hero.astro').role).toBe('section');
    expect(file('src/components/ui/Button.astro').role).toBe('ui');
    expect(file('src/styles/global.css').role).toBe('style');
    expect(file('src/assets/alpha.jpg').role).toBe('asset');
    expect(file('astro.config.mjs').role).toBe('config');
    expect(file('scripts/check-content.mjs').role).toBe('script');
    expect(file('tests/home.spec.ts').role).toBe('test');
  });

  it('resolves tsconfig aliases, conventional aliases, relative and extension imports', () => {
    expect(file('src/pages/index.astro').imports).toEqual([
      'src/lib/content.ts',
      'src/templates/ProjectTemplate.astro',
    ]);
    expect(file('src/pages/rss.xml.ts').imports).toEqual(['src/lib/content.ts']);
    expect(file('src/pages/projects/[slug].astro').imports).toContain('src/lib/content.ts');
    expect(file('src/components/sections/Hero.astro').imports).toEqual([
      'src/components/ui/Button.astro',
    ]);
    expect(file('src/content.config.ts').imports).toEqual(['src/schemas/project.ts']);
    expect(file('src/layouts/BaseLayout.astro').imports).toEqual(['src/styles/global.css']);
    expect(file('src/styles/global.css').imports).toEqual(['src/styles/tokens.css']);
    expect(file('api/quote.ts').imports).toEqual(['src/schemas/quote.ts']);
  });

  it('links content entries to the images they reference', () => {
    expect(file('src/content/projects/alpha.md').imports).toEqual(['src/assets/alpha.jpg']);
    expect(manifest.edges).toContainEqual({
      from: 'src/content/projects/alpha.md',
      to: 'src/assets/alpha.jpg',
      kind: 'asset',
    });
  });

  it('computes dependents and external imports', () => {
    expect(file('src/components/ui/Button.astro').dependents).toEqual([
      'src/components/sections/Hero.astro',
      'src/components/ui/Card.astro',
    ]);
    expect(file('src/lib/content.ts').dependents).toHaveLength(3);
    expect(file('src/lib/content.ts').externalImports).toEqual(['astro:content']);
    expect(file('src/schemas/project.ts').externalImports).toEqual(['zod']);
    expect(file('src/templates/ProjectTemplate.astro').externalImports).toEqual([]);
  });

  it('finds hotspots, orphans, cycles and entry points', () => {
    expect(manifest.metrics.hotspots[0]?.path).toBe('src/lib/content.ts');
    expect(manifest.metrics.orphans).toContain('src/lib/unused.ts');
    expect(manifest.metrics.orphans).not.toContain('src/pages/index.astro');
    expect(manifest.metrics.cycles).toContainEqual(['src/lib/format.ts', 'src/lib/site.ts']);
    expect(manifest.metrics.entryPoints).toEqual(
      expect.arrayContaining(['api/quote.ts', 'src/pages/index.astro']),
    );
  });

  it('reads the architecture chain from the docs', () => {
    expect(manifest.flow.source).toBe('docs');
    expect(manifest.flow.sourcePath).toBe('docs/architecture.md');
    expect(manifest.flow.stages.map((s) => s.label)).toEqual([
      'content',
      'schema',
      'content.ts',
      'route',
      'template',
      'section',
      'UI primitive',
    ]);
    expect(manifest.flow.stages[2]?.files).toEqual(['src/lib/content.ts']);
    expect(manifest.flow.stages[3]?.files).toContain('src/pages/index.astro');
  });

  it('falls back to an inferred flow without docs', () => {
    const noDocs = analyzeProject(fixtureFiles.filter((f) => !f.path.startsWith('docs/')));
    expect(noDocs.flow.source).toBe('inferred');
    expect(noDocs.flow.stages[0]?.roles).toEqual(['content']);
  });

  it('writes plain-language explanations', () => {
    expect(file('src/pages/projects/[slug].astro').explanation).toMatch(
      /\/projects\/\[slug\].*dynamic/,
    );
    expect(file('src/pages/index.astro').explanation).toContain('Gets its data from content');
    expect(file('src/components/ui/Button.astro').explanation).toMatch(/Used by 2 files/);
    expect(file('src/lib/unused.ts').explanation).toMatch(/possibly unused/);
    expect(file('package.json').explanation).toMatch(/Project manifest/);
    expect(file('scripts/check-content.mjs').explanation).toContain('npm run check:content');
    expect(file('src/content.config.ts').explanation).toMatch(/content collections/);
  });

  it('describes folders using local READMEs', () => {
    const pages = manifest.folders.find((f) => f.path === 'src/pages');
    expect(pages?.description).toMatch(/Each file in this folder becomes a URL/);
    expect(pages?.parent).toBe('src');
    const root = manifest.folders[0];
    expect(root?.path).toBe('.');
    expect(root?.fileCount).toBe(manifest.totalFiles);
  });

  it('builds a project story with entry points and an edit guide', () => {
    expect(manifest.story.headline).toBe('Harbor Studio');
    expect(manifest.story.summary).toMatch(/Marketing site/);
    expect(manifest.story.startHere[0]?.path).toBe('README.md');
    expect(manifest.story.startHere.map((s) => s.path)).toEqual(
      expect.arrayContaining([
        'docs/architecture.md',
        'astro.config.mjs',
        'src/content.config.ts',
        'src/pages/index.astro',
      ]),
    );
    const tasks = Object.fromEntries(manifest.story.editGuide.map((g) => [g.task, g.path]));
    expect(tasks['Add or rename a page']).toBe('src/pages');
    expect(tasks['Change text, images, or data on a page']).toBe('src/content/projects');
  });

  it('explains npm scripts', () => {
    const dev = manifest.scripts.find((s) => s.name === 'dev');
    expect(dev?.explanation).toMatch(/development server/);
  });

  it('accepts Windows-style paths and docsHref callbacks', () => {
    const result = analyzeProject(
      [
        { path: 'src\\lib\\a.ts', content: "import './b';" },
        { path: 'src\\lib\\b.ts', content: 'export const b = 1;' },
      ],
      { docsHref: (p) => (p.endsWith('b.ts') ? '/docs/b' : null) },
    );
    expect(result.edges).toEqual([{ from: 'src/lib/a.ts', to: 'src/lib/b.ts', kind: 'import' }]);
    expect(result.files.find((f) => f.path === 'src/lib/b.ts')?.docsHref).toBe('/docs/b');
  });
});

describe('injected routes', () => {
  const result = analyzeProject([
    {
      path: 'astro.config.mjs',
      content:
        "import { siteRouting } from './config/site-routes.mjs';\nexport default { integrations: [siteRouting] };",
    },
    {
      path: 'config/site-routes.mjs',
      content: [
        "import { routePatterns } from '../src/site/routes.ts';",
        'const routes = [',
        "  { pattern: routePatterns.service, file: '_service.astro' },",
        "  { pattern: '/404', file: '_404.astro' },",
        '];',
        'export const siteRouting = {',
        "  hooks: { 'astro:config:setup': ({ injectRoute }) => {",
        '    for (const r of routes) injectRoute({ pattern: r.pattern, entrypoint: `./src/pages/${r.file}` });',
        '  } },',
        '};',
      ].join('\n'),
    },
    {
      path: 'src/site/routes.ts',
      content:
        "export const pages = { home: '/', services: '/services/' };\nexport const routePatterns = { service: `${pages.services}[service]/` };",
    },
    { path: 'src/pages/_home.astro', content: '---\n---\n<h1>Home</h1>' },
    { path: 'src/pages/_service.astro', content: '---\n---\n<h1>Service</h1>' },
    { path: 'src/pages/_standard.astro', content: '---\n---\n<h1>Plain</h1>' },
    { path: 'src/pages/_404.astro', content: '---\n---\n<h1>Missing</h1>' },
    { path: 'src/pages/_README.md', content: '# Routes\n\nNothing here is routed by file name.' },
    { path: 'src/content/pages/privacy.md', content: '---\ntitle: Privacy\n---\nText' },
  ]);
  const byPath = (path: string) => result.files.find((f) => f.path === path);

  it('resolves URLs from the registry and explicit pattern pairs', () => {
    expect(byPath('src/pages/_home.astro')).toMatchObject({
      role: 'route',
      route: '/',
      routeVia: 'config/site-routes.mjs',
    });
    expect(byPath('src/pages/_service.astro')).toMatchObject({
      role: 'route',
      route: '/services/[service]/',
    });
    expect(byPath('src/pages/_404.astro')).toMatchObject({ role: 'route', route: '/404' });
    expect(byPath('src/pages/_standard.astro')).toMatchObject({ role: 'route', route: null });
    expect(byPath('src/pages/_standard.astro')?.explanation).toMatch(/injectRoute/);
  });

  it('links the integration to its route files and keeps content pages as content', () => {
    expect(result.edges).toContainEqual({
      from: 'config/site-routes.mjs',
      to: 'src/pages/_service.astro',
      kind: 'route',
    });
    expect(byPath('src/pages/_home.astro')?.dependents).toEqual(['config/site-routes.mjs']);
    expect(byPath('src/pages/_README.md')?.role).toBe('doc');
    expect(byPath('src/content/pages/privacy.md')?.role).toBe('content');
    expect(result.metrics.orphans).toEqual([]);
  });
});

describe('findCycles', () => {
  it('returns strongly connected components with more than one node', () => {
    const cycles = findCycles(
      ['a', 'b', 'c', 'd'],
      [
        { from: 'a', to: 'b', kind: 'import' },
        { from: 'b', to: 'c', kind: 'import' },
        { from: 'c', to: 'a', kind: 'import' },
        { from: 'c', to: 'd', kind: 'import' },
      ],
    );
    expect(cycles).toEqual([['a', 'b', 'c']]);
  });
});

describe('a Next.js app with Drizzle, docs and a Mac-made zip', () => {
  const result = analyzeProject([
    { path: '__MACOSX/app/._page.tsx', content: 'junk' },
    {
      path: 'package.json',
      content: JSON.stringify({
        name: 'desk',
        dependencies: {
          next: '16.0.0',
          react: '19.0.0',
          'drizzle-orm': '1.0.0',
          pg: '8.0.0',
          'better-auth': '1.0.0',
        },
        scripts: { 'db:migrate': 'tsx src/server/db/migrate.ts', dev: 'next dev' },
      }),
    },
    { path: 'drizzle.config.ts', content: 'export default {};' },
    { path: 'Caddyfile', content: 'example.com' },
    { path: 'drizzle/0000_init.sql', content: 'create table users (id int);' },
    { path: 'src/server/db/migrate.ts', content: 'export const run = () => 1;' },
    { path: 'src/app/layout.tsx', content: 'export default function Layout() { return null; }' },
    {
      path: 'src/app/(app)/layout.tsx',
      content: 'export default function Layout() { return null; }',
    },
    {
      path: 'src/app/(app)/page.tsx',
      content: "import { Shell } from '@/components/Shell';\nexport default Shell;",
    },
    { path: 'src/components/Shell.tsx', content: 'export const Shell = () => null;' },
    { path: 'src/instrumentation.ts', content: 'export function register() {}' },
    { path: 'src/lib/unused.ts', content: 'export const unused = 1;' },
    {
      path: 'docs/readme-flow.md',
      content: [
        '# Flow',
        '',
        '4. Project API token \u2192 Assist Desk \u2192 Project \u2192 Issue API token',
        '',
        '`Shell \u2192 Settings \u2192 Team`',
      ].join('\n'),
    },
  ]);
  const byPath = (path: string) => result.files.find((f) => f.path === path);

  it('ignores __MACOSX resource forks', () => {
    expect(result.files.some((f) => f.path.startsWith('__MACOSX'))).toBe(false);
  });

  it('detects the data and auth stack', () => {
    const ids = result.stack.map((s) => s.id);
    expect(ids).toEqual(expect.arrayContaining(['drizzle', 'postgres', 'better-auth', 'caddy']));
  });

  it('classifies SQL migrations as data and Caddyfile as config', () => {
    expect(byPath('drizzle/0000_init.sql')?.role).toBe('data');
    expect(byPath('Caddyfile')?.role).toBe('config');
  });

  it('does not report framework conventions or script entry points as orphans', () => {
    expect(result.metrics.orphans).not.toContain('src/app/layout.tsx');
    expect(result.metrics.orphans).not.toContain('src/app/(app)/layout.tsx');
    expect(result.metrics.orphans).not.toContain('src/instrumentation.ts');
    expect(result.metrics.orphans).not.toContain('src/server/db/migrate.ts');
    expect(result.metrics.orphans).toContain('src/lib/unused.ts');
  });

  it('ignores prose chains whose stages match no files', () => {
    expect(result.flow.source).toBe('inferred');
    expect(result.flow.stages.every((s) => s.files.length > 0)).toBe(true);
  });
});
