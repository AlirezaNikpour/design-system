import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { strToU8, zipSync } from 'fflate';

const ready = (page: Page) => page.locator('[data-atlas-ready="true"]');
/** First loads boot workers and software WebGL, which is slow on a cold CI runner. */
const waitForAtlas = (page: Page) => expect(ready(page)).toBeVisible({ timeout: 20_000 });
const inspector = (page: Page) => page.getByRole('region', { name: 'Selected module details' });
const hashFor = (target: string) => `#path=${encodeURIComponent(target)}`;

test.describe('Atlas (/)', () => {
  test('loads the demo and syncs search, tree, Inspector and URL hash', async ({ page }) => {
    await page.goto('/?demo');
    await waitForAtlas(page);
    await expect(page.getByRole('heading', { level: 1, name: 'design-system' })).toBeVisible();
    await expect(page.locator('[data-atlas-file-count]')).toContainText('files');

    const target = 'apps/reference/src/components/atlas/AtlasApp.tsx';
    await page.locator('#atlas-search').fill('AtlasApp.tsx');
    await page.locator(`button[data-tree-path="${target}"]`).click();

    await expect.poll(() => new URL(page.url()).hash).toBe(hashFor(target));
    await expect(inspector(page)).toContainText(target);

    // Clearing search reveals the tree with the selection's folders expanded
    await page.getByRole('button', { name: 'Clear search' }).click();
    await expect(page.locator(`[role="treeitem"][data-tree-path="${target}"]`)).toHaveAttribute(
      'aria-selected',
      'true',
    );

    // Neighbours in the Inspector are navigable
    await inspector(page)
      .getByRole('button', {
        name: 'apps/reference/src/components/atlas/Atlas.module.css',
        exact: true,
      })
      .click();
    await expect
      .poll(() => new URL(page.url()).hash)
      .toBe(hashFor('apps/reference/src/components/atlas/Atlas.module.css'));
  });

  test('hydrates the selection from a #path= deep link', async ({ page }) => {
    const target = 'packages/atlas/src/index.ts';
    await page.goto(`/?demo${hashFor(target)}`);
    await waitForAtlas(page);
    await expect(inspector(page)).toContainText(target);
  });

  test('tree supports roving focus and keyboard selection', async ({ page }) => {
    await page.goto('/?demo');
    await waitForAtlas(page);

    const items = page.locator('[role="tree"] [role="treeitem"]');
    const focusedPath = () =>
      page.evaluate(() => document.activeElement?.getAttribute('data-tree-path') ?? null);

    await items.first().focus();
    const first = await items.first().getAttribute('data-tree-path');
    const second = await items.nth(1).getAttribute('data-tree-path');
    expect(await focusedPath()).toBe(first);

    await page.keyboard.press('ArrowDown');
    expect(await focusedPath()).toBe(second);
    await page.keyboard.press('End');
    expect(await focusedPath()).toBe(await items.last().getAttribute('data-tree-path'));
    await page.keyboard.press('Home');
    expect(await focusedPath()).toBe(first);

    // Walk down to the first file and select it with Enter
    for (let step = 0; step < 40; step += 1) {
      const isFolder = await page.evaluate(() =>
        document.activeElement?.hasAttribute('aria-expanded'),
      );
      if (!isFolder) break;
      await page.keyboard.press('ArrowDown');
    }
    const file = await focusedPath();
    expect(file).toBeTruthy();
    await page.keyboard.press('Enter');
    await expect.poll(() => new URL(page.url()).hash).toBe(hashFor(file!));
    await expect(inspector(page)).toContainText(file!);
  });

  test('renders the WebGL scene, or the 2D fallback when WebGL is off', async ({ page }) => {
    await page.goto('/?demo');
    await waitForAtlas(page);
    await expect(page.locator('[data-atlas-canvas] canvas, [data-graph-node]').first()).toBeVisible(
      { timeout: 15_000 },
    );

    await page.goto('/?demo&webgl=0');
    await waitForAtlas(page);
    const nodes = page.locator('[data-graph-node]');
    await expect(nodes.first()).toBeVisible();
    expect(await nodes.count()).toBeGreaterThan(50);
  });

  test('mobile layout uses the dock and file list', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/?demo');
    await waitForAtlas(page);
    await expect(page.locator('[data-mobile]')).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Atlas panels' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Tree', exact: true })).toHaveCount(0);
    await expect(page.locator('[data-atlas-stage="flow"]')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Views', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Files', exact: true }).click();
    await expect(page.getByRole('searchbox', { name: 'Search files' })).toBeVisible();
    await page.getByRole('button', { name: 'Collapse Files' }).click();
    await expect(page.locator('[data-aside-collapsed="true"]')).toBeVisible();
    await page.getByRole('button', { name: 'Expand Files' }).click();
    await page.getByRole('button', { name: 'Details', exact: true }).click();
    await expect(page.getByRole('tablist', { name: 'Details panels' })).toBeVisible();
    await page.getByRole('button', { name: 'Map', exact: true }).click();
  });

  test('tree toolbar switches density and 2D map', async ({ page }) => {
    await page.goto('/?demo');
    await waitForAtlas(page);
    await page.getByRole('button', { name: 'Tree', exact: true }).click();
    await expect(page.locator('[data-atlas-stage="tree"]')).toBeVisible();
    await expect(page.locator('[data-atlas-tree-toolbar]')).toBeVisible();
    await page.getByRole('button', { name: '2D map', exact: true }).click();
    await expect(page.locator('[data-atlas-tree-map]')).toBeVisible();
    await page.getByRole('button', { name: 'Folders only', exact: true }).click();
    await page.getByRole('button', { name: '3D tree', exact: true }).click();
  });

  test('opens Flow by default and keeps the view switcher compact', async ({ page }) => {
    await page.goto('/?demo');
    await waitForAtlas(page);
    await expect(page.locator('[data-atlas-stage="flow"]')).toBeVisible();

    const switcher = page.locator('[data-atlas-view-switch]');
    await expect(switcher.getByRole('button', { name: 'Flow', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(switcher.getByRole('button', { name: 'Galaxy', exact: true })).toBeVisible();
    await expect(switcher.getByRole('button', { name: 'Tree', exact: true })).toBeVisible();
    await expect(switcher.getByRole('button', { name: 'Views', exact: true })).toBeVisible();

    await switcher.getByRole('button', { name: 'Galaxy', exact: true }).click();
    await expect(page.locator('[data-atlas-stage="galaxy"]')).toBeVisible();

    await switcher.getByRole('button', { name: 'Views', exact: true }).click();
    await expect(page.locator('[data-atlas-view-catalog]')).toBeVisible();
    await page.getByPlaceholder('Search views').fill('purpose');
    await page
      .getByRole('button', { name: /Purpose/ })
      .first()
      .click();
    await expect(page.locator('[data-atlas-stage="purpose"]')).toBeVisible();
    await expect(switcher.getByRole('button', { name: 'Purpose, open views' })).toBeVisible();

    await switcher.getByRole('button', { name: 'Flow', exact: true }).click();
    await expect(page.locator('[data-atlas-stage="flow"]')).toBeVisible();
    await expect(switcher.getByRole('button', { name: 'Views', exact: true })).toBeVisible();
  });

  test('flow guide steps through the layers and explains each one', async ({ page }) => {
    await page.goto('/?demo');
    await waitForAtlas(page);
    await expect(page.locator('[data-atlas-stage="flow"]')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Flow', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    const guide = page.getByRole('complementary', { name: 'Flow guide' });
    await expect(guide).toContainText('Read left to right');
    await guide.getByRole('button', { name: /Logic/ }).click();
    await expect(guide).toContainText('Layer 2 of');
    await expect(guide.getByRole('button', { name: '← Back' })).toBeEnabled();
    await guide.getByRole('button', { name: 'Next →' }).click();
    await expect(guide).toContainText('Layer 3 of');
    await guide.getByRole('button', { name: 'Close' }).click();
    await expect(guide).toContainText('Read left to right');
  });

  for (const width of [1440, 390]) {
    test(`follows a project request and deployment references at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.goto('/?demo');
      await waitForAtlas(page);
      const zip = zipSync({
        'orders/package.json': strToU8('{"name":"orders"}'),
        'orders/src/client.ts': strToU8("fetch('/orders')"),
        'orders/server.js': strToU8("app.get('/orders', listOrders)"),
        'orders/Dockerfile': strToU8(
          'FROM node:22\nCOPY . /app\nEXPOSE 3000\nCMD ["node","server.js"]',
        ),
        'orders/compose.yaml': strToU8(
          'services:\n  api: {build: ., networks: [team]}\n  db: {image: postgres, networks: [team]}\nnetworks: {team: {internal: true}}',
        ),
        'orders/.github/workflows/launch.yml': strToU8(
          'on: push\njobs:\n  release:\n    steps:\n      - run: docker compose up',
        ),
      });
      await page.locator('[data-atlas-zip-input]').setInputFiles({
        name: 'orders.zip',
        mimeType: 'application/zip',
        buffer: Buffer.from(zip),
      });
      if (width < 860) await expect(page.getByRole('banner')).toContainText('orders');
      else await expect(page.getByRole('heading', { level: 1, name: 'orders' })).toBeVisible();
      const flow = page.getByRole('complementary', { name: 'Flow guide' });
      await flow.getByRole('button', { name: /Project tour/ }).click();
      const dialog = page.getByRole('dialog', { name: 'Project tour' });
      const detail = dialog.getByRole('article');
      await expect(detail).toContainText('Asks the server at /orders');
      await dialog.getByRole('button', { name: 'Next →' }).click();
      await expect(detail).toContainText('handles requests at /orders');
      await dialog.getByRole('button', { name: 'Deployment' }).click();
      await detail.getByRole('button', { name: /Follow .*compose\.yaml/ }).click();
      await expect(detail).toContainText('api and db can reach one another');
      await detail.getByRole('button', { name: /Follow .*Dockerfile/ }).click();
      await expect(detail).toContainText('node server.js');
      await expect(detail).toContainText('via compose.yaml');
      await expect(detail).toContainText('does not create this network');
      await expect(dialog.getByRole('button', { name: 'Open file' })).toBeInViewport();
      await dialog.getByRole('button', { name: 'Open file' }).click();
      await expect(inspector(page)).toBeVisible();
      await expect(inspector(page)).toContainText('Joins team');
      await inspector(page)
        .getByRole('button', { name: /Follow .*launch\.yml/ })
        .click();
      await expect(inspector(page)).toContainText('Starts services');
    });
  }

  test('analyzes a chosen folder in the browser', async ({ page }) => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'atlas-e2e-'));
    const project = path.join(root, 'folder-app');
    const files: Record<string, string> = {
      'package.json': JSON.stringify({ name: 'folder-app', dependencies: { react: '19.0.0' } }),
      'src/main.tsx': "import { App } from './App';\nApp();\n",
      'src/App.tsx':
        "import { title } from './lib/title';\nexport function App() { return title; }\n",
      'src/lib/title.ts': "export const title = 'Folder app';\n",
      'README.md': '# Folder app\n',
    };
    for (const [file, content] of Object.entries(files)) {
      fs.mkdirSync(path.dirname(path.join(project, file)), { recursive: true });
      fs.writeFileSync(path.join(project, file), content);
    }

    try {
      await page.goto('/?demo');
      await waitForAtlas(page);
      await page.locator('[data-atlas-folder-input]').setInputFiles(project);

      await expect(page.getByRole('heading', { level: 1, name: 'folder-app' })).toBeVisible();
      await waitForAtlas(page);
      await expect(page.locator('[data-atlas-file-count]')).toHaveAttribute(
        'data-atlas-file-count',
        '5',
      );
      await page.locator('#atlas-search').fill('App.tsx');
      await page.locator('button[data-tree-path="src/App.tsx"]').click();
      await expect(inspector(page)).toContainText('src/lib/title.ts');
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  test('analyzes a ZIP, skips dependencies, and restores it from IndexedDB', async ({ page }) => {
    const zip = zipSync({
      'zip-app/package.json': strToU8(JSON.stringify({ name: 'zip-app' })),
      'zip-app/src/index.ts': strToU8("import { add } from './math';\nadd(1, 2);\n"),
      'zip-app/src/math.ts': strToU8('export const add = (a: number, b: number) => a + b;\n'),
      'zip-app/node_modules/left-pad/index.js': strToU8('module.exports = () => {};\n'),
      'zip-app/dist/bundle.js': strToU8('console.log(1);\n'),
    });

    await page.goto('/?demo');
    await waitForAtlas(page);
    await page.locator('[data-atlas-zip-input]').setInputFiles({
      name: 'zip-app.zip',
      mimeType: 'application/zip',
      buffer: Buffer.from(zip),
    });

    await expect(page.getByRole('heading', { level: 1, name: 'zip-app' })).toBeVisible();
    await waitForAtlas(page);
    await expect(page.locator('[data-atlas-file-count]')).toHaveAttribute(
      'data-atlas-file-count',
      '3',
    );

    // A plain visit restores the last project instead of the demo
    await page.goto('/');
    await waitForAtlas(page);
    await expect(page.getByRole('heading', { level: 1, name: 'zip-app' })).toBeVisible();
    await expect(page.getByText(/restored/i).first()).toBeVisible();
  });
});
