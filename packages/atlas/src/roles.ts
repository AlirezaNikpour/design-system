import {
  COMPONENT_EXTENSIONS,
  CONTENT_EXTENSIONS,
  FONT_EXTENSIONS,
  IMAGE_EXTENSIONS,
  MEDIA_EXTENSIONS,
  SCRIPT_EXTENSIONS,
  STYLE_EXTENSIONS,
} from './imports.ts';
import type { AtlasRole } from './types.ts';

export interface RoleMeta {
  label: string;
  plural: string;
  /** One short, beginner-friendly sentence describing what files with this role do. */
  description: string;
  /** Order used when inferring an architecture flow (lower = earlier in data flow). */
  flowOrder: number | null;
}

export const ROLE_META: Record<AtlasRole, RoleMeta> = {
  content: {
    label: 'Content',
    plural: 'content files',
    description: 'Editable text and data (Markdown, YAML, JSON) that pages display.',
    flowOrder: 0,
  },
  schema: {
    label: 'Schema',
    plural: 'schemas',
    description: 'Rules that define the allowed shape of content so mistakes fail the build.',
    flowOrder: 1,
  },
  lib: {
    label: 'Logic',
    plural: 'logic modules',
    description: 'Helper functions that load, join, and format data for pages.',
    flowOrder: 2,
  },
  route: {
    label: 'Page',
    plural: 'pages',
    description: 'A URL visitors can open. It fetches data and picks what to show.',
    flowOrder: 3,
  },
  api: {
    label: 'Endpoint',
    plural: 'endpoints',
    description: 'Server code that answers requests (forms, feeds, APIs).',
    flowOrder: 3,
  },
  layout: {
    label: 'Layout',
    plural: 'layouts',
    description: 'The shared frame around pages: head tags, header, footer.',
    flowOrder: 4,
  },
  template: {
    label: 'Template',
    plural: 'templates',
    description: 'Arranges sections into a full page structure.',
    flowOrder: 5,
  },
  section: {
    label: 'Section',
    plural: 'sections',
    description: 'A full-width band of a page, such as a hero, FAQ, or call to action.',
    flowOrder: 6,
  },
  block: {
    label: 'Block',
    plural: 'blocks',
    description: 'A mid-sized piece built from smaller UI primitives, such as a card with media.',
    flowOrder: 7,
  },
  component: {
    label: 'Component',
    plural: 'components',
    description: 'A reusable interface piece used by pages and other components.',
    flowOrder: 7,
  },
  ui: {
    label: 'UI primitive',
    plural: 'UI primitives',
    description:
      'Small building pieces (buttons, cards, icons, media, form fields) that own their look and behavior.',
    flowOrder: 8,
  },
  tokens: {
    label: 'Design tokens',
    plural: 'token files',
    description: 'Named design values (colors, spacing, type) every component reuses.',
    flowOrder: 9,
  },
  style: {
    label: 'Style',
    plural: 'stylesheets',
    description: 'Visual rules: colors, spacing, typography, and layout.',
    flowOrder: 9,
  },
  asset: {
    label: 'Asset',
    plural: 'assets',
    description: 'Images, icons, fonts, and media files.',
    flowOrder: null,
  },
  config: {
    label: 'Config',
    plural: 'config files',
    description: 'Settings for the framework, TypeScript, linters, and dependencies.',
    flowOrder: null,
  },
  script: {
    label: 'Script',
    plural: 'scripts',
    description: 'Command-line automation that checks, generates, or syncs things.',
    flowOrder: null,
  },
  test: {
    label: 'Test',
    plural: 'tests',
    description: 'Automated checks that confirm the project keeps working.',
    flowOrder: null,
  },
  doc: {
    label: 'Docs',
    plural: 'docs',
    description: 'Written guides and explanations for the team.',
    flowOrder: null,
  },
  ci: {
    label: 'CI / Deploy',
    plural: 'CI and deploy files',
    description: 'Automation that runs checks and deploys the site.',
    flowOrder: null,
  },
  data: {
    label: 'Data',
    plural: 'data files',
    description: 'Structured data used by code or tooling.',
    flowOrder: null,
  },
  other: {
    label: 'Other',
    plural: 'other files',
    description: 'Supporting files.',
    flowOrder: null,
  },
};

const ROOT_CONFIG_RE =
  /^(?:package\.json|composer\.json|pubspec\.yaml|analysis_options\.yaml|go\.mod|cargo\.toml|gemfile|pyproject\.toml|requirements(?:[-.\w]+)?\.txt|pipfile|mix\.exs|phpunit\.xml(?:\.dist)?|phpstan\.neon|pint\.json|build\.gradle(?:\.kts)?|settings\.gradle(?:\.kts)?|pom\.xml|package\.swift|[^/]+\.csproj|caddyfile|tsconfig(?:\.[\w-]+)?\.json|jsconfig\.json|\.?[\w-]*\.config\.[cm]?[jt]s|[\w-]+\.config\.json|\.eslintrc.*|\.prettierrc.*|\.prettierignore|\.stylelintrc.*|\.editorconfig|\.npmrc|\.nvmrc|\.node-version|\.gitignore|\.gitattributes|\.env\.example|\.env\.sample|\.browserslistrc|babel\.config\..*|turbo\.json|pnpm-workspace\.yaml|lerna\.json|nx\.json|components\.json|deno\.jsonc?|bunfig\.toml|angular\.json)$/i;

const CI_RE =
  /^(?:\.github\/|\.gitlab-ci|\.circleci\/|\.husky\/|\.changeset\/|vercel\.json$|netlify\.toml$|wrangler\.(?:toml|jsonc?)$|Dockerfile(?:\.[^/]+)?$|docker-compose|compose\.ya?ml$|fly\.toml$|render\.ya?ml$|railway\.(?:toml|json)$|Procfile$|firebase\.json$|serverless\.ya?ml$|amplify\.yml$|Pulumi\.ya?ml$|_redirects$|_headers$)/i;

const DEPLOY_PATH_RE =
  /(^|\/)(?:k8s|kubernetes|helm|charts)\/.+\.ya?ml$|\.tf$|(^|\/)(?:Dockerfile|docker-compose|compose\.ya?ml|fly\.toml|render\.ya?ml|railway\.(?:toml|json)|Procfile|nginx\.conf)/i;

function hasSegment(segments: readonly string[], ...names: string[]): boolean {
  return segments.some((s) => names.includes(s));
}

/** Conventions for PHP, Dart, Python, Go, Ruby, Rust, JVM, and .NET projects. */
function classifyEcosystem(lower: string, ext: string, fileName: string): AtlasRole | null {
  if (ext === '.php') {
    if (lower.includes('wp-content/themes/') && fileName !== 'functions.php') return 'template';
    if (lower.includes('/resources/views/') || fileName.endsWith('.blade.php')) return 'template';
    if (/(^|\/)routes\/api\.php$/.test(lower) || fileName.includes('controller')) return 'api';
    if (/(^|\/)routes\//.test(lower)) return 'route';
    if (lower.includes('/models/') || fileName.endsWith('model.php')) return 'schema';
    if (lower.includes('/migrations/') || lower.includes('/seeders/')) return 'data';
    if (lower.includes('wp-content/')) return 'lib';
    if (/(^|\/)app\//.test(lower)) return 'lib';
    return 'script';
  }

  if (ext === '.dart') {
    if (fileName.endsWith('_test.dart') || lower.includes('/integration_test/')) return 'test';
    if (
      fileName === 'main.dart' ||
      /\/(screens|pages|views)\//.test(lower) ||
      fileName.endsWith('_screen.dart') ||
      fileName.endsWith('_page.dart')
    ) {
      return 'route';
    }
    if (/\/(widgets|components)\//.test(lower) || fileName.endsWith('_widget.dart')) {
      return 'component';
    }
    if (lower.includes('/models/')) return 'schema';
    return 'lib';
  }

  if (ext === '.py') {
    if (fileName === 'manage.py') return 'script';
    if (fileName.startsWith('test_') || fileName.endsWith('_test.py')) return 'test';
    if (fileName === 'urls.py') return 'route';
    if (fileName === 'views.py' || /\/(views|routers|endpoints|api)\//.test(lower)) return 'api';
    if (fileName === 'models.py' || lower.includes('/models/')) return 'schema';
    if (lower.includes('/migrations/')) return 'data';
    return 'lib';
  }

  if (ext === '.go') {
    if (fileName.endsWith('_test.go')) return 'test';
    if (fileName === 'main.go') return 'script';
    if (fileName.endsWith('_handler.go') || /\/(handlers|controllers)\//.test(lower)) return 'api';
    return 'lib';
  }

  if (ext === '.rb' || ext === '.erb') {
    if (ext === '.erb' || lower.includes('/views/')) return 'template';
    if (fileName.endsWith('_spec.rb') || fileName.endsWith('_test.rb')) return 'test';
    if (fileName === 'routes.rb') return 'route';
    if (lower.includes('/controllers/')) return 'api';
    if (lower.includes('/models/')) return 'schema';
    if (lower.includes('/db/migrate/')) return 'data';
    return 'lib';
  }

  if (ext === '.rs') {
    if (fileName === 'main.rs' || lower.startsWith('src/bin/')) return 'script';
    return 'lib';
  }

  if (ext === '.java' || ext === '.kt' || ext === '.kts') {
    if (/controller/i.test(fileName)) return 'api';
    if (/activity|fragment|screen/i.test(fileName)) return 'route';
    return 'lib';
  }

  if (ext === '.cs') {
    if (/controller/i.test(fileName)) return 'api';
    return 'lib';
  }

  if (ext === '.cshtml' || ext === '.razor')
    return lower.includes('/pages/') ? 'route' : 'template';

  if (ext === '.swift') {
    if (/viewcontroller|view\.swift$/i.test(fileName)) return 'route';
    return 'lib';
  }

  if ((ext === '.html' || ext === '.twig') && lower.includes('/templates/')) return 'template';
  if (/\/(screens|pages)\//.test(lower) && (ext === '.tsx' || ext === '.jsx' || ext === '.vue')) {
    return 'route';
  }
  if (/\.controller\.[cm]?[jt]sx?$/.test(fileName)) return 'api';
  return null;
}

export function classifyRole(path: string, ext: string): AtlasRole {
  const lower = path.toLowerCase();
  const segments = lower.split('/');
  const dirSegments = segments.slice(0, -1);
  const fileName = segments[segments.length - 1] ?? '';

  if (CI_RE.test(path) || DEPLOY_PATH_RE.test(path)) return 'ci';
  if (fileName === 'makefile' || fileName === 'artisan' || fileName === 'rakefile') return 'script';

  if (
    /\.(test|spec|e2e)\.[cm]?[jt]sx?$/.test(fileName) ||
    hasSegment(dirSegments, 'tests', 'test', '__tests__', 'e2e', 'specs', 'cypress', 'playwright')
  ) {
    if (IMAGE_EXTENSIONS.has(ext)) return 'asset';
    return 'test';
  }

  if (/^content\.config\.[cm]?[jt]s$/.test(fileName)) return 'schema';
  if (dirSegments.length === 0 && ROOT_CONFIG_RE.test(fileName)) return 'config';
  if (dirSegments.length > 0 && ROOT_CONFIG_RE.test(fileName) && fileName !== '.gitignore')
    return 'config';
  if (
    (dirSegments[0] === 'config' || dirSegments[0] === 'configs') &&
    fileName !== 'routes.rb' &&
    fileName !== 'routes.php'
  ) {
    return 'config';
  }

  if (IMAGE_EXTENSIONS.has(ext) || FONT_EXTENSIONS.has(ext) || MEDIA_EXTENSIONS.has(ext))
    return 'asset';

  if (hasSegment(dirSegments, 'scripts', 'bin', 'tools') && dirSegments[0] !== 'src')
    return 'script';

  if (
    (ext === '.md' || ext === '.mdx') &&
    !hasSegment(dirSegments, 'content', 'pages', 'posts', 'blog', 'app')
  ) {
    return 'doc';
  }
  if (
    fileName === 'readme.md' ||
    fileName === '_readme.md' ||
    fileName === 'license' ||
    fileName === 'changelog.md'
  ) {
    return 'doc';
  }

  if (
    dirSegments[0] === 'api' ||
    dirSegments[0] === 'functions' ||
    /(^|\/)pages\/api\//.test(lower) ||
    /(^|\/)app\/.*\/route\.[jt]sx?$/.test(lower) ||
    /(^|\/)server\/(api|routes)\//.test(lower)
  ) {
    return 'api';
  }

  const pagesIdx = dirSegments.indexOf('pages');
  const isRoutedPagesDir = pagesIdx !== -1 && !dirSegments.slice(0, pagesIdx).includes('content');
  if (
    isRoutedPagesDir ||
    /(^|\/)app\/(.*\/)?page\.[jt]sx?$/.test(lower) ||
    /(^|\/)routes\//.test(lower)
  ) {
    if (fileName.startsWith('_') || fileName.startsWith('.')) {
      if (STYLE_EXTENSIONS.has(ext)) return 'style';
      if (ext === '.md') return 'doc';
      return 'lib';
    }
    if (STYLE_EXTENSIONS.has(ext)) return 'style';
    if (
      SCRIPT_EXTENSIONS.has(ext) ||
      COMPONENT_EXTENSIONS.has(ext) ||
      ext === '.md' ||
      ext === '.mdx' ||
      ext === '.html'
    ) {
      return 'route';
    }
  }

  if (fileName === 'config.ts' && dirSegments.at(-1) === 'content') return 'schema';
  if (
    hasSegment(dirSegments, 'schemas', 'schema', 'validators', 'models', 'types') ||
    /\.schema\.[jt]s$/.test(fileName) ||
    /^schemas?\.[jt]s$/.test(fileName)
  ) {
    if (SCRIPT_EXTENSIONS.has(ext)) return 'schema';
  }

  if (hasSegment(dirSegments, 'tokens', 'design-tokens')) return 'tokens';
  if (STYLE_EXTENSIONS.has(ext) || hasSegment(dirSegments, 'styles', 'css', 'theme', 'themes')) {
    if (STYLE_EXTENSIONS.has(ext)) return 'style';
  }

  if (
    hasSegment(dirSegments, 'layouts', 'layout') ||
    /layout\.(astro|[jt]sx|vue|svelte)$/.test(fileName)
  ) {
    if (!STYLE_EXTENSIONS.has(ext)) return 'layout';
  }
  if (hasSegment(dirSegments, 'templates', 'template')) return 'template';
  if (hasSegment(dirSegments, 'sections', 'section')) return 'section';
  if (hasSegment(dirSegments, 'blocks', 'block', 'patterns', 'modules', 'composites')) {
    if (COMPONENT_EXTENSIONS.has(ext) || SCRIPT_EXTENSIONS.has(ext)) return 'block';
  }
  if (
    hasSegment(
      dirSegments,
      'ui',
      'primitives',
      'atoms',
      'media',
      'forms',
      'form',
      'icons',
      'elements',
      'controls',
    )
  ) {
    if (COMPONENT_EXTENSIONS.has(ext) || SCRIPT_EXTENSIONS.has(ext)) return 'ui';
  }
  if (hasSegment(dirSegments, 'components', 'component', 'widgets', 'islands')) {
    if (COMPONENT_EXTENSIONS.has(ext) || SCRIPT_EXTENSIONS.has(ext)) return 'component';
  }

  if (
    hasSegment(dirSegments, 'content', 'data', 'posts', 'blog', 'i18n', 'locales', 'collections')
  ) {
    if (CONTENT_EXTENSIONS.has(ext)) return 'content';
  }

  if (
    hasSegment(
      dirSegments,
      'lib',
      'libs',
      'utils',
      'util',
      'helpers',
      'site',
      'hooks',
      'stores',
      'store',
      'services',
      'composables',
      'core',
      'server',
      'actions',
      'middleware',
    )
  ) {
    if (SCRIPT_EXTENSIONS.has(ext)) return 'lib';
  }

  const ecosystem = classifyEcosystem(lower, ext, fileName);
  if (ecosystem) return ecosystem;

  if (COMPONENT_EXTENSIONS.has(ext)) return 'component';
  if (/\.(tsx|jsx)$/.test(ext)) return 'component';
  if (SCRIPT_EXTENSIONS.has(ext)) return dirSegments.includes('src') ? 'lib' : 'script';
  if (STYLE_EXTENSIONS.has(ext)) return 'style';
  if (ext === '.md' || ext === '.mdx') return 'content';
  if (
    [
      '.c',
      '.cc',
      '.cpp',
      '.cxx',
      '.h',
      '.hpp',
      '.m',
      '.mm',
      '.lua',
      '.zig',
      '.gd',
      '.sol',
      '.vy',
      '.r',
      '.jl',
      '.v',
      '.sv',
      '.vh',
      '.vhd',
      '.vhdl',
      '.f',
      '.f90',
      '.liquid',
    ].includes(ext)
  ) {
    return /^(main|cli)\./.test(fileName) ? 'script' : 'lib';
  }
  if (['.graphql', '.gql', '.proto', '.prisma'].includes(ext)) return 'schema';
  if (ext === '.ipynb' || ext === '.sql' || ext === '.tscn') return 'data';
  if (ext === '.ino') return /^(main|setup)\./i.test(fileName) ? 'script' : 'lib';
  if (
    /(^|\/)migrations\//.test(lower) &&
    (ext === '.py' || ext === '.rb' || ext === '.sql' || ext === '.js')
  ) {
    return 'data';
  }
  if (['.sh', '.bash', '.zsh', '.ps1'].includes(ext)) return 'script';
  if (CONTENT_EXTENSIONS.has(ext)) return 'data';
  return 'other';
}

/** Derives the public URL for a file-based route (Astro, Next pages/app router, SvelteKit-ish). */
export function deriveRoute(path: string): string | null {
  const appMatch = path.match(/(?:^|\/)app\/(.*?)(?:page|route)\.[jt]sx?$/);
  if (appMatch) {
    const segments = (appMatch[1] ?? '')
      .split('/')
      .filter((s) => s && !/^\(.*\)$/.test(s) && !s.startsWith('@'));
    return `/${segments.join('/')}`.replace(/\/+$/, '') || '/';
  }

  const pagesIdx = path.split('/').indexOf('pages');
  if (pagesIdx === -1) {
    const apiRoot = path.match(/^(?:api|functions)\/(.+)\.[^.]+$/);
    if (apiRoot?.[1]) return `/${path.split('/')[0]}/${apiRoot[1].replace(/\/index$/, '')}`;
    return null;
  }

  const rest = path.split('/').slice(pagesIdx + 1);
  const file = rest.pop() ?? '';
  if (file.startsWith('_')) return null;
  let stem = file.replace(/\.(astro|md|mdx|html|[cm]?[jt]sx?|vue|svelte)$/i, '');
  // Endpoints like rss.xml.ts keep their inner extension (rss.xml)
  if (stem === 'index') stem = '';
  const segments = [...rest, stem].filter(Boolean);
  if (segments.some((s) => s.startsWith('_'))) return null;
  return `/${segments.join('/')}`;
}

export function clusterOf(path: string): string {
  const parts = path.split('/');
  if (parts.length === 1) return 'root';
  const first = parts[0] ?? 'root';
  if (
    (first === 'src' ||
      first === 'packages' ||
      first === 'apps' ||
      first === 'app' ||
      first === 'lib') &&
    parts.length > 2
  ) {
    return `${first}/${parts[1]}`;
  }
  return first;
}
