import { dirname } from './paths.ts';
import { ROLE_META } from './roles.ts';
import { firstHeading, firstParagraph, listNames, pluralize, truncate } from './text.ts';
import type {
  AtlasFile,
  AtlasFolder,
  AtlasMetrics,
  AtlasRole,
  AtlasStackItem,
  AtlasStory,
} from './types.ts';

interface StoryInput {
  projectName: string;
  description: string | null;
  files: readonly AtlasFile[];
  folders: readonly AtlasFolder[];
  stack: readonly AtlasStackItem[];
  metrics: AtlasMetrics;
  contents: Map<string, string | null>;
}

function topDirFor(files: readonly AtlasFile[], roles: AtlasRole[]): string | null {
  const counts = new Map<string, number>();
  for (const file of files) {
    if (!roles.includes(file.role)) continue;
    const dir = dirname(file.path);
    counts.set(dir, (counts.get(dir) ?? 0) + 1);
  }
  let best: string | null = null;
  let bestCount = 0;
  for (const [dir, count] of counts) {
    // Prefer shallower folders on ties so the guide points at the umbrella directory
    if (count > bestCount || (count === bestCount && best !== null && dir.length < best.length)) {
      best = dir;
      bestCount = count;
    }
  }
  return best;
}

function commonRoot(paths: readonly string[]): string | null {
  if (paths.length === 0) return null;
  const split = paths.map((p) => dirname(p).split('/'));
  const first = split[0] as string[];
  let depth = 0;
  while (depth < first.length && split.every((parts) => parts[depth] === first[depth])) depth += 1;
  const root = first.slice(0, depth).join('/');
  return root === '' || root === '.' ? null : root;
}

function roleRoot(files: readonly AtlasFile[], roles: AtlasRole[]): string | null {
  const matched = files.filter((f) => roles.includes(f.role)).map((f) => f.path);
  return commonRoot(matched) ?? topDirFor(files, roles);
}

function shallowest(files: readonly AtlasFile[], pattern: RegExp): string | undefined {
  return files
    .filter((f) => f.role !== 'test' && pattern.test(f.path))
    .sort(
      (a, b) => a.path.split('/').length - b.path.split('/').length || a.path.localeCompare(b.path),
    )[0]?.path;
}

export function buildStory(input: StoryInput): AtlasStory {
  const { files, stack, metrics, contents } = input;
  const byPath = new Map(files.map((f) => [f.path, f]));
  const readme = files.find((f) => /^readme\.mdx?$/i.test(f.path));
  const readmeContent = readme ? (contents.get(readme.path) ?? null) : null;

  const count = (roles: AtlasRole[]) => files.filter((f) => roles.includes(f.role)).length;
  const routes = count(['route']);
  const apis = count(['api']);
  const components = count(['section', 'block', 'ui', 'component', 'template', 'layout']);
  const contentEntries = count(['content']);
  const framework = stack.find((s) => s.category === 'framework');
  const uiLibs = stack.filter((s) => s.category === 'ui').map((s) => s.name);

  const headline = (readmeContent && firstHeading(readmeContent)) || input.projectName;
  const generated = `${framework ? `${framework.name} project` : 'Project'} with ${listNames(
    [
      routes > 0 ? pluralize(routes, 'page') : '',
      components > 0 ? pluralize(components, 'component') : '',
      contentEntries > 0 ? pluralize(contentEntries, 'content entry', 'content entries') : '',
    ].filter(Boolean),
  )}.`;
  const summary = truncate(
    (readmeContent && firstParagraph(readmeContent)) || input.description || generated,
    320,
  );

  const facts: string[] = [];
  facts.push(`${pluralize(files.length, 'file')} scanned. ${generated}`);
  if (stack.length > 0) {
    facts.push(
      `Built with ${listNames(
        stack.filter((s) => s.category !== 'tooling').map((s) => s.name),
        6,
      )}.`,
    );
  }
  if (uiLibs.length > 0 && framework?.id === 'astro') {
    facts.push(
      `Interactive parts use ${listNames(uiLibs)} islands; everything else ships as static HTML.`,
    );
  }
  if (apis > 0) facts.push(`${pluralize(apis, 'server endpoint')} handle requests such as forms.`);
  const hottest = metrics.hotspots[0];
  if (hottest) {
    facts.push(
      `Most-shared file: ${hottest.path} (used by ${pluralize(hottest.dependents, 'file')}).`,
    );
  }
  if (metrics.cycles.length > 0) {
    facts.push(
      `${pluralize(metrics.cycles.length, 'circular import loop')} found. Worth untangling.`,
    );
  }

  const startHere: AtlasStory['startHere'] = [];
  const add = (path: string | undefined | null, reason: string) => {
    if (!path || !byPath.has(path) || startHere.some((s) => s.path === path)) return;
    startHere.push({ path, reason });
  };
  add(readme?.path, 'Project overview, setup steps, and conventions.');
  add(
    shallowest(files, /(^|\/)docs\/architecture\.mdx?$/i),
    'Explains how the layers fit together.',
  );
  add('package.json', 'Dependencies and the commands you can run.');
  add(
    shallowest(files, /(^|\/)(astro|next|vite|nuxt|svelte)\.config\.[cm]?[jt]s$/),
    'Framework configuration and integrations.',
  );
  add(
    shallowest(files, /(^|\/)content\.config\.[cm]?[jt]s$/),
    'Registers every content collection and its schema.',
  );
  add(
    metrics.hotspots.map((h) => byPath.get(h.path)).find((f) => f?.role === 'lib')?.path,
    'The most-used logic module: many files depend on it.',
  );
  add(
    files
      .filter((f) => f.role === 'layout')
      .sort((a, b) => b.dependents.length - a.dependents.length)[0]?.path,
    'The shared page frame (head, header, footer).',
  );
  add(
    files.find((f) => f.role === 'route' && f.route === '/')?.path,
    'The home page: follow its imports to see the whole stack.',
  );

  const editGuide: AtlasStory['editGuide'] = [];
  const guide = (task: string, path: string | null, detail: string) => {
    if (path) editGuide.push({ task, path, detail });
  };
  guide(
    'Change text, images, or data on a page',
    roleRoot(files, ['content']),
    'Edit the content entry; pages update automatically on the next build.',
  );
  guide(
    'Add or rename a page',
    roleRoot(files, ['route']),
    'Each file here becomes a URL. Dynamic [param] files generate many pages.',
  );
  guide(
    'Change which fields content allows',
    roleRoot(files, ['schema']),
    'Update the schema, then fix any content the build flags as invalid.',
  );
  guide(
    'Change how data is loaded or combined',
    roleRoot(files, ['lib']),
    'Logic modules shape content for pages; check their dependents before changing behavior.',
  );
  guide(
    'Rearrange sections on a page type',
    roleRoot(files, ['template']),
    'Templates set the order of sections.',
  );
  guide(
    'Edit a page section',
    roleRoot(files, ['section']),
    'Sections are self-contained page parts; reuse primitives inside them.',
  );
  guide(
    'Tweak a reusable building block',
    roleRoot(files, ['ui', 'block', 'component']),
    'Changes here ripple to every place the component is used.',
  );
  guide(
    'Change site-wide head, header, or footer',
    topDirFor(files, ['layout']),
    'Layouts wrap every page.',
  );
  guide(
    'Adjust colors, spacing, or fonts',
    roleRoot(files, ['tokens']) ?? topDirFor(files, ['style']),
    'Prefer changing tokens over hard-coded values.',
  );
  guide(
    'Change a form or server endpoint',
    roleRoot(files, ['api']),
    'Endpoints run on the server; keep secrets in environment variables.',
  );
  guide(
    'Add or update tests',
    roleRoot(files, ['test']),
    'Run the test scripts in package.json after changes.',
  );

  return {
    headline,
    summary,
    facts,
    startHere: startHere.slice(0, 8),
    editGuide: editGuide.map((g) => ({ ...g, detail: g.detail || ROLE_META.other.description })),
  };
}
