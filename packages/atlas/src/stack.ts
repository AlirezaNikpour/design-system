import { parseJsonc } from './text.ts';
import type { AtlasScript, AtlasStackItem } from './types.ts';

interface StackRule {
  id: string;
  name: string;
  category: AtlasStackItem['category'];
  deps?: string[];
  files?: RegExp;
}

const STACK_RULES: StackRule[] = [
  {
    id: 'astro',
    name: 'Astro',
    category: 'framework',
    deps: ['astro'],
    files: /(^|\/)astro\.config\.[cm]?[jt]s$/,
  },
  {
    id: 'next',
    name: 'Next.js',
    category: 'framework',
    deps: ['next'],
    files: /(^|\/)next\.config\.[cm]?[jt]s$/,
  },
  {
    id: 'nuxt',
    name: 'Nuxt',
    category: 'framework',
    deps: ['nuxt'],
    files: /(^|\/)nuxt\.config\.[jt]s$/,
  },
  { id: 'sveltekit', name: 'SvelteKit', category: 'framework', deps: ['@sveltejs/kit'] },
  {
    id: 'remix',
    name: 'Remix',
    category: 'framework',
    deps: ['@remix-run/react', '@react-router/dev'],
  },
  { id: 'angular', name: 'Angular', category: 'framework', files: /^angular\.json$/ },
  { id: 'nestjs', name: 'NestJS', category: 'framework', deps: ['@nestjs/core', '@nestjs/common'] },
  { id: 'express', name: 'Express', category: 'framework', deps: ['express'] },
  { id: 'fastify', name: 'Fastify', category: 'framework', deps: ['fastify'] },
  { id: 'react-native', name: 'React Native', category: 'framework', deps: ['react-native'] },
  { id: 'expo', name: 'Expo', category: 'framework', deps: ['expo'] },
  {
    id: 'vite',
    name: 'Vite',
    category: 'tooling',
    deps: ['vite'],
    files: /(^|\/)vite\.config\.[cm]?[jt]s$/,
  },
  { id: 'react', name: 'React', category: 'ui', deps: ['react', '@astrojs/react'] },
  { id: 'vue', name: 'Vue', category: 'ui', deps: ['vue', '@astrojs/vue'] },
  { id: 'svelte', name: 'Svelte', category: 'ui', deps: ['svelte', '@astrojs/svelte'] },
  { id: 'solid', name: 'Solid', category: 'ui', deps: ['solid-js'] },
  { id: 'preact', name: 'Preact', category: 'ui', deps: ['preact'] },
  { id: 'three', name: 'Three.js', category: 'animation', deps: ['three'] },
  { id: 'gsap', name: 'GSAP', category: 'animation', deps: ['gsap'] },
  {
    id: 'drizzle',
    name: 'Drizzle ORM',
    category: 'data',
    deps: ['drizzle-orm'],
    files: /(^|\/)drizzle\.config\.[cm]?[jt]s$/,
  },
  { id: 'postgres', name: 'PostgreSQL', category: 'data', deps: ['pg', 'postgres'] },
  { id: 'convex', name: 'Convex', category: 'data', deps: ['convex'] },
  { id: 'better-auth', name: 'Better Auth', category: 'auth', deps: ['better-auth'] },
  { id: 'next-auth', name: 'Auth.js', category: 'auth', deps: ['next-auth', '@auth/core'] },
  { id: 'framer-motion', name: 'Motion', category: 'animation', deps: ['framer-motion', 'motion'] },
  {
    id: 'typescript',
    name: 'TypeScript',
    category: 'language',
    deps: ['typescript'],
    files: /(^|\/)tsconfig\.json$/,
  },
  {
    id: 'mdx',
    name: 'MDX',
    category: 'content',
    deps: ['@astrojs/mdx', '@mdx-js/react', '@next/mdx'],
  },
  { id: 'zod', name: 'Zod', category: 'content', deps: ['zod'] },
  {
    id: 'sitemap',
    name: 'Sitemap',
    category: 'content',
    deps: ['@astrojs/sitemap', 'next-sitemap'],
  },
  {
    id: 'tailwind',
    name: 'Tailwind CSS',
    category: 'styling',
    deps: ['tailwindcss', '@tailwindcss/vite'],
  },
  { id: 'sass', name: 'Sass', category: 'styling', deps: ['sass'] },
  {
    id: 'playwright',
    name: 'Playwright',
    category: 'testing',
    deps: ['@playwright/test', 'playwright'],
    files: /(^|\/)playwright\.config\.[cm]?[jt]s$/,
  },
  { id: 'vitest', name: 'Vitest', category: 'testing', deps: ['vitest'] },
  { id: 'jest', name: 'Jest', category: 'testing', deps: ['jest'] },
  { id: 'eslint', name: 'ESLint', category: 'tooling', deps: ['eslint'] },
  {
    id: 'prettier',
    name: 'Prettier',
    category: 'tooling',
    deps: ['prettier'],
    files: /(^|\/)\.prettierrc/,
  },
  { id: 'stylelint', name: 'Stylelint', category: 'tooling', deps: ['stylelint'] },
  { id: 'changesets', name: 'Changesets', category: 'tooling', deps: ['@changesets/cli'] },
  {
    id: 'vercel',
    name: 'Vercel',
    category: 'hosting',
    deps: ['@astrojs/vercel', '@vercel/node'],
    files: /^vercel\.json$/,
  },
  {
    id: 'netlify',
    name: 'Netlify',
    category: 'hosting',
    deps: ['@astrojs/netlify'],
    files: /^netlify\.toml$/,
  },
  {
    id: 'cloudflare',
    name: 'Cloudflare',
    category: 'hosting',
    deps: ['@astrojs/cloudflare', 'wrangler'],
    files: /^wrangler\.(toml|jsonc?)$/,
  },
  {
    id: 'docker',
    name: 'Docker',
    category: 'hosting',
    files: /(^|\/)(?:Dockerfile[^/]*|docker-compose[^/]*|compose\.ya?ml)$/,
  },
  { id: 'caddy', name: 'Caddy', category: 'hosting', files: /(^|\/)Caddyfile$/ },
  { id: 'fly', name: 'Fly.io', category: 'hosting', files: /(^|\/)fly\.toml$/ },
  { id: 'render', name: 'Render', category: 'hosting', files: /(^|\/)render\.ya?ml$/ },
  { id: 'railway', name: 'Railway', category: 'hosting', files: /(^|\/)railway\.(?:toml|json)$/ },
  { id: 'heroku', name: 'Heroku', category: 'hosting', files: /(^|\/)(?:Procfile|app\.json)$/ },
  { id: 'firebase', name: 'Firebase', category: 'hosting', files: /(^|\/)firebase\.json$/ },
  {
    id: 'serverless',
    name: 'Serverless Framework',
    category: 'hosting',
    deps: ['serverless'],
    files: /(^|\/)serverless\.ya?ml$/,
  },
  { id: 'nginx', name: 'nginx', category: 'hosting', files: /(^|\/)nginx\.conf$/ },
  { id: 'terraform', name: 'Terraform', category: 'hosting', files: /\.tf$/ },
  { id: 'prisma', name: 'Prisma', category: 'data', files: /(^|\/)schema\.prisma$/ },
  { id: 'graphql', name: 'GraphQL', category: 'data', files: /\.(graphql|gql)$/ },
  { id: 'electron', name: 'Electron', category: 'framework', deps: ['electron'] },
  {
    id: 'tauri',
    name: 'Tauri',
    category: 'framework',
    files: /(^|\/)src-tauri\/tauri\.conf\.json$/,
  },
  { id: 'godot', name: 'Godot', category: 'framework', files: /(^|\/)project\.godot$/ },
  {
    id: 'unity',
    name: 'Unity',
    category: 'framework',
    files: /(^|\/)ProjectSettings\/ProjectVersion\.txt$/,
  },
  { id: 'dbt', name: 'dbt', category: 'data', files: /(^|\/)dbt_project\.yml$/ },
  { id: 'cmake', name: 'CMake', category: 'tooling', files: /(^|\/)CMakeLists\.txt$/ },
  {
    id: 'kubernetes',
    name: 'Kubernetes',
    category: 'hosting',
    files: /(^|\/)(?:k8s|kubernetes|helm|charts)\/.+\.ya?ml$/,
  },
  {
    id: 'github-actions',
    name: 'GitHub Actions',
    category: 'hosting',
    files: /^\.github\/workflows\//,
  },
  { id: 'platformio', name: 'PlatformIO', category: 'framework', files: /(^|\/)platformio\.ini$/ },
  { id: 'unreal', name: 'Unreal', category: 'framework', files: /\.uproject$/ },
  { id: 'pulumi', name: 'Pulumi', category: 'hosting', files: /(^|\/)Pulumi\.ya?ml$/ },
  {
    id: 'ansible',
    name: 'Ansible',
    category: 'hosting',
    files: /(^|\/)(ansible\.cfg|playbook\.ya?ml)$/,
  },
  { id: 'airflow', name: 'Airflow', category: 'data', files: /(^|\/)airflow\.cfg$/ },
  {
    id: 'hardhat',
    name: 'Hardhat',
    category: 'tooling',
    files: /(^|\/)hardhat\.config\.[cm]?[jt]s$/,
    deps: ['hardhat'],
  },
  { id: 'foundry', name: 'Foundry', category: 'tooling', files: /(^|\/)foundry\.toml$/ },
  { id: 'discord', name: 'Discord', category: 'framework', deps: ['discord.js', 'discord.py'] },
  { id: 'telegram', name: 'Telegram', category: 'framework', deps: ['telegraf', 'grammy'] },
  { id: 'slack-bolt', name: 'Slack Bolt', category: 'framework', deps: ['@slack/bolt'] },
  { id: 'drupal', name: 'Drupal', category: 'framework', files: /(^|\/)core\/lib\/Drupal\.php$/ },
];

export interface PackageInfo {
  name: string | null;
  description: string | null;
  scripts: Record<string, string>;
  dependencies: Set<string>;
}

export function readRootPackage(files: Map<string, string | null>): PackageInfo {
  const raw = files.get('package.json');
  const json = raw ? (parseJsonc(raw) as Record<string, unknown> | null) : null;
  const dependencies = new Set<string>();
  // Collect dependencies across every workspace package.json for stack detection
  for (const [path, content] of files) {
    if (!path.endsWith('package.json') || !content || path.includes('node_modules/')) continue;
    const pkg = parseJsonc(content) as Record<string, unknown> | null;
    if (!pkg) continue;
    for (const field of ['dependencies', 'devDependencies', 'peerDependencies']) {
      const deps = pkg[field];
      if (deps && typeof deps === 'object') {
        for (const name of Object.keys(deps as Record<string, unknown>)) dependencies.add(name);
      }
    }
  }
  const scripts: Record<string, string> = {};
  if (json?.scripts && typeof json.scripts === 'object') {
    for (const [key, value] of Object.entries(json.scripts as Record<string, unknown>)) {
      if (typeof value === 'string') scripts[key] = value;
    }
  }
  return {
    name: typeof json?.name === 'string' ? json.name : null,
    description: typeof json?.description === 'string' ? json.description : null,
    scripts,
    dependencies,
  };
}

const CATEGORY_RANK: Record<AtlasStackItem['category'], number> = {
  language: 0,
  framework: 1,
  ui: 2,
  data: 3,
  auth: 4,
  styling: 5,
  content: 6,
  animation: 7,
  testing: 8,
  hosting: 9,
  tooling: 10,
};

const LANGUAGE_BY_EXT: Record<string, { id: string; name: string }> = {
  '.php': { id: 'php', name: 'PHP' },
  '.dart': { id: 'dart', name: 'Dart' },
  '.py': { id: 'python', name: 'Python' },
  '.go': { id: 'go', name: 'Go' },
  '.rs': { id: 'rust', name: 'Rust' },
  '.rb': { id: 'ruby', name: 'Ruby' },
  '.java': { id: 'java', name: 'Java' },
  '.kt': { id: 'kotlin', name: 'Kotlin' },
  '.kts': { id: 'kotlin', name: 'Kotlin' },
  '.cs': { id: 'csharp', name: 'C#' },
  '.swift': { id: 'swift', name: 'Swift' },
  '.ex': { id: 'elixir', name: 'Elixir' },
  '.exs': { id: 'elixir', name: 'Elixir' },
  '.scala': { id: 'scala', name: 'Scala' },
  '.c': { id: 'c', name: 'C' },
  '.h': { id: 'c', name: 'C' },
  '.cc': { id: 'cpp', name: 'C++' },
  '.cpp': { id: 'cpp', name: 'C++' },
  '.hpp': { id: 'cpp', name: 'C++' },
  '.lua': { id: 'lua', name: 'Lua' },
  '.zig': { id: 'zig', name: 'Zig' },
  '.gd': { id: 'gdscript', name: 'GDScript' },
  '.sql': { id: 'sql', name: 'SQL' },
  '.sh': { id: 'shell', name: 'Shell' },
  '.sol': { id: 'solidity', name: 'Solidity' },
  '.vy': { id: 'vyper', name: 'Vyper' },
  '.r': { id: 'r', name: 'R' },
  '.jl': { id: 'julia', name: 'Julia' },
  '.v': { id: 'verilog', name: 'Verilog' },
  '.sv': { id: 'systemverilog', name: 'SystemVerilog' },
  '.vhd': { id: 'vhdl', name: 'VHDL' },
  '.vhdl': { id: 'vhdl', name: 'VHDL' },
  '.liquid': { id: 'liquid', name: 'Liquid' },
  '.f90': { id: 'fortran', name: 'Fortran' },
  '.ts': { id: 'typescript', name: 'TypeScript' },
  '.tsx': { id: 'typescript', name: 'TypeScript' },
  '.js': { id: 'javascript', name: 'JavaScript' },
  '.jsx': { id: 'javascript', name: 'JavaScript' },
  '.mjs': { id: 'javascript', name: 'JavaScript' },
  '.cjs': { id: 'javascript', name: 'JavaScript' },
};

function extensionOf(path: string): string {
  const base = path.split('/').pop() ?? path;
  const idx = base.lastIndexOf('.');
  return idx <= 0 ? '' : base.slice(idx).toLowerCase();
}

function mentions(text: string, name: string): boolean {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[\\s"'\\[/])${escaped}(?=$|[\\s"'\\]=<>~!,\\]:])`, 'im').test(text);
}

function pushItem(items: AtlasStackItem[], item: AtlasStackItem) {
  if (items.some((existing) => existing.id === item.id)) return;
  items.push(item);
}

function manifestText(
  files: ReadonlyMap<string, string | null>,
  pattern: RegExp,
): Array<{ path: string; text: string }> {
  const found: Array<{ path: string; text: string }> = [];
  for (const [path, content] of files) {
    if (!pattern.test(path) || !content) continue;
    found.push({ path, text: content });
  }
  return found;
}

function addManifestSignals(
  items: AtlasStackItem[],
  files: ReadonlyMap<string, string | null>,
  paths: readonly string[],
) {
  for (const { path, text } of manifestText(files, /(^|\/)composer\.json$/)) {
    pushItem(items, { id: 'php', name: 'PHP', category: 'language', evidence: `found ${path}` });
    const packages: Array<[string, AtlasStackItem]> = [
      [
        'laravel/framework',
        {
          id: 'laravel',
          name: 'Laravel',
          category: 'framework',
          evidence: `${path} requires laravel/framework`,
        },
      ],
      [
        'symfony/framework-bundle',
        {
          id: 'symfony',
          name: 'Symfony',
          category: 'framework',
          evidence: `${path} requires symfony/framework-bundle`,
        },
      ],
      [
        'symfony/symfony',
        {
          id: 'symfony',
          name: 'Symfony',
          category: 'framework',
          evidence: `${path} requires symfony/symfony`,
        },
      ],
      [
        'drupal/core',
        {
          id: 'drupal',
          name: 'Drupal',
          category: 'framework',
          evidence: `${path} requires drupal/core`,
        },
      ],
      [
        'cakephp/cakephp',
        {
          id: 'cakephp',
          name: 'CakePHP',
          category: 'framework',
          evidence: `${path} requires cakephp/cakephp`,
        },
      ],
      [
        'slim/slim',
        { id: 'slim', name: 'Slim', category: 'framework', evidence: `${path} requires slim/slim` },
      ],
      [
        'livewire/livewire',
        {
          id: 'livewire',
          name: 'Livewire',
          category: 'ui',
          evidence: `${path} requires livewire/livewire`,
        },
      ],
      [
        'laravel/sanctum',
        {
          id: 'sanctum',
          name: 'Laravel Sanctum',
          category: 'auth',
          evidence: `${path} requires laravel/sanctum`,
        },
      ],
      [
        'phpunit/phpunit',
        {
          id: 'phpunit',
          name: 'PHPUnit',
          category: 'testing',
          evidence: `${path} requires phpunit/phpunit`,
        },
      ],
    ];
    for (const [name, item] of packages) if (mentions(text, name)) pushItem(items, item);
  }
  if (paths.some((path) => /(^|\/)wp-config\.php$/.test(path) || /(^|\/)wp-content\//.test(path))) {
    pushItem(items, {
      id: 'wordpress',
      name: 'WordPress',
      category: 'framework',
      evidence: 'found WordPress files',
    });
  }
  if (paths.some((path) => /(^|\/)artisan$/.test(path))) {
    pushItem(items, {
      id: 'laravel',
      name: 'Laravel',
      category: 'framework',
      evidence: 'found artisan',
    });
    pushItem(items, { id: 'php', name: 'PHP', category: 'language', evidence: 'found artisan' });
  }

  for (const { path, text } of manifestText(files, /(^|\/)pubspec\.yaml$/)) {
    pushItem(items, { id: 'dart', name: 'Dart', category: 'language', evidence: `found ${path}` });
    if (/sdk:\s*flutter/.test(text)) {
      pushItem(items, {
        id: 'flutter',
        name: 'Flutter',
        category: 'framework',
        evidence: `${path} uses the Flutter SDK`,
      });
    }
    const dartPackages: Array<[string, AtlasStackItem]> = [
      [
        'flutter_riverpod',
        {
          id: 'riverpod',
          name: 'Riverpod',
          category: 'data',
          evidence: `${path} depends on flutter_riverpod`,
        },
      ],
      [
        'riverpod',
        {
          id: 'riverpod',
          name: 'Riverpod',
          category: 'data',
          evidence: `${path} depends on riverpod`,
        },
      ],
      [
        'flutter_bloc',
        { id: 'bloc', name: 'Bloc', category: 'data', evidence: `${path} depends on flutter_bloc` },
      ],
      [
        'firebase_core',
        {
          id: 'firebase',
          name: 'Firebase',
          category: 'hosting',
          evidence: `${path} depends on firebase_core`,
        },
      ],
    ];
    for (const [name, item] of dartPackages) if (mentions(text, name)) pushItem(items, item);
  }

  for (const { path, text } of manifestText(files, /(^|\/)go\.mod$/)) {
    pushItem(items, { id: 'go', name: 'Go', category: 'language', evidence: `found ${path}` });
    const modules: Array<[string, AtlasStackItem]> = [
      [
        'github.com/gin-gonic/gin',
        { id: 'gin', name: 'Gin', category: 'framework', evidence: `${path} requires Gin` },
      ],
      [
        'github.com/labstack/echo',
        { id: 'echo', name: 'Echo', category: 'framework', evidence: `${path} requires Echo` },
      ],
      [
        'github.com/gofiber/fiber',
        { id: 'fiber', name: 'Fiber', category: 'framework', evidence: `${path} requires Fiber` },
      ],
    ];
    for (const [name, item] of modules) if (text.includes(name)) pushItem(items, item);
  }

  for (const { path, text } of manifestText(files, /(^|\/)Cargo\.toml$/)) {
    pushItem(items, { id: 'rust', name: 'Rust', category: 'language', evidence: `found ${path}` });
    const crates: Array<[string, AtlasStackItem]> = [
      [
        'axum',
        { id: 'axum', name: 'Axum', category: 'framework', evidence: `${path} depends on axum` },
      ],
      [
        'actix-web',
        {
          id: 'actix',
          name: 'Actix',
          category: 'framework',
          evidence: `${path} depends on actix-web`,
        },
      ],
      [
        'rocket',
        {
          id: 'rocket',
          name: 'Rocket',
          category: 'framework',
          evidence: `${path} depends on rocket`,
        },
      ],
    ];
    for (const [name, item] of crates) if (mentions(text, name)) pushItem(items, item);
  }

  for (const { path, text } of manifestText(
    files,
    /(^|\/)(requirements[^/]*\.txt|pyproject\.toml|Pipfile)$/,
  )) {
    pushItem(items, {
      id: 'python',
      name: 'Python',
      category: 'language',
      evidence: `found ${path}`,
    });
    const packages: Array<[string, AtlasStackItem]> = [
      [
        'django',
        {
          id: 'django',
          name: 'Django',
          category: 'framework',
          evidence: `${path} depends on Django`,
        },
      ],
      [
        'djangorestframework',
        {
          id: 'drf',
          name: 'Django REST framework',
          category: 'framework',
          evidence: `${path} depends on djangorestframework`,
        },
      ],
      [
        'fastapi',
        {
          id: 'fastapi',
          name: 'FastAPI',
          category: 'framework',
          evidence: `${path} depends on FastAPI`,
        },
      ],
      [
        'flask',
        { id: 'flask', name: 'Flask', category: 'framework', evidence: `${path} depends on Flask` },
      ],
      [
        'sqlalchemy',
        {
          id: 'sqlalchemy',
          name: 'SQLAlchemy',
          category: 'data',
          evidence: `${path} depends on SQLAlchemy`,
        },
      ],
      [
        'pytest',
        {
          id: 'pytest',
          name: 'pytest',
          category: 'testing',
          evidence: `${path} depends on pytest`,
        },
      ],
      [
        'torch',
        {
          id: 'pytorch',
          name: 'PyTorch',
          category: 'data',
          evidence: `${path} depends on PyTorch`,
        },
      ],
      [
        'tensorflow',
        {
          id: 'tensorflow',
          name: 'TensorFlow',
          category: 'data',
          evidence: `${path} depends on TensorFlow`,
        },
      ],
      [
        'scikit-learn',
        {
          id: 'sklearn',
          name: 'scikit-learn',
          category: 'data',
          evidence: `${path} depends on scikit-learn`,
        },
      ],
    ];
    for (const [name, item] of packages) if (mentions(text, name)) pushItem(items, item);
  }
  if (paths.some((path) => /(^|\/)manage\.py$/.test(path))) {
    pushItem(items, {
      id: 'python',
      name: 'Python',
      category: 'language',
      evidence: 'found manage.py',
    });
    pushItem(items, {
      id: 'django',
      name: 'Django',
      category: 'framework',
      evidence: 'found manage.py',
    });
  }

  for (const { path, text } of manifestText(files, /(^|\/)Gemfile$/)) {
    pushItem(items, { id: 'ruby', name: 'Ruby', category: 'language', evidence: `found ${path}` });
    if (mentions(text, 'rails')) {
      pushItem(items, {
        id: 'rails',
        name: 'Ruby on Rails',
        category: 'framework',
        evidence: `${path} depends on rails`,
      });
    }
    if (mentions(text, 'rspec')) {
      pushItem(items, {
        id: 'rspec',
        name: 'RSpec',
        category: 'testing',
        evidence: `${path} depends on rspec`,
      });
    }
  }

  for (const { path, text } of manifestText(files, /(^|\/)mix\.exs$/)) {
    pushItem(items, {
      id: 'elixir',
      name: 'Elixir',
      category: 'language',
      evidence: `found ${path}`,
    });
    if (text.includes(':phoenix')) {
      pushItem(items, {
        id: 'phoenix',
        name: 'Phoenix',
        category: 'framework',
        evidence: `${path} depends on Phoenix`,
      });
    }
  }

  for (const { path, text } of manifestText(files, /\.(csproj|fsproj)$/)) {
    pushItem(items, { id: 'csharp', name: 'C#', category: 'language', evidence: `found ${path}` });
    if (text.includes('Microsoft.NET.Sdk.Web') || text.includes('Microsoft.AspNetCore')) {
      pushItem(items, {
        id: 'aspnet',
        name: 'ASP.NET',
        category: 'framework',
        evidence: `${path} uses the web SDK`,
      });
    }
  }

  for (const { path, text } of manifestText(files, /(^|\/)(pom\.xml|build\.gradle(?:\.kts)?)$/)) {
    if (text.includes('spring-boot')) {
      pushItem(items, {
        id: 'spring',
        name: 'Spring Boot',
        category: 'framework',
        evidence: `${path} uses Spring Boot`,
      });
    }
    if (mentions(text, 'bevy')) {
      pushItem(items, {
        id: 'bevy',
        name: 'Bevy',
        category: 'framework',
        evidence: `${path} depends on Bevy`,
      });
    }
    if (text.includes('com.android.application') || text.includes('com.android.library')) {
      pushItem(items, {
        id: 'android',
        name: 'Android',
        category: 'framework',
        evidence: `${path} is an Android build`,
      });
    }
  }

  if (paths.some((path) => path.endsWith('.xcodeproj/project.pbxproj'))) {
    pushItem(items, {
      id: 'xcode',
      name: 'Xcode',
      category: 'tooling',
      evidence: 'found an Xcode project',
    });
  }
}

function addLanguageSignals(items: AtlasStackItem[], paths: readonly string[]) {
  const counts = new Map<string, { name: string; count: number; sample: string }>();
  let jsCount = 0;
  let tsCount = 0;
  for (const path of paths) {
    const ext = extensionOf(path);
    if (ext === '.ts' || ext === '.tsx' || ext === '.mts' || ext === '.cts') tsCount += 1;
    if (ext === '.js' || ext === '.jsx' || ext === '.mjs' || ext === '.cjs') jsCount += 1;
    const language = LANGUAGE_BY_EXT[ext];
    if (!language) continue;
    const current = counts.get(language.id) ?? { name: language.name, count: 0, sample: path };
    current.count += 1;
    counts.set(language.id, current);
  }
  for (const [id, info] of counts) {
    pushItem(items, {
      id,
      name: info.name,
      category: 'language',
      evidence: `${info.count} ${info.name} file${info.count === 1 ? '' : 's'}, including ${info.sample}`,
    });
  }
  if (tsCount > 0) {
    pushItem(items, {
      id: 'typescript',
      name: 'TypeScript',
      category: 'language',
      evidence: `${tsCount} TypeScript file${tsCount === 1 ? '' : 's'}`,
    });
  } else if (jsCount > 0 && !items.some((item) => item.id === 'typescript')) {
    pushItem(items, {
      id: 'javascript',
      name: 'JavaScript',
      category: 'language',
      evidence: `${jsCount} JavaScript file${jsCount === 1 ? '' : 's'}`,
    });
  }
}

export function detectStack(
  paths: readonly string[],
  pkg: PackageInfo,
  files: ReadonlyMap<string, string | null> = new Map(),
): AtlasStackItem[] {
  const items: AtlasStackItem[] = [];
  for (const rule of STACK_RULES) {
    const dep = rule.deps?.find((d) => pkg.dependencies.has(d));
    const file = rule.files ? paths.find((p) => rule.files?.test(p)) : undefined;
    if (!dep && !file) continue;
    items.push({
      id: rule.id,
      name: rule.name,
      category: rule.category,
      evidence: dep ? `package.json depends on "${dep}"` : `found ${file}`,
    });
  }
  addManifestSignals(items, files, paths);
  const packageText = files.get('package.json') ?? '';
  if (/"engines"\s*:\s*\{[^}]*"vscode"/.test(packageText) || /"vscode"\s*:/.test(packageText)) {
    pushItem(items, {
      id: 'vscode',
      name: 'VS Code extension',
      category: 'framework',
      evidence: 'package.json targets the VS Code extension host',
    });
  }
  addLanguageSignals(items, paths);
  return items.sort(
    (a, b) => CATEGORY_RANK[a.category] - CATEGORY_RANK[b.category] || a.name.localeCompare(b.name),
  );
}

const SCRIPT_HINTS: Array<[RegExp, (name: string) => string]> = [
  [
    /^dev$|^start$|^serve$/,
    () => 'Starts the local development server so you can preview changes live.',
  ],
  [/^build$/, () => 'Builds the production version of the site into static files.'],
  [/^preview$/, () => 'Serves the built site locally to check the production output.'],
  [/^test$/, () => 'Runs the automated test suite.'],
  [/^test:(ui|e2e|browser)/, () => 'Runs browser tests that click through real pages.'],
  [/^test:/, (n) => `Runs the "${n.slice(5)}" tests.`],
  [/^lint/, () => 'Checks code style and common mistakes.'],
  [/^format/, () => 'Reformats files with the project code style.'],
  [/^typecheck$|^check$/, () => 'Type-checks the project to catch mistakes before they ship.'],
  [/^check:/, (n) => `Runs the "${n.slice(6).replace(/[:-]/g, ' ')}" check.`],
  [/^sync/, (n) => `Synchronizes ${n.split(':')[1] ?? 'generated'} data.`],
  [/^release|^publish/, () => 'Publishes a new version.'],
  [/^deploy/, () => 'Deploys the site.'],
  [/^generate|^gen:/, () => 'Generates files used by the project.'],
];

function explainCommand(name: string, command: string): string {
  const hint = SCRIPT_HINTS.find(([re]) => re.test(name));
  return hint ? hint[1](name) : `Runs: ${command}`;
}

export function explainScripts(scripts: Record<string, string>): AtlasScript[] {
  return Object.entries(scripts).map(([name, command]) => ({
    name,
    command,
    explanation: explainCommand(name, command),
    runner: 'npm',
  }));
}

/** Composer scripts, so PHP projects get the same command list as package.json. */
export function explainManifestScripts(files: ReadonlyMap<string, string | null>): AtlasScript[] {
  const raw = files.get('composer.json');
  const json = raw ? (parseJsonc(raw) as Record<string, unknown> | null) : null;
  const block = json?.scripts;
  if (!block || typeof block !== 'object') return [];
  const scripts: AtlasScript[] = [];
  for (const [name, value] of Object.entries(block as Record<string, unknown>)) {
    const command = Array.isArray(value)
      ? value.filter((part): part is string => typeof part === 'string').join(' && ')
      : typeof value === 'string'
        ? value
        : '';
    if (!command) continue;
    scripts.push({
      name,
      command,
      explanation: explainCommand(name, command),
      runner: 'composer',
    });
  }
  return scripts;
}
