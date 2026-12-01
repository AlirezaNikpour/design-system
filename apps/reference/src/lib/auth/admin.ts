import { resolveAuthConfig } from './config';
import { getAuthDatabase } from './database';
import {
  effectiveRole,
  shouldPromoteStoredRole,
  type AtlasRole,
} from './roles';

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
    role: effectiveRole({ email, role: row.role }, resolveAuthConfig().adminEmails),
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

type AuthDb = {
  query?: (sql: string, params?: unknown[]) => Promise<{ rows: Record<string, unknown>[]; rowCount?: number }>;
  prepare?: (sql: string) => {
    all: (...params: unknown[]) => Record<string, unknown>[];
    run: (...params: unknown[]) => { changes?: number };
  };
};

function getDb(): AuthDb {
  return getAuthDatabase() as AuthDb;
}

async function queryRows(sql: string, params: unknown[] = []): Promise<Record<string, unknown>[]> {
  const db = getDb();
  if (isPostgres()) {
    if (!db.query) throw new Error('Postgres pool is not available');
    const result = await db.query(sql, params);
    return result.rows;
  }
  if (!db.prepare) throw new Error('SQLite database is not available');
  return params.length ? db.prepare(sql).all(...params) : db.prepare(sql).all();
}

async function execute(sql: string, params: unknown[]): Promise<number> {
  const db = getDb();
  if (isPostgres()) {
    if (!db.query) throw new Error('Postgres pool is not available');
    const result = await db.query(sql, params);
    return result.rowCount ?? 0;
  }
  if (!db.prepare) throw new Error('SQLite database is not available');
  const info = db.prepare(sql).run(...params);
  return info.changes ?? 0;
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

/** If the email is in BETTER_AUTH_ADMIN_EMAILS but the stored role is not admin, persist it. */
export async function promoteStoredAdminRole(user: {
  id: string;
  email?: string | null;
  role?: unknown;
}): Promise<AtlasRole> {
  const adminEmails = resolveAuthConfig().adminEmails;
  const role = effectiveRole(user, adminEmails);
  if (!user.id || !shouldPromoteStoredRole(user, adminEmails)) return role;
  const sql = isPostgres()
    ? `UPDATE "user" SET role = 'admin' WHERE id = $1 AND (role IS DISTINCT FROM 'admin')`
    : `UPDATE "user" SET role = 'admin' WHERE id = ? AND (role IS NULL OR role <> 'admin')`;
  await execute(sql, [user.id]);
  return 'admin';
}

export async function promoteAdminRoleByUserId(userId: string): Promise<void> {
  if (!userId) return;
  const sql = isPostgres()
    ? `SELECT id, email, role FROM "user" WHERE id = $1 LIMIT 1`
    : `SELECT id, email, role FROM "user" WHERE id = ? LIMIT 1`;
  const rows = await queryRows(sql, [userId]);
  const row = rows[0];
  if (!row) return;
  const email = typeof row.email === 'string' ? row.email : undefined;
  await promoteStoredAdminRole({ id: String(row.id ?? userId), email, role: row.role });
}
