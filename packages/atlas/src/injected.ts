import { basename, extname, normalizePath } from './paths.ts';
import { COMPONENT_EXTENSIONS, SCRIPT_EXTENSIONS } from './imports.ts';
import { stripJsComments } from './text.ts';

export interface InjectedRoute {
  file: string;
  route: string | null;
  via: string;
}

const REGISTRY_ENTRY_RE = /([A-Za-z_$][\w$]*)\s*:\s*(['"`])((?:\/|\$\{)[^'"`\n]*)\2/g;
const PAIR_RES = [
  /\{\s*pattern\s*:\s*([^,}]+?)\s*,\s*(?:file|entrypoint)\s*:\s*(['"`])([^'"`]+)\2/g,
  /\{\s*(?:file|entrypoint)\s*:\s*(['"`])([^'"`]+)\1\s*,\s*pattern\s*:\s*([^,}]+?)\s*[,}]/g,
];

function isPagesEntry(path: string): boolean {
  const segments = path.split('/');
  const idx = segments.indexOf('pages');
  if (idx === -1 || segments.slice(0, idx).includes('content')) return false;
  const name = segments[segments.length - 1] ?? '';
  const ext = extname(path);
  return (
    name.startsWith('_') &&
    (SCRIPT_EXTENSIONS.has(ext) || COMPONENT_EXTENSIONS.has(ext)) &&
    !path.endsWith('.d.ts')
  );
}

function buildRegistry(sources: readonly string[]): Map<string, string> {
  const registry = new Map<string, string>();
  for (const source of sources) {
    REGISTRY_ENTRY_RE.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = REGISTRY_ENTRY_RE.exec(source)) !== null) {
      const key = match[1] as string;
      if (!registry.has(key)) registry.set(key, match[3] as string);
    }
  }
  // Resolve `${pages.services}`-style interpolations against other registry entries
  for (let pass = 0; pass < 3; pass += 1) {
    for (const [key, value] of registry) {
      registry.set(
        key,
        value.replace(
          /\$\{\s*(?:[\w$]+\.)*([\w$]+)\s*\}/g,
          (whole, name: string) => registry.get(name) ?? whole,
        ),
      );
    }
  }
  return registry;
}

function evaluatePattern(expr: string, registry: Map<string, string>): string | null {
  const trimmed = expr.trim();
  const literal = trimmed.match(/^(['"`])(.*)\1$/);
  if (literal) {
    const resolved = (literal[2] ?? '').replace(
      /\$\{\s*(?:[\w$]+\.)*([\w$]+)\s*\}/g,
      (whole, name: string) => registry.get(name) ?? whole,
    );
    return resolved.includes('${') ? null : resolved;
  }
  const member = trimmed.match(/^(?:[\w$]+\.)*([\w$]+)$/);
  if (member?.[1]) {
    const value = registry.get(member[1]);
    return value && !value.includes('${') ? value : null;
  }
  return null;
}

/**
 * Finds routes registered through Astro's `injectRoute()` instead of file names
 * (for example `_`-prefixed files in `src/pages/` driven by a route registry).
 */
export function detectInjectedRoutes(
  paths: readonly string[],
  contents: Map<string, string | null>,
  importsOf: (path: string) => readonly string[],
): InjectedRoute[] {
  const injectors = paths.filter((p) => {
    const ext = extname(p);
    return (
      (SCRIPT_EXTENSIONS.has(ext) || ext === '.astro') && contents.get(p)?.includes('injectRoute')
    );
  });
  if (injectors.length === 0) return [];

  const sourcePaths = new Set<string>();
  for (const injector of injectors) {
    sourcePaths.add(injector);
    for (const dep of importsOf(injector)) sourcePaths.add(dep);
  }
  const registry = buildRegistry(
    [...sourcePaths].map((p) => stripJsComments(contents.get(p) ?? '')),
  );
  const pathSet = new Set(paths);
  const found = new Map<string, InjectedRoute>();

  const locate = (fileRef: string): string | null => {
    const cleaned = normalizePath(fileRef.replace(/^\.\//, '').replace(/\$\{[^}]*\}/g, ''));
    if (pathSet.has(cleaned)) return cleaned;
    const name = basename(cleaned);
    if (!name || name !== basename(fileRef)) return null;
    return paths.find((p) => basename(p) === name && isPagesEntry(p)) ?? null;
  };

  for (const injector of injectors) {
    const source = stripJsComments(contents.get(injector) ?? '');
    for (const [index, re] of PAIR_RES.entries()) {
      re.lastIndex = 0;
      let match: RegExpExecArray | null;
      while ((match = re.exec(source)) !== null) {
        const patternExpr = (index === 0 ? match[1] : match[3]) as string;
        const fileRef = (index === 0 ? match[3] : match[2]) as string;
        const target = locate(fileRef);
        if (!target || found.has(target)) continue;
        found.set(target, {
          file: target,
          route: evaluatePattern(patternExpr, registry),
          via: injector,
        });
      }
    }
  }

  // Remaining `_<id>` entries connect to the registry by file name
  const primary = injectors.find((p) => /route/i.test(p)) ?? (injectors[0] as string);
  for (const path of paths) {
    if (found.has(path) || !isPagesEntry(path)) continue;
    const id = basename(path).replace(/^_/, '').replace(/\..*$/, '');
    const route = registry.get(id);
    found.set(path, {
      file: path,
      route: route && !route.includes('${') ? route : null,
      via: primary,
    });
  }

  return [...found.values()];
}
