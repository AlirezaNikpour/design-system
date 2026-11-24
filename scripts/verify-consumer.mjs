import { execFileSync, spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DESIGN_SYSTEM_ROOT = path.resolve(__dirname, '..');

function parseArgs() {
  const args = process.argv.slice(2);
  let starterDir = path.resolve(DESIGN_SYSTEM_ROOT, '..', 'project-starter');
  let skipBuild = false;
  let skipE2e = false;

  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === '--starter' && args[i + 1]) {
      starterDir = path.resolve(args[++i]);
    } else if (args[i] === '--skip-build') {
      skipBuild = true;
    } else if (args[i] === '--skip-e2e') {
      skipE2e = true;
    }
  }
  return { starterDir, skipBuild, skipE2e };
}

function runCommand(cmd, args, options = {}) {
  return new Promise((resolve, reject) => {
    const useWinCmd = process.platform === 'win32' && (cmd === 'pnpm' || cmd === 'npx');
    const actualCmd = useWinCmd ? 'cmd.exe' : cmd;
    const actualArgs = useWinCmd ? ['/d', '/c', cmd, ...args] : args;

    const child = spawn(actualCmd, actualArgs, {
      stdio: 'inherit',
      ...options,
    });

    child.on('error', reject);
    child.on('close', (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`Command "${cmd} ${args.join(' ')}" exited with code ${code ?? 'null'}`));
      }
    });
  });
}

function runCommandCapture(cmd, args, options = {}) {
  return new Promise((resolve, reject) => {
    const useWinCmd = process.platform === 'win32' && (cmd === 'pnpm' || cmd === 'npx');
    const actualCmd = useWinCmd ? 'cmd.exe' : cmd;
    const actualArgs = useWinCmd ? ['/d', '/c', cmd, ...args] : args;

    const child = spawn(actualCmd, actualArgs, {
      stdio: ['ignore', 'pipe', 'pipe'],
      ...options,
    });

    let stdout = '';
    let stderr = '';
    child.stdout?.on('data', (chunk) => {
      stdout += String(chunk);
    });
    child.stderr?.on('data', (chunk) => {
      stderr += String(chunk);
    });

    child.on('error', reject);
    child.on('close', (code) => {
      if (code === 0) {
        resolve({ stdout, stderr });
      } else {
        const err = new Error(
          `Command "${cmd} ${args.join(' ')}" exited with code ${code ?? 'null'}`,
        );
        err.stdout = stdout;
        err.stderr = stderr;
        reject(err);
      }
    });
  });
}

const PACKAGES = [
  {
    name: '@agency/tokens',
    shortName: 'tokens',
    dir: path.join(DESIGN_SYSTEM_ROOT, 'packages', 'tokens'),
  },
  {
    name: '@agency/content',
    shortName: 'content',
    dir: path.join(DESIGN_SYSTEM_ROOT, 'packages', 'content'),
  },
  {
    name: '@agency/components',
    shortName: 'components',
    dir: path.join(DESIGN_SYSTEM_ROOT, 'packages', 'components'),
  },
];

const { starterDir, skipBuild, skipE2e } = parseArgs();

if (!fs.existsSync(starterDir)) {
  console.error(`Consumer starter directory not found: ${starterDir}`);
  process.exit(1);
}

if (!skipBuild) {
  console.log('Building @agency/* packages before packing...');
  await runCommand('pnpm', ['build:packages'], { cwd: DESIGN_SYSTEM_ROOT });
}

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agency-consumer-verify-'));
const tarballsDir = path.join(tmpDir, 'tarballs');
fs.mkdirSync(tarballsDir, { recursive: true });

let registryServer;

try {
  const artifacts = new Map();

  for (const pkg of PACKAGES) {
    await runCommand('pnpm', ['pack', '--pack-destination', tarballsDir], {
      cwd: pkg.dir,
      stdio: 'pipe',
    });

    const tgzName = fs
      .readdirSync(tarballsDir)
      .find((file) => file.endsWith('.tgz') && file.includes(`agency-${pkg.shortName}-`));

    if (!tgzName) {
      throw new Error(`Tarball not produced for ${pkg.name}`);
    }

    const tgzPath = path.join(tarballsDir, tgzName);
    const tgzBytes = fs.readFileSync(tgzPath);
    const pkgJsonRaw = execFileSync('tar', ['-xOf', tgzPath, 'package/package.json'], {
      encoding: 'utf8',
    });
    const pkgJson = JSON.parse(pkgJsonRaw);
    const shasum = crypto.createHash('sha1').update(tgzBytes).digest('hex');
    const integrity = `sha512-${crypto.createHash('sha512').update(tgzBytes).digest('base64')}`;

    artifacts.set(pkg.name, {
      name: pkg.name,
      shortName: pkg.shortName,
      version: pkgJson.version,
      pkgJson,
      tgzName: `${pkg.shortName}-${pkgJson.version}.tgz`,
      tgzBytes,
      shasum,
      integrity,
    });
  }

  let serverPort = 0;

  const port = await new Promise((resolve, reject) => {
    registryServer = http.createServer((req, res) => {
      const reqPath = decodeURIComponent((req.url ?? '/').split('?')[0]);

      for (const item of artifacts.values()) {
        const metaPath = `/${item.name}`;
        const tgzPath = `/${item.name}/-/${item.tgzName}`;

        if (reqPath === metaPath) {
          const baseUrl = `http://127.0.0.1:${serverPort}`;
          const versionRecord = {
            ...item.pkgJson,
            dist: {
              tarball: `${baseUrl}${tgzPath}`,
              shasum: item.shasum,
              integrity: item.integrity,
            },
          };

          const packument = {
            _id: item.name,
            name: item.name,
            'dist-tags': {
              latest: item.version,
            },
            versions: {
              [item.version]: versionRecord,
            },
          };

          res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify(packument));
          return;
        }

        if (reqPath === tgzPath) {
          res.writeHead(200, {
            'Content-Type': 'application/octet-stream',
            'Content-Length': item.tgzBytes.length,
          });
          res.end(item.tgzBytes);
          return;
        }
      }

      res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: 'Not found' }));
    });

    registryServer.on('error', reject);
    registryServer.listen(0, '127.0.0.1', () => {
      const addr = registryServer.address();
      if (!addr || typeof addr === 'string') {
        reject(new Error('Failed to bind ephemeral registry port.'));
        return;
      }
      serverPort = addr.port;
      resolve(addr.port);
    });
  });

  const registryUrl = `http://127.0.0.1:${port}/`;
  const consumerEnv = {
    ...process.env,
    'npm_config_@agency:registry': registryUrl,
    npm_config_registry: 'https://registry.npmjs.org/',
  };

  console.log(`\nServing packed @agency/* tarballs via ephemeral registry at ${registryUrl}`);
  console.log(`Installing clean dependencies into ${starterDir}...`);
  await runCommand('pnpm', ['install', '--no-frozen-lockfile', '--prefer-offline'], {
    cwd: starterDir,
    env: consumerEnv,
  });

  console.log('Testing pnpm update @agency/tokens @agency/content @agency/components...');
  await runCommand('pnpm', ['update', '@agency/tokens', '@agency/content', '@agency/components'], {
    cwd: starterDir,
    env: consumerEnv,
  });

  const lockfilePath = path.join(starterDir, 'pnpm-lock.yaml');
  if (fs.existsSync(lockfilePath)) {
    const lockText = fs.readFileSync(lockfilePath, 'utf8');
    if (lockText.includes('127.0.0.1')) {
      console.warn(
        'Warning: generated pnpm-lock.yaml references 127.0.0.1 (tarball metadata); inspecting.',
      );
    } else {
      console.log('Verified pnpm-lock.yaml is clean (no localhost URLs embedded).');
    }
  }

  console.log('\nRunning project-starter typecheck (astro sync && astro check)...');
  await runCommand('pnpm', ['typecheck'], { cwd: starterDir });

  console.log('\nRunning project-starter ESLint checks (including import boundary)...');
  await runCommand('pnpm', ['lint'], { cwd: starterDir });

  console.log('\nVerifying negative ESLint astro:content boundary check...');
  const boundaryProbe = path.join(starterDir, 'src', 'pages', '__boundary-probe.ts');
  fs.writeFileSync(
    boundaryProbe,
    "import { getCollection } from 'astro:content';\nexport const probe = getCollection;\n",
    'utf8',
  );
  try {
    let failedAsExpected = false;
    try {
      await runCommandCapture('pnpm', ['exec', 'eslint', 'src/pages/__boundary-probe.ts'], {
        cwd: starterDir,
      });
    } catch (err) {
      failedAsExpected = true;
      const out = `${err.stdout ?? ''}${err.stderr ?? ''}`;
      if (!out.includes('astro:content')) {
        throw new Error(`ESLint rejected probe file for unexpected reason:\n${out}`, {
          cause: err,
        });
      }
      console.log(
        'Negative ESLint boundary check passed (astro:content import rejected outside src/lib/content.ts).',
      );
    }
    if (!failedAsExpected) {
      throw new Error('ESLint failed to reject forbidden astro:content import in src/pages.');
    }
  } finally {
    if (fs.existsSync(boundaryProbe)) {
      fs.unlinkSync(boundaryProbe);
    }
  }

  console.log('\nBuilding project-starter static output...');
  await runCommand('pnpm', ['build'], { cwd: starterDir });

  const expectedOutputs = [
    'dist/index.html',
    'dist/about/index.html',
    'dist/blog/index.html',
    'dist/blog/design-tokens-in-practice/index.html',
    'dist/blog/swapping-markdown-for-headless-cms/index.html',
    'dist/sitemap-index.xml',
    'dist/robots.txt',
  ];

  for (const rel of expectedOutputs) {
    const abs = path.join(starterDir, rel);
    if (!fs.existsSync(abs)) {
      throw new Error(`Expected built starter artifact missing: ${rel}`);
    }
  }

  if (!skipE2e) {
    console.log('\nVerifying built starter routes with Playwright + axe-core...');
    const { chromium } = await import('@playwright/test');
    const { default: AxeBuilder } = await import('@axe-core/playwright');

    const distDir = path.join(starterDir, 'dist');
    const mime = {
      '.html': 'text/html; charset=utf-8',
      '.css': 'text/css; charset=utf-8',
      '.js': 'application/javascript; charset=utf-8',
      '.svg': 'image/svg+xml',
      '.xml': 'application/xml; charset=utf-8',
      '.txt': 'text/plain; charset=utf-8',
    };

    const distServer = http.createServer((req, res) => {
      const reqPath = (req.url ?? '/').split('?')[0];
      let fp = path.join(distDir, reqPath === '/' ? 'index.html' : reqPath);
      if (fs.existsSync(fp) && fs.statSync(fp).isDirectory()) {
        fp = path.join(fp, 'index.html');
      }
      if (!fs.existsSync(fp) || fs.statSync(fp).isDirectory()) {
        res.writeHead(404);
        res.end('Not Found');
        return;
      }
      res.writeHead(200, {
        'Content-Type': mime[path.extname(fp)] ?? 'application/octet-stream',
      });
      fs.createReadStream(fp).pipe(res);
    });

    await new Promise((resolve) => distServer.listen(0, '127.0.0.1', resolve));
    const distPort = distServer.address().port;
    const browser = await chromium.launch({ headless: true });
    const context = await browser.newContext();

    try {
      const starterRoutes = [
        '/',
        '/about',
        '/blog',
        '/blog/design-tokens-in-practice',
        '/blog/swapping-markdown-for-headless-cms',
      ];
      for (const route of starterRoutes) {
        const page = await context.newPage();
        const errors = [];
        page.on('console', (msg) => {
          if (msg.type() === 'error') errors.push(msg.text());
        });
        page.on('pageerror', (err) => errors.push(String(err)));
        page.on('response', (res) => {
          if (res.status() >= 400) errors.push(`${res.status()} ${res.url()}`);
        });

        await page.goto(`http://127.0.0.1:${distPort}${route}`, { waitUntil: 'networkidle' });
        const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();

        if (axe.violations.length > 0 || errors.length > 0) {
          throw new Error(
            `Starter route ${route} failed checks: ${JSON.stringify({
              violations: axe.violations.map((v) => v.id),
              errors,
            })}`,
          );
        }
        await page.close();
      }
      console.log('Starter Playwright + axe-core verification passed (0 violations, 0 errors).');
    } finally {
      await context.close();
      await browser.close();
      distServer.close();
    }
  }

  console.log('\nAll consumer verification checks passed cleanly!');
} finally {
  if (registryServer) {
    registryServer.close();
  }
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
