import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const PACKAGES = [
  {
    name: '@agency/content',
    dir: path.join(ROOT, 'packages', 'content'),
    requiredFiles: [
      'package/package.json',
      'package/README.md',
      'package/dist/index.js',
      'package/dist/index.d.ts',
    ],
  },
];

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agency-pack-check-'));

try {
  for (const pkg of PACKAGES) {
    if (process.platform === 'win32') {
      execFileSync('cmd.exe', ['/d', '/c', 'pnpm', 'pack', '--pack-destination', tmpDir], {
        cwd: pkg.dir,
        stdio: 'pipe',
      });
    } else {
      execFileSync('pnpm', ['pack', '--pack-destination', tmpDir], {
        cwd: pkg.dir,
        stdio: 'pipe',
      });
    }

    const tgzName = fs
      .readdirSync(tmpDir)
      .find((f) => f.endsWith('.tgz') && f.includes(pkg.name.replace('@', '').replace('/', '-')));

    if (!tgzName) {
      throw new Error(`Tarball not generated for ${pkg.name}`);
    }

    const tgzPath = path.join(tmpDir, tgzName);
    const listing = execFileSync('tar', ['-tf', tgzPath], { encoding: 'utf8' })
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);

    for (const required of pkg.requiredFiles) {
      if (!listing.includes(required)) {
        throw new Error(`${pkg.name} tarball missing required file "${required}"`);
      }
    }

    const forbidden = listing.filter(
      (entry) =>
        entry.endsWith('.test.ts') ||
        entry.endsWith('.story.ts') ||
        entry.includes('node_modules/') ||
        entry.includes('/.astro/'),
    );

    if (forbidden.length > 0) {
      throw new Error(`${pkg.name} tarball leaked development files: ${forbidden.join(', ')}`);
    }

    console.log(`Validated ${pkg.name} archive (${listing.length} files, 0 dev leaks).`);
  }
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
