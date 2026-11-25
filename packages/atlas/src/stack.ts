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
    files: /^(?:Dockerfile|docker-compose\.ya?ml)$/,
  },
  { id: 'caddy', name: 'Caddy', category: 'hosting', files: /^Caddyfile$/ },
  {
    id: 'github-actions',
    name: 'GitHub Actions',
    category: 'hosting',
    files: /^\.github\/workflows\//,
  },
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

export function detectStack(paths: readonly string[], pkg: PackageInfo): AtlasStackItem[] {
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
  return items;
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

export function explainScripts(scripts: Record<string, string>): AtlasScript[] {
  return Object.entries(scripts).map(([name, command]) => {
    const hint = SCRIPT_HINTS.find(([re]) => re.test(name));
    return {
      name,
      command,
      explanation: hint ? hint[1](name) : `Runs: ${command}`,
    };
  });
}
