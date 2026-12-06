import { ROLE_META } from './roles.ts';
import { displayName, listNames, pluralize, truncate } from './text.ts';
import type { AtlasFile, AtlasFolder, AtlasRole } from './types.ts';

const KNOWN_FILES: Array<[RegExp, string]> = [
  [
    /^package\.json$/,
    'Project manifest. Lists the npm packages the project depends on and the commands (scripts) you can run.',
  ],
  [
    /(^|\/)package\.json$/,
    'Package manifest for this workspace package: its name, exports, dependencies, and scripts.',
  ],
  [
    /(^|\/)tsconfig(\.[\w-]+)?\.json$/,
    'TypeScript settings: how strict type checking is and which import shortcuts (aliases) exist.',
  ],
  [
    /(^|\/)astro\.config\.[cm]?[jt]s$/,
    'Astro configuration: site URL, integrations (MDX, sitemap, React), output mode, and build options.',
  ],
  [/(^|\/)vite\.config\.[cm]?[jt]s$/, 'Vite bundler configuration.'],
  [/(^|\/)next\.config\.[cm]?[jt]s$/, 'Next.js configuration.'],
  [
    /(^|\/)playwright\.config\.[cm]?[jt]s$/,
    'Playwright settings for browser tests: which browser, base URL, and test folders.',
  ],
  [/(^|\/)vitest\.config\.[cm]?[jt]s$/, 'Vitest settings for unit tests.'],
  [
    /(^|\/)eslint\.config\.[cm]?[jt]s$|\.eslintrc/,
    'ESLint rules that catch bugs and enforce import boundaries.',
  ],
  [/\.prettierrc|prettier\.config/, 'Prettier code formatting settings.'],
  [/\.prettierignore$/, 'Files Prettier should not reformat.'],
  [/\.stylelintrc|stylelint\.config/, 'Stylelint rules for CSS quality and design-token usage.'],
  [
    /(^|\/)\.gitignore$/,
    'Files and folders Git should never commit (builds, dependencies, secrets).',
  ],
  [/(^|\/)\.gitattributes$/, 'Git settings for line endings and file handling.'],
  [
    /(^|\/)\.env\.(example|sample)$/,
    'Lists the environment variables the project needs, with placeholder values instead of real secrets.',
  ],
  [/(^|\/)\.npmrc$/, 'npm/pnpm registry and install settings.'],
  [
    /^vercel\.json$/,
    'Vercel hosting configuration: redirects, headers, and serverless function settings.',
  ],
  [/^composer\.json$/, 'PHP manifest. Lists Composer packages and the scripts you can run.'],
  [/^pubspec\.yaml$/, 'Dart and Flutter manifest. Names the app and the packages it uses.'],
  [/^go\.mod$/, 'Go module file. Names the module and the libraries it imports.'],
  [/^Cargo\.toml$/, 'Rust package manifest. Names the crate and its dependencies.'],
  [/^Gemfile$/, 'Ruby dependency list, usually including Rails when this is a Rails app.'],
  [/^pyproject\.toml$/, 'Python project settings and dependencies.'],
  [
    /(^|\/)Dockerfile/,
    'Container recipe: the base image, build steps, and the command a host runs.',
  ],
  [/^fly\.toml$/, 'Fly.io app configuration: the app name, region, and how the process starts.'],
  [/^netlify\.toml$/, 'Netlify hosting configuration.'],
  [/^wrangler\./, 'Cloudflare Workers/Pages configuration.'],
  [/(^|\/)pnpm-workspace\.yaml$/, 'Declares which folders are packages in this monorepo.'],
  [/(^|\/)env\.d\.ts$/, 'TypeScript type declarations for the framework environment.'],
  [
    /^\.github\/workflows\//,
    'GitHub Actions workflow: automatically runs checks or deploys when code is pushed.',
  ],
  [
    /(^|\/)robots\.txt$/,
    'Tells search engines which pages they may crawl and where the sitemap is.',
  ],
  [/(^|\/)favicon\./, 'The small icon browsers show in the tab.'],
];

const ROUTE_PARAM_RE = /\[(\.\.\.)?([^\]]+)\]/g;

function names(paths: readonly string[], max = 4): string {
  return listNames(paths.map(displayName), max);
}

function byRole(
  paths: readonly string[],
  fileIndex: Map<string, AtlasFile>,
  roles: AtlasRole[],
): string[] {
  return paths.filter((p) => {
    const role = fileIndex.get(p)?.role;
    return role ? roles.includes(role) : false;
  });
}

function usageSentence(file: AtlasFile): string {
  const count = file.dependents.length;
  if (count === 0) return '';
  if (count === 1) return `Used by ${displayName(file.dependents[0] as string)}.`;
  return `Used by ${pluralize(count, 'file')}, including ${names(file.dependents, 3)}.`;
}

function externalSentence(file: AtlasFile): string {
  const libs = file.externalImports.filter((e) => !e.startsWith('node:'));
  if (libs.includes('astro:content')) return 'Reads Astro content collections (astro:content).';
  if (libs.length === 0) return '';
  return `Uses the ${listNames(libs, 3)} ${libs.length === 1 ? 'library' : 'libraries'}.`;
}

export function explainFile(
  file: AtlasFile,
  fileIndex: Map<string, AtlasFile>,
  scripts: Record<string, string>,
): {
  summary: string;
  explanation: string;
} {
  const known = KNOWN_FILES.find(([re]) => re.test(file.path));
  const meta = ROLE_META[file.role];
  const parts: string[] = [];
  let summary: string;

  switch (file.role) {
    case 'route': {
      const url = file.route ?? '';
      const params = [...url.matchAll(ROUTE_PARAM_RE)].map((m) => m[2] as string);
      if (file.route) {
        summary = `Page at ${url}`;
        parts.push(`Page. Visitors reach it at ${url}.`);
      } else {
        summary = 'Page entry (URL set by a registry)';
        parts.push('Page entry. Its URL is not in the file name; it comes from a route registry.');
      }
      if (file.routeVia) {
        parts.push(
          `Astro does not route this file by its name: ${file.routeVia} registers it with injectRoute(), so URLs stay in one place.`,
        );
      }
      if (params.length > 0) {
        parts.push(
          `The [${params.join('], [')}] part is dynamic: one page is generated for every ${listNames(params)} value.`,
        );
      }
      if (/\.(xml|json|txt)$/.test(url) || /\.[jt]s$/.test(file.ext)) {
        parts.push('It returns generated data (like a feed or JSON) instead of an HTML page.');
      }
      const data = byRole(file.imports, fileIndex, ['lib', 'schema', 'content']);
      if (data.length > 0) parts.push(`Gets its data from ${names(data)}.`);
      const layouts = byRole(file.imports, fileIndex, ['layout', 'template']);
      if (layouts.length > 0) parts.push(`Arranged by ${names(layouts, 2)}.`);
      const pieces = byRole(file.imports, fileIndex, ['section', 'block', 'component', 'ui']);
      if (pieces.length > 0)
        parts.push(`Shows ${pluralize(pieces.length, 'component')}: ${names(pieces)}.`);
      break;
    }
    case 'api':
      summary = `Endpoint${file.route ? ` at ${file.route}` : ''}`;
      parts.push(
        `Server endpoint${file.route ? ` at ${file.route}` : ''}. It runs on the server (or as a serverless function) and answers requests, such as form submissions.`,
      );
      break;
    case 'layout': {
      const pages = byRole(file.dependents, fileIndex, ['route', 'template', 'layout']);
      summary = 'Shared page frame';
      parts.push(
        'Layout. The shared frame pages are wrapped in: <head> tags (title, SEO), header, footer, and global styles.',
      );
      if (pages.length > 0)
        parts.push(`Wraps ${pluralize(pages.length, 'page or template', 'pages and templates')}.`);
      break;
    }
    case 'template': {
      const sections = byRole(file.imports, fileIndex, ['section', 'block', 'component']);
      summary = 'Arranges sections into a page';
      parts.push(
        'Template. Decides the order of sections on a type of page, so many pages share one structure.',
      );
      if (sections.length > 0)
        parts.push(`Places ${pluralize(sections.length, 'section')}: ${names(sections)}.`);
      break;
    }
    case 'section':
    case 'block':
    case 'component':
    case 'ui': {
      const pieces = byRole(file.imports, fileIndex, ['block', 'component', 'ui']);
      summary = meta.label;
      parts.push(`${meta.label}. ${meta.description}`);
      if (pieces.length > 0) parts.push(`Built from ${names(pieces)}.`);
      if (/\.module\.css$/.test(file.imports.find((i) => i.endsWith('.css')) ?? '')) {
        parts.push('Its styles live in a scoped CSS module next to it.');
      }
      if (file.exportsList.includes('Props'))
        parts.push('Declares typed Props, so callers know exactly what data to pass.');
      break;
    }
    case 'content': {
      summary =
        file.ext === '.md' || file.ext === '.mdx'
          ? 'Editable Markdown content'
          : 'Editable content data';
      parts.push(
        file.ext === '.md' || file.ext === '.mdx'
          ? 'Content entry written in Markdown. Editors can change this wording without touching code.'
          : `Content data (${file.ext.slice(1).toUpperCase()}). Holds structured facts that pages read through the content layer, so editors can update them without touching code.`,
      );
      const assets = byRole(file.imports, fileIndex, ['asset']);
      if (assets.length > 0) parts.push(`References ${pluralize(assets.length, 'image')}.`);
      break;
    }
    case 'schema':
      summary = /content\.config/.test(file.path)
        ? 'Registers content collections'
        : 'Content shape rules';
      parts.push(
        /content\.config/.test(file.path)
          ? 'Registers the content collections: it connects each content folder to the schema that validates it.'
          : 'Schema. Defines which fields content must have and their types. If content does not match, the build fails with a clear error.',
      );
      if (file.exportsList.length > 0)
        parts.push(
          `Defines ${listNames(
            file.exportsList.filter((e) => e !== 'default'),
            5,
          )}.`,
        );
      break;
    case 'lib':
      summary = 'Logic module';
      parts.push(`Logic module. ${meta.description}`);
      if (file.exportsList.length > 0) {
        parts.push(
          `Provides ${listNames(
            file.exportsList.filter((e) => e !== 'default'),
            5,
          )}.`,
        );
      }
      break;
    case 'tokens':
      summary = 'Design token definitions';
      parts.push(
        `Design tokens. ${meta.description} Change a value here and every component using it updates.`,
      );
      break;
    case 'style':
      summary = /\.module\.css$/.test(file.path) ? 'Scoped component styles' : 'Stylesheet';
      parts.push(
        /\.module\.css$/.test(file.path)
          ? 'Scoped CSS module: these class names only apply to the component that imports it, so styles never leak.'
          : 'Stylesheet with visual rules: colors, spacing, typography, and layout.',
      );
      break;
    case 'asset':
      summary = 'Asset file';
      parts.push(`Asset (${file.ext.slice(1).toUpperCase()}).`);
      if (file.dependents.length === 0)
        parts.push(
          'Not referenced by any scanned file; it may be served directly from public/ or unused.',
        );
      break;
    case 'script': {
      const scriptNames = Object.entries(scripts)
        .filter(([, cmd]) => cmd.includes(file.path) || cmd.includes(file.name))
        .map(([name]) => name);
      summary = 'Automation script';
      parts.push(`Automation script. ${meta.description}`);
      if (scriptNames.length > 0)
        parts.push(`Run it with: ${scriptNames.map((n) => `npm run ${n}`).join(', ')}.`);
      break;
    }
    case 'test': {
      const targets = file.imports.filter((p) => fileIndex.get(p)?.role !== 'test');
      summary = 'Automated test';
      parts.push(
        'Automated test. Fails if the behavior it checks breaks, so mistakes are caught before release.',
      );
      if (targets.length > 0) parts.push(`Checks ${names(targets)}.`);
      break;
    }
    case 'doc':
      summary = 'Documentation';
      parts.push('Documentation for the team.');
      break;
    case 'ci':
      summary = 'CI / deployment';
      parts.push(`CI / deployment file. ${meta.description}`);
      break;
    default:
      summary = meta.label;
      parts.push(`${meta.label}. ${meta.description}`);
  }

  if (known) {
    parts.unshift(known[1]);
    summary = truncate(known[1].split('. ')[0] ?? summary, 70);
  }

  const external = externalSentence(file);
  if (external && !['content', 'asset', 'doc'].includes(file.role)) parts.push(external);

  if (file.dependents.length >= 5) {
    const first = file.dependents[0];
    parts.push(
      `High-impact file: ${file.dependents.length} others depend on it. Read ${first ?? 'its callers'} before changing it.`,
    );
  } else if (file.dependents.length === 0 && file.imports.length > 0 && file.role !== 'route') {
    const next = file.imports.find((p) => fileIndex.has(p));
    if (next) parts.push(`Nothing calls this yet. Follow ${next} to see the code it relies on.`);
  }

  if (!['route', 'api', 'config', 'test', 'script', 'doc', 'ci'].includes(file.role)) {
    const usage = usageSentence(file);
    if (usage) parts.push(usage);
    else if (/\.(?:[cm]?[jt]sx?|astro|vue|svelte)$/.test(file.path) && file.role !== 'content') {
      parts.push('Nothing imports it, so it is either an entry point or possibly unused.');
    }
  }

  return { summary, explanation: parts.join(' ') };
}

export function explainFolder(folder: AtlasFolder, roleCounts: Map<AtlasRole, number>): string {
  const parts: string[] = [];
  if (folder.description) parts.push(folder.description);
  const sorted = [...roleCounts.entries()].sort((a, b) => b[1] - a[1]);
  const top = sorted
    .slice(0, 3)
    .map(([role, count]) =>
      pluralize(count, ROLE_META[role].label.toLowerCase(), ROLE_META[role].plural),
    );
  if (folder.path === '.') {
    parts.push(`Project root with ${pluralize(folder.fileCount, 'file')} in total.`);
  } else {
    parts.push(
      `Contains ${pluralize(folder.fileCount, 'file')}${top.length > 0 ? `: ${listNames(top, 3)}` : ''}.`,
    );
  }
  const dominant = ROLE_META[folder.dominantRole];
  if (!folder.description && folder.fileCount > 0)
    parts.push(
      `Mostly ${dominant.plural}: ${dominant.description.charAt(0).toLowerCase()}${dominant.description.slice(1)}`,
    );
  return parts.join(' ');
}
