import type { AccessGrantSummary, AtlasProjectSummary, ProjectAccess, SharedBy } from './types';
import { bindSql, getSql, type SqlHandle, type SqlRow } from './sql';

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS atlas_project (
    id TEXT PRIMARY KEY,
    owner_user_id TEXT NOT NULL,
    provider TEXT NOT NULL DEFAULT 'github',
    repo_owner TEXT NOT NULL,
    repo_name TEXT NOT NULL,
    full_name TEXT NOT NULL,
    default_branch TEXT,
    is_private INTEGER NOT NULL DEFAULT 0,
    description TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS atlas_project_owner_repo
    ON atlas_project (owner_user_id, provider, full_name)`,
  `CREATE TABLE IF NOT EXISTS atlas_access_grant (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    grantee_email TEXT NOT NULL,
    grantee_user_id TEXT,
    role TEXT NOT NULL DEFAULT 'view',
    created_by TEXT NOT NULL,
    created_at TEXT NOT NULL,
    revoked_at TEXT,
    FOREIGN KEY (project_id) REFERENCES atlas_project (id) ON DELETE CASCADE
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS atlas_grant_active_email
    ON atlas_access_grant (project_id, grantee_email)
    WHERE revoked_at IS NULL`,
  `CREATE INDEX IF NOT EXISTS atlas_grant_grantee_email ON atlas_access_grant (grantee_email)`,
  `CREATE INDEX IF NOT EXISTS atlas_grant_grantee_user ON atlas_access_grant (grantee_user_id)`,
];

const PROJECT_RETURNING = `
  id,
  owner_user_id AS "ownerUserId",
  repo_owner AS "repoOwner",
  repo_name AS "repoName",
  full_name AS "fullName",
  default_branch AS "defaultBranch",
  is_private AS "isPrivate",
  description,
  created_at AS "createdAt",
  updated_at AS "updatedAt"
`;

export type StoredProject = {
  id: string;
  ownerUserId: string;
  repoOwner: string;
  repoName: string;
  fullName: string;
  defaultBranch: string | null;
  private: boolean;
  description: string | null;
  createdAt: string;
  updatedAt: string;
};

export type StoredGrant = {
  id: string;
  projectId: string;
  granteeEmail: string;
  granteeUserId: string | null;
  role: 'view';
  createdBy: string;
  createdAt: string;
  revokedAt: string | null;
};

function text(row: SqlRow, key: string): string {
  const value = row[key];
  return typeof value === 'string' ? value : value == null ? '' : String(value);
}

function nullableText(row: SqlRow, key: string): string | null {
  const value = text(row, key);
  return value ? value : null;
}

function asBool(value: unknown): boolean {
  return value === true || value === 1 || value === '1' || value === 't' || value === 'true';
}

function isUniqueViolation(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const code = (error as { code?: string }).code;
  return code === '23505' || code === 'SQLITE_CONSTRAINT' || code === 'SQLITE_CONSTRAINT_UNIQUE';
}

function mapProject(row: SqlRow): StoredProject {
  return {
    id: text(row, 'id'),
    ownerUserId: text(row, 'ownerUserId'),
    repoOwner: text(row, 'repoOwner'),
    repoName: text(row, 'repoName'),
    fullName: text(row, 'fullName'),
    defaultBranch: nullableText(row, 'defaultBranch'),
    private: asBool(row.isPrivate),
    description: nullableText(row, 'description'),
    createdAt: text(row, 'createdAt'),
    updatedAt: text(row, 'updatedAt'),
  };
}

function mapGrant(row: SqlRow): StoredGrant {
  return {
    id: text(row, 'id'),
    projectId: text(row, 'projectId'),
    granteeEmail: text(row, 'granteeEmail'),
    granteeUserId: nullableText(row, 'granteeUserId'),
    role: 'view',
    createdBy: text(row, 'createdBy'),
    createdAt: text(row, 'createdAt'),
    revokedAt: nullableText(row, 'revokedAt'),
  };
}

export function toProjectSummary(
  project: StoredProject,
  access: ProjectAccess,
  sharedBy: SharedBy | null = null,
): AtlasProjectSummary {
  return {
    id: project.id,
    fullName: project.fullName,
    owner: project.repoOwner,
    name: project.repoName,
    defaultBranch: project.defaultBranch,
    private: project.private,
    description: project.description,
    updatedAt: project.updatedAt,
    access,
    sharedBy,
  };
}

export function toGrantSummary(grant: StoredGrant): AccessGrantSummary {
  return {
    id: grant.id,
    email: grant.granteeEmail,
    role: 'view',
    createdAt: grant.createdAt,
    pending: !grant.granteeUserId,
  };
}

export function createProjectStore(sql: SqlHandle) {
  return {
    async ensure() {
      for (const statement of SCHEMA) await sql.exec(statement);
    },

    async upsert(input: {
      id: string;
      ownerUserId: string;
      repoOwner: string;
      repoName: string;
      fullName: string;
      defaultBranch: string | null;
      private: boolean;
      description: string | null;
      now: string;
    }): Promise<StoredProject> {
      const rows = await sql.all(
        `INSERT INTO atlas_project (
          id, owner_user_id, provider, repo_owner, repo_name, full_name,
          default_branch, is_private, description, created_at, updated_at
        ) VALUES (?, ?, 'github', ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT (owner_user_id, provider, full_name) DO UPDATE SET
          repo_owner = excluded.repo_owner,
          repo_name = excluded.repo_name,
          default_branch = excluded.default_branch,
          is_private = excluded.is_private,
          description = excluded.description,
          updated_at = excluded.updated_at
        RETURNING ${PROJECT_RETURNING}`,
        [
          input.id,
          input.ownerUserId,
          input.repoOwner,
          input.repoName,
          input.fullName,
          input.defaultBranch,
          input.private ? 1 : 0,
          input.description,
          input.now,
          input.now,
        ],
      );
      const row = rows[0];
      if (!row) throw new Error('Could not save the project.');
      return mapProject(row);
    },

    async getById(id: string): Promise<StoredProject | null> {
      const rows = await sql.all(
        `SELECT ${PROJECT_RETURNING} FROM atlas_project WHERE id = ? LIMIT 1`,
        [id],
      );
      return rows[0] ? mapProject(rows[0]) : null;
    },

    async findUserIdByEmail(email: string): Promise<string | null> {
      const rows = await sql.all(`SELECT id FROM "user" WHERE lower(email) = ? LIMIT 1`, [email]);
      const id = rows[0] ? text(rows[0], 'id') : '';
      return id || null;
    },

    async linkGrants(userId: string, email: string) {
      await sql.all(
        `UPDATE atlas_access_grant
         SET grantee_user_id = ?
         WHERE revoked_at IS NULL AND grantee_user_id IS NULL AND grantee_email = ?`,
        [userId, email],
      );
    },

    async listForUser(
      userId: string,
      email: string,
    ): Promise<{
      mine: AtlasProjectSummary[];
      shared: AtlasProjectSummary[];
    }> {
      await this.linkGrants(userId, email);
      const mineRows = await sql.all(
        `SELECT ${PROJECT_RETURNING}
         FROM atlas_project
         WHERE owner_user_id = ?
         ORDER BY updated_at DESC`,
        [userId],
      );
      const sharedRows = await sql.all(
        `SELECT
           p.id AS id,
           p.owner_user_id AS "ownerUserId",
           p.repo_owner AS "repoOwner",
           p.repo_name AS "repoName",
           p.full_name AS "fullName",
           p.default_branch AS "defaultBranch",
           p.is_private AS "isPrivate",
           p.description AS description,
           p.created_at AS "createdAt",
           p.updated_at AS "updatedAt",
           u.email AS "ownerEmail",
           u.name AS "ownerName"
         FROM atlas_project p
         JOIN atlas_access_grant g ON g.project_id = p.id
         LEFT JOIN "user" u ON u.id = p.owner_user_id
         WHERE g.revoked_at IS NULL
           AND p.owner_user_id <> ?
           AND (g.grantee_user_id = ? OR g.grantee_email = ?)
         ORDER BY g.created_at DESC`,
        [userId, userId, email],
      );
      return {
        mine: mineRows.map((row) => toProjectSummary(mapProject(row), 'owner')),
        shared: sharedRows.map((row) => {
          const ownerEmail = nullableText(row, 'ownerEmail');
          const sharedBy: SharedBy | null = ownerEmail
            ? { email: ownerEmail, name: nullableText(row, 'ownerName') }
            : null;
          return toProjectSummary(mapProject(row), 'view', sharedBy);
        }),
      };
    },

    async getAccess(
      userId: string,
      email: string,
      projectId: string,
    ): Promise<{ project: StoredProject; access: ProjectAccess } | null> {
      const project = await this.getById(projectId);
      if (!project) return null;
      if (project.ownerUserId === userId) return { project, access: 'owner' };
      await this.linkGrants(userId, email);
      const rows = await sql.all(
        `SELECT
           id,
           project_id AS "projectId",
           grantee_email AS "granteeEmail",
           grantee_user_id AS "granteeUserId",
           role,
           created_by AS "createdBy",
           created_at AS "createdAt",
           revoked_at AS "revokedAt"
         FROM atlas_access_grant
         WHERE project_id = ?
           AND revoked_at IS NULL
           AND (grantee_user_id = ? OR grantee_email = ?)
         LIMIT 1`,
        [projectId, userId, email],
      );
      return rows[0] ? { project, access: 'view' } : null;
    },

    async listGrants(projectId: string): Promise<StoredGrant[]> {
      const rows = await sql.all(
        `SELECT
           id,
           project_id AS "projectId",
           grantee_email AS "granteeEmail",
           grantee_user_id AS "granteeUserId",
           role,
           created_by AS "createdBy",
           created_at AS "createdAt",
           revoked_at AS "revokedAt"
         FROM atlas_access_grant
         WHERE project_id = ? AND revoked_at IS NULL
         ORDER BY created_at ASC`,
        [projectId],
      );
      return rows.map(mapGrant);
    },

    async createGrant(input: {
      id: string;
      projectId: string;
      email: string;
      granteeUserId: string | null;
      createdBy: string;
      now: string;
    }): Promise<{ grant: StoredGrant; created: boolean }> {
      const existing = await sql.all(
        `SELECT
           id,
           project_id AS "projectId",
           grantee_email AS "granteeEmail",
           grantee_user_id AS "granteeUserId",
           role,
           created_by AS "createdBy",
           created_at AS "createdAt",
           revoked_at AS "revokedAt"
         FROM atlas_access_grant
         WHERE project_id = ? AND grantee_email = ? AND revoked_at IS NULL
         LIMIT 1`,
        [input.projectId, input.email],
      );
      if (existing[0]) return { grant: mapGrant(existing[0]), created: false };
      try {
        const rows = await sql.all(
          `INSERT INTO atlas_access_grant (
             id, project_id, grantee_email, grantee_user_id, role, created_by, created_at, revoked_at
           ) VALUES (?, ?, ?, ?, 'view', ?, ?, NULL)
           RETURNING
             id,
             project_id AS "projectId",
             grantee_email AS "granteeEmail",
             grantee_user_id AS "granteeUserId",
             role,
             created_by AS "createdBy",
             created_at AS "createdAt",
             revoked_at AS "revokedAt"`,
          [input.id, input.projectId, input.email, input.granteeUserId, input.createdBy, input.now],
        );
        const row = rows[0];
        if (!row) throw new Error('Could not save the access grant.');
        return { grant: mapGrant(row), created: true };
      } catch (error) {
        if (!isUniqueViolation(error)) throw error;
        const again = await sql.all(
          `SELECT
             id,
             project_id AS "projectId",
             grantee_email AS "granteeEmail",
             grantee_user_id AS "granteeUserId",
             role,
             created_by AS "createdBy",
             created_at AS "createdAt",
             revoked_at AS "revokedAt"
           FROM atlas_access_grant
           WHERE project_id = ? AND grantee_email = ? AND revoked_at IS NULL
           LIMIT 1`,
          [input.projectId, input.email],
        );
        if (!again[0]) throw error;
        return { grant: mapGrant(again[0]), created: false };
      }
    },

    async revokeGrant(projectId: string, grantId: string, now: string): Promise<boolean> {
      const rows = await sql.all(
        `UPDATE atlas_access_grant
         SET revoked_at = ?
         WHERE id = ? AND project_id = ? AND revoked_at IS NULL
         RETURNING id`,
        [now, grantId, projectId],
      );
      return rows.length > 0;
    },
  };
}

export type ProjectStore = ReturnType<typeof createProjectStore>;

let storePromise: Promise<ProjectStore> | null = null;

export function getProjectStore(): Promise<ProjectStore> {
  if (!storePromise) {
    storePromise = (async () => {
      try {
        const store = createProjectStore(getSql());
        await store.ensure();
        return store;
      } catch (error) {
        storePromise = null;
        throw error;
      }
    })();
  }
  return storePromise;
}

/** Test helper so unit tests can open an isolated database. */
export function projectStoreFor(db: unknown, isPostgres = false): ProjectStore {
  return createProjectStore(bindSql(db, isPostgres));
}
