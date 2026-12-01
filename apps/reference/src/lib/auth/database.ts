import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { BetterAuthOptions } from 'better-auth';
import Database from 'better-sqlite3';

type AuthDatabase = NonNullable<BetterAuthOptions['database']>;

const nodeRequire = createRequire(import.meta.url);

let cached: AuthDatabase | null = null;

function resolveSqlitePath(): string {
  const raw = process.env.DATABASE_URL?.trim();
  if (raw?.startsWith('file:')) return raw.slice(5);
  return path.join(
    path.dirname(fileURLToPath(import.meta.url)),
    '..',
    '..',
    '..',
    'data',
    'auth.sqlite',
  );
}

function openPostgres(connectionString: string): AuthDatabase {
  const { Pool } = nodeRequire('pg') as typeof import('pg');
  const useSsl =
    process.env.DATABASE_SSL === '1' || connectionString.includes('sslmode=require');
  return new Pool({
    connectionString,
    ssl: useSsl
      ? { rejectUnauthorized: process.env.DATABASE_SSL_REJECT_UNAUTHORIZED !== '0' }
      : undefined,
    max: Number(process.env.DATABASE_POOL_SIZE ?? 8),
  });
}

export function getAuthDatabase(): AuthDatabase {
  if (cached) return cached;

  const url = process.env.DATABASE_URL?.trim();
  if (url && (url.startsWith('postgres://') || url.startsWith('postgresql://'))) {
    cached = openPostgres(url);
    return cached;
  }

  const file = resolveSqlitePath();
  mkdirSync(path.dirname(file), { recursive: true });
  const sqlite = new Database(file);
  sqlite.pragma('journal_mode = WAL');
  sqlite.pragma('foreign_keys = ON');
  cached = sqlite;
  return cached;
}