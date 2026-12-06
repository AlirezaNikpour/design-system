import { dirname, joinPath, normalizePath } from './paths.ts';
import { parseJsonc } from './text.ts';

const RESOLVE_EXTENSIONS = [
  '.ts',
  '.tsx',
  '.mts',
  '.js',
  '.jsx',
  '.mjs',
  '.cjs',
  '.astro',
  '.vue',
  '.svelte',
  '.d.ts',
  '.json',
  '.css',
  '.scss',
  '.md',
  '.mdx',
  '.php',
  '.dart',
  '.py',
  '.go',
  '.rb',
  '.rs',
  '.java',
  '.kt',
  '.cs',
  '.swift',
];

interface AliasRule {
  prefix: string;
  wildcard: boolean;
  targets: string[];
}

interface WorkspacePackage {
  name: string;
  dir: string;
  exportsMap: Record<string, string>;
}

export interface Resolver {
  /** Returns the project path of the target file, or null if external/unresolved. */
  resolve(fromPath: string, specifier: string): string | null;
  /** True when the specifier refers to an internal alias or workspace package. */
  isInternalSpecifier(specifier: string): boolean;
}

function readJson(files: Map<string, string | null>, path: string): Record<string, unknown> | null {
  const raw = files.get(path);
  if (!raw) return null;
  const parsed = parseJsonc(raw);
  return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
}

function pickExportTarget(value: unknown): string | null {
  if (typeof value === 'string') return value;
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    for (const key of ['source', 'import', 'module', 'default', 'types', 'require', 'node']) {
      const picked = pickExportTarget(record[key]);
      if (picked) return picked;
    }
  }
  return null;
}

interface AliasConfig {
  dir: string;
  base: string;
  rules: AliasRule[];
}

function collectAliasRules(files: Map<string, string | null>): AliasConfig[] {
  const configs: AliasConfig[] = [];
  for (const path of files.keys()) {
    if (!/(^|\/)(tsconfig|jsconfig)(\.[\w-]+)?\.json$/.test(path)) continue;
    if (path.includes('node_modules/')) continue;
    const json = readJson(files, path);
    const options = (json?.compilerOptions ?? null) as Record<string, unknown> | null;
    if (!options) continue;
    const configDir = dirname(path) === '.' ? '' : dirname(path);
    const baseUrl = typeof options.baseUrl === 'string' ? options.baseUrl : '.';
    const base = joinPath(configDir, baseUrl);
    const rules: AliasRule[] = [];
    const paths = options.paths as Record<string, unknown> | undefined;
    if (paths && typeof paths === 'object') {
      for (const [pattern, targets] of Object.entries(paths)) {
        if (!Array.isArray(targets)) continue;
        const wildcard = pattern.endsWith('*');
        rules.push({
          prefix: wildcard ? pattern.slice(0, -1) : pattern,
          wildcard,
          targets: targets.filter((t): t is string => typeof t === 'string'),
        });
      }
    }
    if (rules.length === 0) continue;
    rules.sort((a, b) => b.prefix.length - a.prefix.length);
    configs.push({ dir: configDir, base, rules });
  }
  configs.sort((a, b) => b.dir.length - a.dir.length);
  return configs;
}

function collectWorkspacePackages(files: Map<string, string | null>): WorkspacePackage[] {
  const packages: WorkspacePackage[] = [];
  for (const path of files.keys()) {
    if (!path.endsWith('package.json') || path.includes('node_modules/')) continue;
    if (path !== 'package.json' && !path.endsWith('/package.json')) continue;
    const json = readJson(files, path);
    if (!json || typeof json.name !== 'string') continue;
    const dir = dirname(path) === '.' ? '' : dirname(path);
    const exportsMap: Record<string, string> = {};
    const exportsField = json.exports;
    if (typeof exportsField === 'string') {
      exportsMap['.'] = exportsField;
    } else if (exportsField && typeof exportsField === 'object') {
      const record = exportsField as Record<string, unknown>;
      const hasSubpaths = Object.keys(record).some((k) => k.startsWith('.'));
      if (hasSubpaths) {
        for (const [key, value] of Object.entries(record)) {
          const target = pickExportTarget(value);
          if (target) exportsMap[key] = target;
        }
      } else {
        const target = pickExportTarget(record);
        if (target) exportsMap['.'] = target;
      }
    }
    for (const field of ['source', 'module', 'main']) {
      if (!exportsMap['.'] && typeof json[field] === 'string')
        exportsMap['.'] = json[field] as string;
    }
    packages.push({ name: json.name, dir, exportsMap });
  }
  return packages;
}

export function createResolver(files: Map<string, string | null>): Resolver {
  const fileSet = new Set(files.keys());
  const aliasConfigs = collectAliasRules(files);
  const workspacePackages = collectWorkspacePackages(files).filter((p) => p.dir !== '');
  const hasSrcDir = [...fileSet].some((p) => p.startsWith('src/'));

  function tryCandidates(target: string): string | null {
    const normalized = normalizePath(target);
    if (fileSet.has(normalized)) return normalized;
    const candidates: string[] = [];
    if (/\.(js|mjs|cjs|jsx)$/.test(normalized)) {
      const stem = normalized.replace(/\.(js|mjs|cjs|jsx)$/, '');
      candidates.push(`${stem}.ts`, `${stem}.tsx`, `${stem}.mts`, `${stem}.d.ts`);
    }
    for (const ext of RESOLVE_EXTENSIONS) candidates.push(`${normalized}${ext}`);
    for (const ext of RESOLVE_EXTENSIONS) candidates.push(`${normalized}/index${ext}`);
    candidates.push(`${normalized}/__init__.py`, `${normalized}/mod.rs`);
    return candidates.find((c) => fileSet.has(c)) ?? null;
  }

  function sourceInDir(dir: string, ext: string): string | null {
    const prefix = dir ? `${dir}/` : '';
    const matches = [...fileSet].filter((path) => {
      if (!path.startsWith(prefix) || !path.endsWith(ext)) return false;
      const rest = path.slice(prefix.length);
      return rest.length > 0 && !rest.includes('/') && !rest.endsWith(`_test${ext}`);
    });
    const preferred =
      matches.find(
        (path) => path.endsWith(`/doc${ext}`) || path.endsWith(`${dir.split('/').pop()}${ext}`),
      ) ?? matches.sort()[0];
    return preferred ?? null;
  }

  function psr4Rules(): Array<{ prefix: string; dir: string }> {
    const rules: Array<{ prefix: string; dir: string }> = [];
    for (const [path, content] of files) {
      if (!/(^|\/)composer\.json$/.test(path) || !content) continue;
      const json = readJson(files, path);
      const autoload = json?.autoload as Record<string, unknown> | undefined;
      const psr4 = autoload?.['psr-4'] as Record<string, unknown> | undefined;
      const base = dirname(path) === '.' ? '' : dirname(path);
      if (!psr4 || typeof psr4 !== 'object') continue;
      for (const [prefix, target] of Object.entries(psr4)) {
        const dirs = Array.isArray(target) ? target : [target];
        for (const dir of dirs) {
          if (typeof dir !== 'string') continue;
          rules.push({
            prefix: prefix.replace(/\\+$/, ''),
            dir: joinPath(base, dir.replace(/\\/g, '/').replace(/\/$/, '')),
          });
        }
      }
    }
    return rules.sort((a, b) => b.prefix.length - a.prefix.length);
  }

  const phpPrefixes = psr4Rules();

  function dartPackages(): Array<{ name: string; libDir: string }> {
    const packages: Array<{ name: string; libDir: string }> = [];
    for (const [path, content] of files) {
      if (!/(^|\/)pubspec\.yaml$/.test(path) || !content) continue;
      const name = content.match(/^name:\s*['"]?([A-Za-z0-9_]+)/m)?.[1];
      if (!name) continue;
      const dir = dirname(path);
      packages.push({ name, libDir: dir === '.' ? 'lib' : `${dir}/lib` });
    }
    return packages;
  }

  const flutterPackages = dartPackages();

  function goModule(): { name: string; dir: string } | null {
    for (const path of ['go.mod', ...files.keys()]) {
      if (!/(^|\/)go\.mod$/.test(path)) continue;
      const content = files.get(path);
      const name = content?.match(/^module\s+(\S+)/m)?.[1];
      if (!name) continue;
      const dir = dirname(path);
      return { name, dir: dir === '.' ? '' : dir };
    }
    return null;
  }

  const goMod = goModule();

  function resolveBySuffix(suffix: string): string | null {
    const matches = [...fileSet].filter((path) => path === suffix || path.endsWith(`/${suffix}`));
    return matches.sort((a, b) => a.length - b.length)[0] ?? null;
  }

  function resolveEcosystem(specifier: string): string | null {
    if (specifier.includes('\\')) {
      const normalized = specifier.replace(/\\+$/, '');
      for (const rule of phpPrefixes) {
        if (normalized !== rule.prefix && !normalized.startsWith(`${rule.prefix}\\`)) continue;
        const rest = normalized.slice(rule.prefix.length).replace(/^\\/, '').replace(/\\/g, '/');
        const target = rest ? joinPath(rule.dir, rest) : rule.dir;
        const resolved = tryCandidates(target);
        if (resolved) return resolved;
      }
      return null;
    }

    if (specifier.startsWith('package:')) {
      const body = specifier.slice('package:'.length);
      const slash = body.indexOf('/');
      if (slash === -1) return null;
      const name = body.slice(0, slash);
      const rest = body.slice(slash + 1);
      const pkg = flutterPackages.find((item) => item.name === name);
      if (!pkg) return null;
      return tryCandidates(joinPath(pkg.libDir, rest));
    }

    if (goMod && (specifier === goMod.name || specifier.startsWith(`${goMod.name}/`))) {
      const rel = specifier === goMod.name ? '' : specifier.slice(goMod.name.length + 1);
      const base = joinPath(goMod.dir, rel);
      return tryCandidates(base) ?? sourceInDir(base, '.go');
    }

    if (/^[A-Za-z_][\w.]*$/.test(specifier) && specifier.includes('.')) {
      const asPath = specifier.replace(/\./g, '/');
      const resolved = tryCandidates(asPath);
      if (resolved && /\.(py|java|kt|cs)$/.test(resolved)) return resolved;
    }

    if (specifier.includes('/') && !specifier.startsWith('@')) {
      const resolved = tryCandidates(specifier);
      if (resolved && /\.(php|py|rb|go|rs|java|kt|cs|swift)$/.test(resolved)) return resolved;
      const suffix = resolveBySuffix(specifier.endsWith('.php') ? specifier : `${specifier}.php`);
      if (suffix && specifier.includes('/')) return suffix;
    }

    return null;
  }

  function resolveWorkspace(specifier: string): string | null {
    for (const pkg of workspacePackages) {
      if (specifier !== pkg.name && !specifier.startsWith(`${pkg.name}/`)) continue;
      const subpath = specifier === pkg.name ? '.' : `./${specifier.slice(pkg.name.length + 1)}`;
      const mapped = pkg.exportsMap[subpath];
      if (mapped) {
        const resolved = tryCandidates(joinPath(pkg.dir, mapped));
        if (resolved) return resolved;
        if (mapped.includes('/dist/') || mapped.startsWith('./dist/')) {
          const srcGuess = mapped.replace(/^\.?\/?dist\//, 'src/').replace(/\.d\.ts$|\.js$/, '');
          const fromSrc = tryCandidates(joinPath(pkg.dir, srcGuess));
          if (fromSrc) return fromSrc;
        }
      }
      if (subpath === '.') {
        return (
          tryCandidates(joinPath(pkg.dir, 'src/index')) ?? tryCandidates(joinPath(pkg.dir, 'index'))
        );
      }
      const rest = subpath.slice(2);
      return (
        tryCandidates(joinPath(pkg.dir, rest)) ??
        tryCandidates(joinPath(pkg.dir, 'src', rest)) ??
        tryCandidates(joinPath(pkg.dir, 'src/generated', rest)) ??
        tryCandidates(joinPath(pkg.dir, 'src/themes', rest.replace(/^themes\//, '')))
      );
    }
    return null;
  }

  function resolveAlias(fromPath: string, specifier: string): string | null {
    for (const config of aliasConfigs) {
      if (config.dir && !fromPath.startsWith(`${config.dir}/`)) continue;
      for (const rule of config.rules) {
        const matches = rule.wildcard
          ? specifier.startsWith(rule.prefix)
          : specifier === rule.prefix;
        if (!matches) continue;
        const rest = rule.wildcard ? specifier.slice(rule.prefix.length) : '';
        for (const target of rule.targets) {
          const replaced = rule.wildcard ? target.replace('*', rest) : target;
          const resolved = tryCandidates(joinPath(config.base, replaced));
          if (resolved) return resolved;
        }
      }
    }
    return null;
  }

  function resolveConventionalAlias(specifier: string): string | null {
    if (!hasSrcDir) return null;
    const match = specifier.match(/^(?:@|~|#)\/(.+)$/);
    if (!match?.[1]) return null;
    return tryCandidates(joinPath('src', match[1]));
  }

  return {
    isInternalSpecifier(specifier) {
      if (specifier.startsWith('.') || specifier.startsWith('/')) return true;
      if (/^(?:@|~|#)\//.test(specifier)) return true;
      if (
        aliasConfigs.some((c) =>
          c.rules.some((r) =>
            r.wildcard ? specifier.startsWith(r.prefix) : specifier === r.prefix,
          ),
        )
      ) {
        return true;
      }
      return workspacePackages.some(
        (p) => specifier === p.name || specifier.startsWith(`${p.name}/`),
      );
    },
    resolve(fromPath, rawSpecifier) {
      const specifier = rawSpecifier.split('?')[0]?.split('#')[0] ?? rawSpecifier;
      if (!specifier || /^(?:https?:|data:|node:|virtual:|astro:)/.test(specifier)) return null;

      if (specifier.startsWith('.')) {
        return tryCandidates(joinPath(dirname(fromPath), specifier));
      }
      if (specifier.startsWith('/')) {
        return (
          tryCandidates(specifier.slice(1)) ?? tryCandidates(joinPath('public', specifier.slice(1)))
        );
      }

      return (
        resolveAlias(fromPath, specifier) ??
        resolveWorkspace(specifier) ??
        resolveConventionalAlias(specifier) ??
        resolveEcosystem(specifier) ??
        null
      );
    },
  };
}
