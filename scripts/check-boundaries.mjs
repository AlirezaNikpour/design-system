import fs from 'node:fs';
import path from 'node:path';

/**
 * Complementary boundary checker for `.astro` files, since dependency-cruiser
 * does not natively inspect Astro template frontmatter imports.
 */
const ROOT = process.cwd();
const COMPONENTS_SRC = path.join(ROOT, 'packages', 'components', 'src');
const PACKAGES_DIR = path.join(ROOT, 'packages');

const violations = [];

function walk(dir) {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name === '.astro') {
      continue;
    }
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory() && entry.name === 'fixtures' && path.basename(dir) === 'test') continue;
    if (entry.isDirectory()) {
      results.push(...walk(fullPath));
    } else if (/\.(astro|ts|tsx|mjs|js)$/.test(entry.name)) {
      results.push(fullPath);
    }
  }
  return results;
}

function extractImports(filePath) {
  const raw = fs.readFileSync(filePath, 'utf8');
  let code = raw;
  if (filePath.endsWith('.astro')) {
    const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/);
    code = match ? match[1] : '';
  }
  const imports = [];
  const importRe = /(?:import|export)\s+(?:[^'"]*?\s+from\s+)?['"]([^'"]+)['"]/g;
  for (const m of code.matchAll(importRe)) {
    imports.push(m[1]);
  }
  return imports;
}

for (const filePath of walk(PACKAGES_DIR)) {
  const rel = path.relative(ROOT, filePath).replace(/\\/g, '/');
  const imports = extractImports(filePath);

  for (const spec of imports) {
    if (spec === 'astro:content') {
      violations.push(`${rel}: forbidden import "astro:content" inside shared packages`);
    }

    if (spec.startsWith('@agency/components/') || spec.startsWith('@agency/content/')) {
      violations.push(`${rel}: deep package import "${spec}" is forbidden`);
    }

    if (filePath.startsWith(COMPONENTS_SRC) && spec.startsWith('.')) {
      const resolved = path.resolve(path.dirname(filePath), spec).replace(/\\/g, '/');
      const relComp = path.relative(COMPONENTS_SRC, resolved).replace(/\\/g, '/');

      if (rel.startsWith('packages/components/src/ui/')) {
        if (relComp.startsWith('blocks/') || relComp.startsWith('sections/')) {
          violations.push(`${rel}: ui layer cannot depend on "${spec}"`);
        }
      } else if (rel.startsWith('packages/components/src/blocks/')) {
        if (relComp.startsWith('sections/')) {
          violations.push(`${rel}: blocks layer cannot depend on "${spec}"`);
        }
      }
    }
  }
}

if (violations.length > 0) {
  console.error('Architectural boundary violations detected:');
  for (const v of violations) {
    console.error(`  - ${v}`);
  }
  process.exit(1);
}

console.log('Architectural boundary checks passed (packages & Astro layers).');
