import { execSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadAppDotenv } from './load-dotenv.mjs';

const root = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.join(root, '..');

loadAppDotenv();
process.env.BETTER_AUTH_SECRET ||= 'dev-only-insecure-secret-min-32-chars!!';
process.env.BETTER_AUTH_URL ||= 'http://127.0.0.1:4321';

execSync('pnpm exec better-auth migrate --config ./src/lib/auth/cli-export.ts --yes', {
  cwd: appRoot,
  stdio: 'inherit',
  env: process.env,
});