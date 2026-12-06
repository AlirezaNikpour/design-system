#!/usr/bin/env node
/**
 * Analyzes any local project folder with @agency/atlas and prints a summary.
 *   pnpm atlas:scan <folder> [--out manifest.json] [--json]
 */
import fs from 'node:fs';
import path from 'node:path';
import { analyzeProject } from '../packages/atlas/src/index.ts';
import { readProjectFiles } from './lib/read-project.mjs';

const args = process.argv.slice(2);
const target = args.find((a) => !a.startsWith('--'));
const outIdx = args.indexOf('--out');
const outPath = outIdx !== -1 ? args[outIdx + 1] : null;

if (!target) {
  console.error('Usage: pnpm atlas:scan <folder> [--out manifest.json] [--json]');
  process.exit(1);
}

const root = path.resolve(target);
if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) {
  console.error(`Not a folder: ${root}`);
  process.exit(1);
}

const started = performance.now();
const files = readProjectFiles(root);
const manifest = analyzeProject(files, { projectName: path.basename(root) });
const elapsed = Math.round(performance.now() - started);

if (outPath) {
  fs.writeFileSync(path.resolve(outPath), `${JSON.stringify(manifest)}\n`, 'utf8');
}

if (args.includes('--json')) {
  console.log(JSON.stringify(manifest, null, 2));
  process.exit(0);
}

const routes = manifest.files.filter((f) => f.role === 'route' || f.role === 'api');
const importEdges = manifest.edges.filter((e) => e.kind === 'import').length;
console.log(`\n${manifest.story.headline}  (${manifest.projectName})`);
console.log(manifest.story.summary);
console.log(
  `\nFiles: ${manifest.totalFiles}   Edges: ${manifest.totalEdges} (${importEdges} imports)   Lines: ${manifest.totalLines}   Skipped: ${manifest.skippedCount}   ${elapsed} ms`,
);
console.log(`Stack: ${manifest.stack.map((s) => s.name).join(', ') || '(none detected)'}`);
if (manifest.deployment?.targets?.length) {
  console.log(`\nDeployment: ${manifest.deployment.plan}`);
  for (const target of manifest.deployment.targets) {
    console.log(`  - ${target.name} (${target.kind}): ${target.summary}`);
    for (const file of target.files) console.log(`      ${file}`);
  }
}
console.log(`Roles: ${manifest.roles.map((r) => `${r.label} ${r.count}`).join(' · ')}`);
console.log(
  `\nFlow (${manifest.flow.source}${manifest.flow.sourcePath ? `: ${manifest.flow.sourcePath}` : ''}):\n  ${manifest.flow.chain}`,
);
for (const stage of manifest.flow.stages)
  console.log(`  - ${stage.label}: ${stage.files.length} files`);
console.log(`\nRoutes (${routes.length}):`);
for (const r of routes.slice(0, 40)) console.log(`  ${r.route ?? '?'}  <-  ${r.path}`);
console.log('\nHotspots:');
for (const h of manifest.metrics.hotspots.slice(0, 8))
  console.log(`  ${h.dependents.toString().padStart(3)}  ${h.path}`);
console.log(
  `\nOrphans: ${manifest.metrics.orphans.length}   Cycles: ${manifest.metrics.cycles.length}`,
);
console.log('\nStart here:');
for (const s of manifest.story.startHere) console.log(`  ${s.path} — ${s.reason}`);
if (outPath) console.log(`\nManifest written to ${path.resolve(outPath)}`);
