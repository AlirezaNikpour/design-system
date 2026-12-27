import { detectDeployment } from './deployment.ts';
import { explainFile } from './explain.ts';
import { detectFlow } from './flow.ts';
import { buildFolders } from './folders.ts';
import {
  extractExports,
  extractHttpCalls,
  extractHttpEndpoints,
  extractMountPrefixes,
  extractReferences,
  matchesEndpoint,
  packageNameOf,
} from './imports.ts';
import { detectInjectedRoutes } from './injected.ts';
import { deriveInsights, isNoisePath } from './insights.ts';
import { computeMetrics } from './metrics.ts';
import { basename, dirname, extname, toProjectPath } from './paths.ts';
import { createResolver } from './resolve.ts';
import { classifyRole, clusterOf, deriveRoute, ROLE_META } from './roles.ts';
import { detectStack, explainManifestScripts, explainScripts, readRootPackage } from './stack.ts';
import { buildStory, tuneStoryForProfile } from './story.ts';
import { countLines, firstParagraph, listNames, parseJsonc, truncate } from './text.ts';
import type {
  AnalyzeOptions,
  AtlasEdge,
  AtlasFile,
  AtlasInputFile,
  AtlasManifest,
  AtlasRole,
} from './types.ts';

export const MAX_TEXT_BYTES = 512 * 1024;

const IGNORED_DIR_RE =
  /(^|\/)(node_modules|vendor|\.git|dist|build|target|\.dart_tool|\.gradle|Pods|__pycache__|\.venv|venv|\.uv-cache|\.pytest_cache|\.mypy_cache|\.ruff_cache|\.tox|\.nox|\.eggs|htmlcov|\.hypothesis|\.ipynb_checkpoints|\.astro|\.next|\.nuxt|\.output|\.svelte-kit|\.vercel|\.netlify|\.turbo|\.cache|\.parcel-cache|\.vite|coverage|playwright-report|test-results|__snapshots__|__MACOSX)(\/|$)/;
const IGNORED_FILE_RE =
  /(^|\/)(package-lock\.json|pnpm-lock\.yaml|yarn\.lock|bun\.lockb?|composer\.lock|pubspec\.lock|Cargo\.lock|Gemfile\.lock|poetry\.lock|uv\.lock|go\.sum|packages\.lock\.json|Podfile\.lock|\.DS_Store|Thumbs\.db)$/;

/** True when a path should never be analyzed (dependencies, build output, lockfiles). */
export function isIgnoredPath(path: string): boolean {
  return IGNORED_DIR_RE.test(path) || IGNORED_FILE_RE.test(path);
}

const BINARY_EXT_RE =
  /\.(png|jpe?g|gif|webp|avif|ico|bmp|tiff?|woff2?|ttf|otf|eot|mp4|webm|mov|mp3|wav|ogg|pdf|zip|gz|tar|7z|exe|dll|wasm|psd|ai|sketch|fig|sqlite|sqlite3|db)$/i;

/** True when a file is binary by extension; its contents never need to be read. */
export function isBinaryPath(path: string): boolean {
  return BINARY_EXT_RE.test(path);
}

function folderDescription(dir: string, contents: Map<string, string | null>): string | null {
  const prefix = dir === '.' ? '' : `${dir}/`;
  const structureYaml = contents.get(`${prefix}structure.yaml`);
  const yamlDescription = structureYaml?.match(/^description:\s*['"]?(.+?)['"]?\s*$/m)?.[1];
  if (yamlDescription) return truncate(yamlDescription.trim(), 240);
  for (const name of ['_README.md', 'README.md', 'readme.md', 'Readme.md', '_readme.md']) {
    const raw = contents.get(`${prefix}${name}`);
    if (raw) {
      const para = firstParagraph(raw);
      if (para) return truncate(para, 240);
    }
  }
  const pkgRaw = dir === '.' ? null : contents.get(`${prefix}package.json`);
  if (pkgRaw) {
    const pkg = parseJsonc(pkgRaw) as Record<string, unknown> | null;
    if (typeof pkg?.description === 'string' && pkg.description) return pkg.description;
  }
  return null;
}

const SCRIPT_FILE_RE = /^[\w@.\-/[\]()]+\.(?:[cm]?[jt]sx?|cjs|mjs|sh)$/;

function externalPackage(specifier: string): string | null {
  if (specifier.includes('\\') || specifier.startsWith('package:')) return null;
  if (!/^[a-z@][\w.\-/@:]*$/i.test(specifier)) return null;
  const first = specifier.split('/')[0] ?? specifier;
  if (!specifier.startsWith('@') && first.includes('.')) return specifier;
  return packageNameOf(specifier);
}

/** Files that package.json scripts run directly, e.g. `tsx src/db/migrate.ts`. */
function scriptEntryPaths(
  scripts: Record<string, string>,
  fileIndex: Map<string, AtlasFile>,
): Set<string> {
  const entries = new Set<string>();
  for (const command of Object.values(scripts)) {
    for (const token of command.split(/\s+/)) {
      if (!SCRIPT_FILE_RE.test(token)) continue;
      const path = toProjectPath(token);
      if (fileIndex.has(path)) entries.add(path);
    }
  }
  return entries;
}

export function analyzeProject(
  input: readonly AtlasInputFile[],
  options: AnalyzeOptions = {},
): AtlasManifest {
  let skippedCount = 0;
  const contents = new Map<string, string | null>();
  const sizes = new Map<string, number>();

  for (const raw of input) {
    const path = toProjectPath(raw.path);
    if (!path || isIgnoredPath(path) || (!options.includeNoise && isNoisePath(path))) {
      skippedCount += 1;
      continue;
    }
    const size = raw.size ?? raw.content?.length ?? 0;
    let content = raw.content ?? null;
    if (content !== null && (content.length > MAX_TEXT_BYTES || isBinaryPath(path))) {
      content = null;
      if (!isBinaryPath(path)) skippedCount += 1;
    }
    contents.set(path, content);
    sizes.set(path, size);
  }

  const paths = [...contents.keys()].sort();
  const resolver = createResolver(contents);
  const edgeKeys = new Set<string>();
  const edges: AtlasEdge[] = [];
  const files: AtlasFile[] = [];

  for (const path of paths) {
    const content = contents.get(path) ?? null;
    const ext = extname(path);
    const role = classifyRole(path, ext);
    const imports = new Set<string>();
    const externals = new Set<string>();

    if (content !== null) {
      const refs = extractReferences(path, ext, content);
      for (const specifier of refs.imports) {
        const target = resolver.resolve(path, specifier);
        if (target && target !== path) {
          imports.add(target);
          const key = `${path}\u0000${target}`;
          if (!edgeKeys.has(key)) {
            edgeKeys.add(key);
            edges.push({ from: path, to: target, kind: 'import' });
          }
        } else if (
          !target &&
          !specifier.startsWith('.') &&
          !specifier.startsWith('/') &&
          !resolver.isInternalSpecifier(specifier)
        ) {
          const external = externalPackage(specifier);
          if (external) externals.add(external);
        }
      }
      for (const asset of refs.assets) {
        const target = resolver.resolve(path, asset);
        if (target && target !== path) {
          imports.add(target);
          const key = `${path}\u0000${target}`;
          if (!edgeKeys.has(key)) {
            edgeKeys.add(key);
            edges.push({ from: path, to: target, kind: 'asset' });
          }
        }
      }
    }

    files.push({
      path,
      name: basename(path),
      dir: dirname(path),
      ext,
      lines: content ? countLines(content) : 0,
      size: sizes.get(path) ?? 0,
      role,
      cluster: clusterOf(path),
      route: role === 'route' || role === 'api' ? deriveRoute(path) : null,
      routeVia: null,
      docsHref: options.docsHref?.(path) ?? null,
      exportsList: content ? extractExports(ext, content) : [],
      imports: [...imports].sort(),
      dependents: [],
      externalImports: [...externals].sort(),
      hasContent: content !== null,
      summary: '',
      explanation: '',
    });
  }

  const fileIndex = new Map(files.map((f) => [f.path, f]));

  for (const injected of detectInjectedRoutes(
    paths,
    contents,
    (p) => fileIndex.get(p)?.imports ?? [],
  )) {
    const target = fileIndex.get(injected.file);
    if (!target) continue;
    target.role = 'route';
    target.route = injected.route;
    target.routeVia = injected.via;
    const key = `${injected.via}\u0000${injected.file}`;
    if (injected.via !== injected.file && !edgeKeys.has(key)) {
      edgeKeys.add(key);
      edges.push({ from: injected.via, to: injected.file, kind: 'route' });
      const via = fileIndex.get(injected.via);
      if (via && !via.imports.includes(injected.file))
        via.imports = [...via.imports, injected.file].sort();
    }
  }

  // Link client HTTP/WebSocket calls to server route handlers when source is available
  const routeHandlers = new Map<string, string[]>();
  const mountPrefixes = new Set<string>();
  for (const file of files) {
    const content = contents.get(file.path);
    if (!content) continue;
    for (const prefix of extractMountPrefixes(file.ext, content)) mountPrefixes.add(prefix);
    const endpoints = extractHttpEndpoints(file.ext, content);
    if (endpoints.length) {
      file.observations = [
        {
          label: 'Incoming requests',
          text: `This file handles requests at ${listNames(endpoints, 6)}. Other parts of the app can ask for work or information here.`,
        },
      ];
    }
    if (file.ext === '.sql' || file.ext === '.prisma') {
      const tables = [
        ...content.matchAll(
          /^\s*(?:CREATE TABLE\s+(?:IF NOT EXISTS\s+)?|model\s+)["`]?([\w.]+)/gim,
        ),
      ].map((m) => m[1]!);
      if (tables.length)
        file.observations = [
          {
            label: 'Stored information',
            text: `Defines how records are organized for ${listNames(tables, 8)}.`,
          },
        ];
    }
    for (const ep of endpoints) {
      const list = routeHandlers.get(ep) ?? [];
      list.push(file.path);
      routeHandlers.set(ep, list);
    }
    if (file.role === 'api' && file.route) {
      const list = routeHandlers.get(file.route) ?? [];
      if (!list.includes(file.path)) list.push(file.path);
      routeHandlers.set(file.route, list);
    }
  }
  if (routeHandlers.size > 0) {
    const endpointEntries = [...routeHandlers.entries()];
    for (const file of files) {
      const content = contents.get(file.path);
      if (!content) continue;
      for (const call of extractHttpCalls(file.ext, content)) {
        const targets =
          routeHandlers.get(call) ??
          endpointEntries.find(
            ([ep]) =>
              matchesEndpoint(call, ep) ||
              [...mountPrefixes].some((prefix) => matchesEndpoint(call, `${prefix}${ep}`)),
          )?.[1];
        if (!targets) continue;
        for (const target of targets) {
          if (target === file.path) continue;
          const key = `${file.path}\u0000${target}`;
          if (!edgeKeys.has(key)) {
            edgeKeys.add(key);
            edges.push({ from: file.path, to: target, kind: 'http' });
            (file.observations ??= []).push({
              label: 'Outgoing request',
              text: `Asks the server at ${call}. This address matches a handler in ${target}.`,
              path: target,
            });
            if (!file.imports.includes(target)) file.imports = [...file.imports, target].sort();
          }
        }
      }
    }
  }

  for (const edge of edges) fileIndex.get(edge.to)?.dependents.push(edge.from);
  for (const file of files) file.dependents.sort();

  const pkg = readRootPackage(contents);
  for (const file of files) {
    const { summary, explanation } = explainFile(file, fileIndex, pkg.scripts);
    file.summary = summary;
    file.explanation = explanation;
  }

  const folders = buildFolders(files, options.projectName ?? pkg.name ?? 'project', (path) =>
    folderDescription(path, contents),
  );

  const languageCounts = new Map<string, number>();
  for (const file of files) {
    const key = file.ext || '(none)';
    languageCounts.set(key, (languageCounts.get(key) ?? 0) + 1);
  }
  const languages = [...languageCounts.entries()]
    .map(([ext, count]) => ({ ext, count }))
    .sort((a, b) => b.count - a.count || a.ext.localeCompare(b.ext));

  const roleCounts = new Map<AtlasRole, number>();
  for (const file of files) roleCounts.set(file.role, (roleCounts.get(file.role) ?? 0) + 1);
  const roles = [...roleCounts.entries()]
    .map(([role, count]) => ({ role, label: ROLE_META[role].label, count }))
    .sort((a, b) => b.count - a.count || a.role.localeCompare(b.role));

  const stack = detectStack(paths, pkg, contents);
  const deployment = detectDeployment(contents, fileIndex);
  const metrics = computeMetrics(files, edges, scriptEntryPaths(pkg.scripts, fileIndex));
  const flow = detectFlow(files, contents);
  if (flow.source === 'inferred' && deployment.targets.length > 0) {
    const shipFiles = [...new Set(deployment.targets.flatMap((target) => target.files))];
    if (shipFiles.length > 0) {
      flow.stages.push({
        id: 'ship',
        label: 'Ship',
        description: deployment.plan,
        roles: ['ci'],
        files: shipFiles,
      });
      flow.chain = flow.chain ? `${flow.chain} → Ship` : 'Ship';
    }
  }
  const projectName = options.projectName ?? pkg.name ?? 'project';
  const story = buildStory({
    projectName,
    description: pkg.description,
    files,
    folders,
    stack,
    metrics,
    contents,
    deployment,
  });

  const manifest: AtlasManifest = {
    schemaVersion: 1,
    generatedAt: (options.now ?? new Date()).toISOString(),
    projectName,
    totalFiles: files.length,
    totalEdges: edges.length,
    totalLines: files.reduce((sum, f) => sum + f.lines, 0),
    skippedCount,
    languages,
    stack,
    scripts: [...explainScripts(pkg.scripts), ...explainManifestScripts(contents)],
    roles,
    files,
    folders,
    edges,
    metrics,
    flow,
    story,
    deployment,
  };
  manifest.insights = deriveInsights(manifest);
  if (manifest.insights.profile) {
    manifest.story = tuneStoryForProfile(manifest.story, manifest.insights.profile, files);
  }
  return manifest;
}
