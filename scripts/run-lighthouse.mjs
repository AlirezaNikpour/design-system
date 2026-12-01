import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import lighthouse from 'lighthouse';
import { chromium } from '@playwright/test';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2',
};

/**
 * Per-route overrides of the global threshold. Atlas boots a WebGL scene and analysis
 * workers on load, so its performance floor is lower; every other category stays strict.
 */
const ROUTE_THRESHOLDS = {
  '/': { performance: 90 },
  '/structure': { performance: 90 },
};

function thresholdFor(route, metric, fallback) {
  return ROUTE_THRESHOLDS[route]?.[metric] ?? fallback;
}

function startStaticServer(distDir) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const reqPath = (req.url ?? '/').split('?')[0];
      let filePath = path.join(distDir, reqPath === '/' ? 'index.html' : reqPath);

      if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
        filePath = path.join(filePath, 'index.html');
      } else if (!fs.existsSync(filePath) && fs.existsSync(`${filePath}.html`)) {
        filePath = `${filePath}.html`;
      } else if (!fs.existsSync(filePath) && fs.existsSync(path.join(filePath, 'index.html'))) {
        filePath = path.join(filePath, 'index.html');
      }

      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not Found');
        return;
      }

      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] ?? 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });

    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (!addr || typeof addr === 'string') {
        reject(new Error('Failed to bind static server port.'));
        return;
      }
      resolve({ server, port: addr.port });
    });
  });
}

function parseArgs() {
  const args = process.argv.slice(2);
  let distDir = path.join(ROOT, 'apps', 'reference', 'dist');
  let routes = [
    '/',
    '/tokens',
    '/structure',
    '/stories/button',
    '/stories/hero',
    '/components/button',
  ];
  let threshold = 95;
  let reportOut = path.join(ROOT, 'test-results', 'lighthouse-report.json');

  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === '--dist' && args[i + 1]) {
      distDir = path.resolve(args[++i]);
    } else if (arg === '--routes' && args[i + 1]) {
      routes = args[++i].split(',').map((s) => s.trim());
    } else if (arg === '--threshold' && args[i + 1]) {
      threshold = Number(args[++i]);
    } else if (arg === '--out' && args[i + 1]) {
      reportOut = path.resolve(args[++i]);
    }
  }
  return { distDir, routes, threshold, reportOut };
}

const { distDir, routes, threshold, reportOut } = parseArgs();

if (!fs.existsSync(distDir)) {
  console.error(`Built dist directory not found: ${distDir}`);
  process.exit(1);
}

const { server, port } = await startStaticServer(distDir);
const debugPort = 9222 + Math.floor(Math.random() * 500);
const browser = await chromium.launch({
  headless: true,
  args: [`--remote-debugging-port=${debugPort}`, '--no-sandbox'],
});

const summary = {
  measuredAt: new Date().toISOString(),
  environment: {
    node: process.version,
    platform: process.platform,
    browserPath: chromium.executablePath(),
    formFactor: 'mobile',
    preset: 'lighthouse:default (simulated throttling)',
  },
  threshold,
  routeThresholds: ROUTE_THRESHOLDS,
  results: [],
};

let failed = false;

try {
  for (const route of routes) {
    const url = `http://127.0.0.1:${port}${route}`;
    const runnerResult = await lighthouse(url, {
      port: debugPort,
      output: 'json',
      logLevel: 'error',
      onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'],
    });

    if (!runnerResult?.lhr) {
      throw new Error(`Lighthouse returned empty LHR for ${url}`);
    }

    const cats = runnerResult.lhr.categories;
    const scores = {
      route,
      performance: Math.round((cats.performance?.score ?? 0) * 100),
      accessibility: Math.round((cats.accessibility?.score ?? 0) * 100),
      bestPractices: Math.round((cats['best-practices']?.score ?? 0) * 100),
      seo: Math.round((cats.seo?.score ?? 0) * 100),
    };

    summary.results.push(scores);

    for (const [metric, val] of Object.entries(scores)) {
      if (metric === 'route') continue;
      if (typeof val === 'number' && val < thresholdFor(route, metric, threshold)) {
        failed = true;
      }
    }
  }
} finally {
  await browser.close();
  server.close();
}

fs.mkdirSync(path.dirname(reportOut), { recursive: true });
fs.writeFileSync(reportOut, `${JSON.stringify(summary, null, 2)}\n`, 'utf8');

console.log(
  `\nLighthouse Measured Scores (threshold >= ${threshold}; overrides: ${JSON.stringify(ROUTE_THRESHOLDS)}):`,
);
console.table(summary.results);

if (failed) {
  console.error(`One or more Lighthouse metrics fell below ${threshold}. See ${reportOut}`);
  process.exit(1);
}
