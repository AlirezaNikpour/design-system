import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const OUTPUT_PATH = path.join(REPO_ROOT, 'apps', 'reference', 'src', 'generated', 'structure.json');

const IGNORED_DIRS = new Set([
  'node_modules',
  '.git',
  'dist',
  '.astro',
  'playwright-report',
  'test-results',
  '__snapshots__',
  'coverage',
  '.turbo',
]);

const TEXT_EXTENSIONS = new Set([
  '.ts',
  '.tsx',
  '.mts',
  '.cts',
  '.js',
  '.mjs',
  '.cjs',
  '.astro',
  '.css',
  '.json',
  '.md',
  '.yml',
  '.yaml',
  '.svg',
]);

const CODE_EXTENSIONS = ['.ts', '.tsx', '.mts', '.js', '.mjs', '.cjs', '.astro', '.css', '.json'];

function toPosix(p) {
  return p.split(path.sep).join('/');
}

function parseFolderSummary(dirAbs) {
  const structureYaml = path.join(dirAbs, 'structure.yaml');
  if (fs.existsSync(structureYaml)) {
    const raw = fs.readFileSync(structureYaml, 'utf8');
    const descMatch = raw.match(/description:\s*['"]?(.+?)['"]?\s*$/m);
    if (descMatch) return descMatch[1].trim();
  }

  const readme = path.join(dirAbs, 'README.md');
  if (fs.existsSync(readme)) {
    const raw = fs.readFileSync(readme, 'utf8');
    const lines = raw
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(
        (l) =>
          l.length > 0 &&
          !l.startsWith('#') &&
          !l.startsWith('```') &&
          !l.startsWith('|') &&
          !l.startsWith('- '),
      );
    if (lines.length > 0) {
      const sentence = lines[0];
      return sentence.length > 220 ? `${sentence.slice(0, 217).trimEnd()}...` : sentence;
    }
  }

  return null;
}

function classifyLayer(relPosix) {
  if (relPosix.startsWith('packages/tokens/')) return 'tokens';
  if (relPosix.startsWith('packages/content/')) return 'content';
  if (relPosix.startsWith('packages/components/src/ui/')) return 'ui';
  if (relPosix.startsWith('packages/components/src/blocks/')) return 'blocks';
  if (relPosix.startsWith('packages/components/src/sections/')) return 'sections';
  if (relPosix.startsWith('packages/components/')) return 'components-core';
  if (relPosix.startsWith('apps/reference/')) return 'reference';
  if (relPosix.startsWith('tooling/')) return 'tooling';
  if (relPosix.startsWith('scripts/')) return 'scripts';
  if (relPosix.startsWith('tests/')) return 'tests';
  if (relPosix.startsWith('.github/') || relPosix.startsWith('.changeset/')) return 'ci';
  return 'root';
}

function detectComponentSlug(relPosix) {
  const match = relPosix.match(
    /^packages\/components\/src\/(?:ui|blocks|sections)\/([A-Za-z0-9]+)\//,
  );
  if (!match) return null;
  return match[1]
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/([A-Z])([A-Z][a-z])/g, '$1-$2')
    .toLowerCase();
}

function extractRawSpecifiers(content, ext) {
  let source = content;
  if (ext === '.astro') {
    const fmMatch = content.match(/^---\r?\n([\s\S]*?)\r?\n---/);
    source = fmMatch ? fmMatch[1] : '';
  }

  const specifiers = new Set();

  if (ext === '.css') {
    const cssImportRe = /@import\s+(?:url\(\s*)?['"]([^'"]+)['"]\s*\)?/g;
    let m;
    while ((m = cssImportRe.exec(content)) !== null) {
      if (m[1]) specifiers.add(m[1]);
    }
    return Array.from(specifiers);
  }

  const staticImportRe = /(?:import|export)\s+(?:type\s+)?(?:[\s\S]*?\s+from\s+)?['"]([^'"]+)['"]/g;
  const dynamicImportRe = /import\(\s*['"]([^'"]+)['"]\s*\)/g;
  const sideEffectImportRe = /^\s*import\s+['"]([^'"]+)['"]\s*;?/gm;

  for (const re of [staticImportRe, dynamicImportRe, sideEffectImportRe]) {
    let m;
    while ((m = re.exec(source)) !== null) {
      if (m[1]) specifiers.add(m[1]);
    }
  }
  return Array.from(specifiers);
}

function resolveImportTarget(fromRelPosix, specifier, allFilesSet) {
  // Resolve internal workspace packages to their entrypoints
  if (specifier === '@agency/tokens') {
    return 'packages/tokens/src/index.ts';
  }
  if (specifier.startsWith('@agency/tokens/')) {
    const sub = specifier.replace('@agency/tokens/', '');
    const candidates = [
      `packages/tokens/src/${sub}`,
      `packages/tokens/src/generated/${sub}`,
      `packages/tokens/src/themes/${sub.replace(/^themes\//, '')}`,
    ];
    return candidates.find((c) => allFilesSet.has(c)) ?? null;
  }
  if (specifier === '@agency/content') {
    return 'packages/content/src/index.ts';
  }
  if (specifier === '@agency/components') {
    return 'packages/components/src/index.ts';
  }

  if (!specifier.startsWith('.')) return null;

  const fromDir = path.posix.dirname(fromRelPosix);
  const rawTarget = path.posix.normalize(path.posix.join(fromDir, specifier));

  const candidates = [rawTarget];
  if (rawTarget.endsWith('.js') || rawTarget.endsWith('.mjs')) {
    const stem = rawTarget.replace(/\.(js|mjs)$/, '');
    candidates.push(`${stem}.ts`, `${stem}.tsx`, `${stem}.mjs`, `${stem}.js`);
  }
  for (const ext of CODE_EXTENSIONS) {
    candidates.push(`${rawTarget}${ext}`, `${rawTarget}/index${ext}`);
  }

  return candidates.find((c) => allFilesSet.has(c)) ?? null;
}

export function buildStructureManifest() {
  const folderDescriptions = {};
  const files = [];

  function walk(dirAbs) {
    const entries = fs
      .readdirSync(dirAbs, { withFileTypes: true })
      .sort((a, b) => a.name.localeCompare(b.name));
    const dirRel = toPosix(path.relative(REPO_ROOT, dirAbs)) || '.';
    const summary = parseFolderSummary(dirAbs);
    if (summary) {
      folderDescriptions[dirRel] = summary;
    }

    for (const entry of entries) {
      if (IGNORED_DIRS.has(entry.name)) continue;
      const fullPath = path.join(dirAbs, entry.name);
      const relPosix = toPosix(path.relative(REPO_ROOT, fullPath));

      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase();
        if (!TEXT_EXTENSIONS.has(ext)) continue;
        if (relPosix === 'pnpm-lock.yaml') continue;
        if (relPosix === 'apps/reference/src/generated/structure.json') continue;

        const content = fs.readFileSync(fullPath, 'utf8');
        const lines = content.length === 0 ? 0 : content.split(/\r?\n/).length;

        files.push({
          path: relPosix,
          name: entry.name,
          dir: toPosix(path.dirname(relPosix)) || '.',
          ext,
          lines,
          layer: classifyLayer(relPosix),
          componentSlug: detectComponentSlug(relPosix),
          rawSpecifiers: extractRawSpecifiers(content, ext),
        });
      }
    }
  }

  walk(REPO_ROOT);

  const allFilesSet = new Set(files.map((f) => f.path));
  const importsMap = new Map();
  const dependentsMap = new Map();

  for (const file of files) {
    importsMap.set(file.path, new Set());
    dependentsMap.set(file.path, new Set());
  }

  for (const file of files) {
    for (const spec of file.rawSpecifiers) {
      const target = resolveImportTarget(file.path, spec, allFilesSet);
      if (target && target !== file.path) {
        importsMap.get(file.path).add(target);
        dependentsMap.get(target).add(file.path);
      }
    }
  }

  const enrichedFiles = files.map((file) => {
    const imports = Array.from(importsMap.get(file.path)).sort();
    const dependents = Array.from(dependentsMap.get(file.path)).sort();
    return {
      path: file.path,
      name: file.name,
      dir: file.dir,
      ext: file.ext,
      lines: file.lines,
      layer: file.layer,
      componentSlug: file.componentSlug,
      folderSummary: folderDescriptions[file.dir] ?? null,
      imports,
      dependents,
    };
  });

  const edges = [];
  for (const file of enrichedFiles) {
    for (const target of file.imports) {
      edges.push({ from: file.path, to: target });
    }
  }

  const manifest = {
    generatedAt: new Date().toISOString(),
    repoName: 'design-system',
    totalFiles: enrichedFiles.length,
    totalEdges: edges.length,
    folderDescriptions,
    files: enrichedFiles,
    edges,
  };

  fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true });
  fs.writeFileSync(OUTPUT_PATH, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
  return manifest;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const manifest = buildStructureManifest();
  console.log(
    `Generated structure manifest (${manifest.totalFiles} files, ${manifest.totalEdges} dependency edges) -> apps/reference/src/generated/structure.json`,
  );
}
