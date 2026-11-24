import fs from 'node:fs';
import path from 'node:path';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import type { ComponentStory } from '../../../../packages/components/src/story-types.js';
import propsDocsJson from '../generated/props-docs.json' with { type: 'json' };
import a11yReportJson from '../generated/accessibility-report.json' with { type: 'json' };

export interface PropDocRow {
  name: string;
  type: string;
  required: boolean;
  defaultValue: string;
  description: string;
  source: 'ast' | 'story';
}

export interface ComponentA11yStatus {
  status: 'pass' | 'fail' | 'not-run';
  violations: Array<{
    id: string;
    impact: string;
    description: string;
    helpUrl: string;
    nodes: string[];
    theme?: string;
  }>;
  keyboardTested?: boolean;
  lastRunAt?: string | null;
}

export interface DiscoveredComponent {
  story: ComponentStory;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  Component: any;
  defaultHtml: string;
  variantsHtml: Record<string, string>;
  playgroundHtml: string;
  playgroundCss: string;
  propsTable: PropDocRow[];
  a11yStatus: ComponentA11yStatus;
}

const storyModules = import.meta.glob<{ story: ComponentStory }>(
  '../../../../packages/components/src/{ui,blocks,sections}/*/*.story.ts',
  { eager: true },
);

const astroModules = import.meta.glob<{ default: unknown }>(
  '../../../../packages/components/src/{ui,blocks,sections}/*/*.astro',
  { eager: true },
);

const cssModuleMaps = import.meta.glob<{ default: Record<string, string> }>(
  '../../../../packages/components/src/{ui,blocks,sections}/*/*.module.css',
  { eager: true },
);

const cssRawStrings = import.meta.glob<string>(
  '../../../../packages/components/src/{ui,blocks,sections}/*/*.module.css',
  { eager: true, query: '?raw', import: 'default' },
);

function findPublicSampleAssetDataUri(assetPath: string): string | null {
  if (!assetPath.startsWith('/sample-assets/')) return null;
  const rel = assetPath.replace(/^\/+/, '');
  const candidates = [
    path.resolve(process.cwd(), 'public', rel),
    path.resolve(process.cwd(), 'apps', 'reference', 'public', rel),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      const svg = fs.readFileSync(candidate, 'utf8');
      return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
    }
  }
  return null;
}

function inlineSampleAssetsForSandbox(html: string): string {
  return html.replace(/src="(\/sample-assets\/[^"]+)"/g, (full, assetPath: string) => {
    const dataUri = findPublicSampleAssetDataUri(assetPath);
    return dataUri ? `src="${dataUri}"` : full;
  });
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function sanitizeContainerHtml(rawHtml: string): string {
  return rawHtml
    .replace(/<script\b[^>]*src="[^"]*\?astro&amp;type=script[^"]*"[^>]*><\/script>/gi, '')
    .replace(/<script\b[^>]*src="[^"]*\?astro&type=script[^"]*"[^>]*><\/script>/gi, '')
    .trim();
}

/**
 * Normalizes Vite CSS Module hashed class names into readable `ds-<component>-<class>` names
 * so the CodePen-style HTML and CSS editors stay aligned and intuitive inside the sandbox iframe.
 */
function buildDehashedPlaygroundAssets(rawHtml: string): { html: string; css: string } {
  let html = inlineSampleAssetsForSandbox(sanitizeContainerHtml(rawHtml));
  const cssBlocks: string[] = [];

  for (const [modPath, modObj] of Object.entries(cssModuleMaps)) {
    const map = modObj?.default ?? {};
    const rawCss = cssRawStrings[modPath] ?? '';
    const fileBase = path.basename(modPath, '.module.css').toLowerCase();
    let transformedCss = rawCss;
    let matchedAny = false;

    for (const [origClass, hashedClass] of Object.entries(map)) {
      if (!hashedClass) continue;
      const readableClass = `ds-${fileBase}--${origClass}`;
      const hashedRe = new RegExp(`\\b${escapeRegExp(hashedClass)}\\b`, 'g');
      if (hashedRe.test(html)) {
        matchedAny = true;
        html = html.replace(hashedRe, readableClass);
      }
      transformedCss = transformedCss.replace(
        new RegExp(`\\.${escapeRegExp(origClass)}(?![A-Za-z0-9_-])`, 'g'),
        `.${readableClass}`,
      );
    }

    if (matchedAny && transformedCss.trim().length > 0) {
      cssBlocks.push(`/* ${path.basename(modPath)} */\n${transformedCss.trim()}`);
    }
  }

  return {
    html: html.trim(),
    css: cssBlocks.join('\n\n'),
  };
}

function mergePropsDocs(story: ComponentStory): PropDocRow[] {
  const astEntry = (
    propsDocsJson as Record<string, { props?: Array<Omit<PropDocRow, 'source'>> } | undefined>
  )[story.slug];

  const rows: PropDocRow[] = [];
  const seen = new Set<string>();

  for (const astProp of astEntry?.props ?? []) {
    seen.add(astProp.name);
    const manualOverride = story.manualPropsDocs?.find((m) => m.name === astProp.name);
    rows.push({
      name: astProp.name,
      type: manualOverride?.type ?? astProp.type,
      required: manualOverride?.required ?? astProp.required,
      defaultValue: manualOverride?.defaultValue ?? astProp.defaultValue,
      description: manualOverride?.description ?? astProp.description,
      source: manualOverride ? 'story' : 'ast',
    });
  }

  for (const manual of story.manualPropsDocs ?? []) {
    if (!seen.has(manual.name)) {
      rows.push({ ...manual, source: 'story' });
    }
  }

  return rows;
}

function lookupA11yStatus(slug: string): ComponentA11yStatus {
  const report = a11yReportJson as {
    status?: string;
    generatedAt?: string | null;
    components?: Record<string, ComponentA11yStatus>;
  };
  const found = report.components?.[slug];
  if (found) return found;
  return {
    status: 'not-run',
    violations: [],
    keyboardTested: false,
    lastRunAt: report.generatedAt ?? null,
  };
}

let cachedComponents: Promise<DiscoveredComponent[]> | null = null;

export async function getDiscoveredComponents(): Promise<DiscoveredComponent[]> {
  if (cachedComponents) return cachedComponents;

  cachedComponents = (async () => {
    const container = await AstroContainer.create();
    const items: DiscoveredComponent[] = [];

    const sortedStoryEntries = Object.entries(storyModules).sort(([a], [b]) => a.localeCompare(b));

    for (const [storyPath, storyModule] of sortedStoryEntries) {
      const story = storyModule.story;
      if (!story) continue;

      const dir = path.posix.dirname(storyPath);
      const astroEntry = Object.entries(astroModules).find(
        ([modPath]) => path.posix.dirname(modPath) === dir,
      );
      if (!astroEntry) continue;

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const Component = astroEntry[1].default as any;

      const defaultHtml = sanitizeContainerHtml(
        await container.renderToString(Component, {
          props: story.defaultProps,
          slots: story.defaultSlotHtml ? { default: story.defaultSlotHtml } : undefined,
        }),
      );

      const variantsHtml: Record<string, string> = {};
      for (const variant of story.variants) {
        const slot = variant.slotHtml ?? story.defaultSlotHtml;
        variantsHtml[variant.id] = sanitizeContainerHtml(
          await container.renderToString(Component, {
            props: variant.props,
            slots: slot ? { default: slot } : undefined,
          }),
        );
      }

      const playground = buildDehashedPlaygroundAssets(defaultHtml);

      items.push({
        story,
        Component,
        defaultHtml,
        variantsHtml,
        playgroundHtml: playground.html,
        playgroundCss: playground.css,
        propsTable: mergePropsDocs(story),
        a11yStatus: lookupA11yStatus(story.slug),
      });
    }

    const layerOrder = { ui: 0, blocks: 1, sections: 2 };
    items.sort(
      (a, b) =>
        layerOrder[a.story.layer] - layerOrder[b.story.layer] ||
        a.story.name.localeCompare(b.story.name),
    );
    return items;
  })();

  return cachedComponents;
}

export async function getComponentBySlug(slug: string): Promise<DiscoveredComponent | null> {
  const all = await getDiscoveredComponents();
  return all.find((item) => item.story.slug === slug) ?? null;
}
