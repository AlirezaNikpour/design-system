import fs from 'node:fs';
import path from 'node:path';
import { isBinaryPath, isIgnoredPath, MAX_TEXT_BYTES } from '../../packages/atlas/src/index.ts';

/**
 * Reads a project folder from disk into Atlas input files.
 * @param {string} root Absolute project root.
 * @param {{ exclude?: (relPath: string) => boolean }} [options]
 * @returns {import('../../packages/atlas/src/index.ts').AtlasInputFile[]}
 */
export function readProjectFiles(root, options = {}) {
  const files = [];
  const exclude = options.exclude ?? (() => false);

  function walk(dirAbs) {
    const entries = fs
      .readdirSync(dirAbs, { withFileTypes: true })
      .sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      const abs = path.join(dirAbs, entry.name);
      const rel = path.relative(root, abs).split(path.sep).join('/');
      if (isIgnoredPath(rel) || exclude(rel)) continue;
      if (entry.isDirectory()) {
        walk(abs);
      } else if (entry.isFile()) {
        const size = fs.statSync(abs).size;
        const readable = !isBinaryPath(rel) && size <= MAX_TEXT_BYTES;
        files.push({ path: rel, size, content: readable ? fs.readFileSync(abs, 'utf8') : null });
      }
    }
  }

  walk(root);
  return files;
}
