import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { analyzeProject } from '../packages/atlas/src/index.ts';
import { readProjectFiles } from './lib/read-project.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const OUTPUT_PATH = path.join(REPO_ROOT, 'apps', 'reference', 'src', 'generated', 'structure.json');
const PUBLIC_DIR = path.join(REPO_ROOT, 'apps', 'reference', 'public', 'atlas');
/** Source text shipped with the demo so the Atlas inspector can preview code. */
const MAX_DEMO_SOURCE_BYTES = 64 * 1024;

const EXCLUDED = [
  /^apps\/reference\/src\/generated\//,
  /^apps\/reference\/public\/atlas\//,
  /^packages\/[^/]+\/test\/fixtures\//,
];

export function componentDocsHref(relPath) {
  const match = relPath.match(
    /^packages\/components\/src\/(?:ui|blocks|sections)\/([A-Za-z0-9]+)\//,
  );
  if (!match) return null;
  const slug = match[1]
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/([A-Z])([A-Z][a-z])/g, '$1-$2')
    .toLowerCase();
  return `/components/${slug}`;
}

export function buildStructureManifest() {
  const files = readProjectFiles(REPO_ROOT, {
    exclude: (rel) => EXCLUDED.some((re) => re.test(rel)),
  });
  const manifest = analyzeProject(files, {
    projectName: 'design-system',
    docsHref: componentDocsHref,
  });
  fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true });
  fs.writeFileSync(OUTPUT_PATH, `${JSON.stringify(manifest)}\n`, 'utf8');
  writeDemoAssets(manifest, files);
  return manifest;
}

function writeDemoAssets(manifest, files) {
  const sources = {};
  for (const file of files) {
    if (typeof file.content === 'string' && file.content.length <= MAX_DEMO_SOURCE_BYTES) {
      sources[file.path] = file.content;
    }
  }
  fs.mkdirSync(PUBLIC_DIR, { recursive: true });
  fs.writeFileSync(path.join(PUBLIC_DIR, 'demo.json'), JSON.stringify(manifest), 'utf8');
  fs.writeFileSync(path.join(PUBLIC_DIR, 'demo-sources.json'), JSON.stringify(sources), 'utf8');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const manifest = buildStructureManifest();
  console.log(
    `Generated structure manifest (${manifest.totalFiles} files, ${manifest.totalEdges} dependency edges) -> apps/reference/src/generated/structure.json`,
  );
}
