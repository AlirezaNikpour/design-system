import type { AtlasRole } from './roles';
import { parseUserRole } from './roles';
import { getAuthDatabase } from './database';

export type AdminUserRow = {
  id: string;
  name: string | null;
  email: string;
  role: AtlasRole;
  createdAt: string | null;
  lastActiveAt: string | null;
  banned: boolean;
  banReason: string | null;
  banExpires: string | null;
};

export type AdminUserList = {
  total: number;
  users: AdminUserRow[];
};

export function canModerateUser(actorId: string, targetId: string): boolean {
  return Boolean(actorId) && Boolean(targetId) && actorId !== targetId;
}

export function toIsoDate(value: unknown): string | null {
  if (value == null || value === '') return null;
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value.toISOString();
  if (typeof value === 'number' && Number.isFinite(value)) {
    const ms = value < 1e12 ? value * 1000 : value;
    const date = new Date(ms);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return null;
    const date = new Date(trimmed);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
  }
  return null;
}

function asBoolean(value: unknown): boolean {
  return value === true || value === 1 || value === '1' || value === 'true' || value === 't';
}

export function mapAdminUserRow(row: Record<string, unknown>): AdminUserRow {
  const email = typeof row.email === 'string' ? row.email : '';
  const name = typeof row.name === 'string' && row.name.trim() ? row.name : null;
  return {
    id: String(row.id ?? ''),
    name,
    email,
    role: parseUserRole(row.role),
    createdAt: toIsoDate(row.createdAt),
    lastActiveAt: toIsoDate(row.lastActiveAt),
    banned: asBoolean(row.banned),
    banReason: typeof row.banReason === 'string' && row.banReason.trim() ? row.banReason : null,
    banExpires: toIsoDate(row.banExpires),
  };
}

function isPostgres(): boolean {
  const url = process.env.DATABASE_URL?.trim() ?? '';
  return url.startsWith('postgres://') || url.startsWith('postgresql://');
}

async function queryRows(sql: string): Promise<Record<string, unknown>[]> {
  const db = getAuthDatabase() as {
    query?: (sql: string) => Promise<{ rows: Record<string, unknown>[] }>;
    prepare?: (sql: string) => { all: () => Record<string, unknown>[] };
  };
  if (isPostgres()) {
    if (!db.query) throw new Error('Postgres pool is not available');
    const result = await db.query(sql);
    return result.rows;
  }
  if (!db.prepare) throw new Error('SQLite database is not available');
  return db.prepare(sql).all();
}

const LIST_SQL = `
  SELECT
    u.id,
    u.name,
    u.email,
    u.role,
    u."createdAt" AS "createdAt",
    u.banned,
    u."banReason" AS "banReason",
    u."banExpires" AS "banExpires",
    (
      SELECT MAX(s."updatedAt")
      FROM session s
      WHERE s."userId" = u.id
    ) AS "lastActiveAt"
  FROM "user" u
  ORDER BY u."createdAt" DESC
`;

export async function listAdminUsers(): Promise<AdminUserList> {
  const rows = await queryRows(LIST_SQL);
  const users = rows.map((row) => mapAdminUserRow(row)).filter((row) => row.id);
  return { total: users.length, users };
}
