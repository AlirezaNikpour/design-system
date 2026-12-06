import { getAuthDatabase } from '../auth/database';

export type SqlRow = Record<string, unknown>;

type SqliteStatement = {
  all: (...params: unknown[]) => SqlRow[];
  run: (...params: unknown[]) => { changes?: number };
};

type SqliteDb = {
  exec: (sql: string) => void;
  prepare: (sql: string) => SqliteStatement;
};

type PgDb = {
  query: (sql: string, params?: unknown[]) => Promise<{ rows: SqlRow[] }>;
};

export type SqlHandle = {
  isPostgres: boolean;
  all: (sql: string, params?: unknown[]) => Promise<SqlRow[]>;
  exec: (sql: string) => Promise<void>;
};

export function isPostgresUrl(url = process.env.DATABASE_URL?.trim() ?? ''): boolean {
  return url.startsWith('postgres://') || url.startsWith('postgresql://');
}

function toPg(sql: string): string {
  let index = 0;
  return sql.replace(/\?/g, () => {
    index += 1;
    return `$${index}`;
  });
}

function returnsRows(sql: string): boolean {
  const trimmed = sql.trimStart().toUpperCase();
  return trimmed.startsWith('SELECT') || /\bRETURNING\b/.test(trimmed);
}

export function bindSql(db: unknown, isPostgres = isPostgresUrl()): SqlHandle {
  const sqlite = db as SqliteDb;
  const pg = db as PgDb;
  return {
    isPostgres,
    async exec(sql: string) {
      if (isPostgres) {
        await pg.query(sql);
        return;
      }
      sqlite.exec(sql);
    },
    async all(sql: string, params = []) {
      const text = isPostgres ? toPg(sql) : sql;
      if (isPostgres) {
        const result = await pg.query(text, params);
        return result.rows;
      }
      const stmt = sqlite.prepare(text);
      if (returnsRows(text)) return params.length ? stmt.all(...params) : stmt.all();
      if (params.length) stmt.run(...params);
      else stmt.run();
      return [];
    },
  };
}

let cached: SqlHandle | null = null;

export function getSql(): SqlHandle {
  if (!cached) cached = bindSql(getAuthDatabase());
  return cached;
}
