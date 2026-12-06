import Database from 'better-sqlite3';
import { describe, expect, it } from 'vitest';
import { projectStoreFor, toGrantSummary } from './projects-db';

function openStore() {
  const db = new Database(':memory:');
  db.pragma('foreign_keys = ON');
  db.exec(`CREATE TABLE "user" (id TEXT PRIMARY KEY, name TEXT, email TEXT)`);
  db.prepare(`INSERT INTO "user" (id, name, email) VALUES (?, ?, ?)`).run(
    'owner',
    'Ada',
    'Ada@Example.com',
  );
  db.prepare(`INSERT INTO "user" (id, name, email) VALUES (?, ?, ?)`).run(
    'guest',
    'Grace',
    'grace@example.com',
  );
  return projectStoreFor(db);
}

const base = {
  ownerUserId: 'owner',
  repoOwner: 'acme',
  repoName: 'app',
  fullName: 'acme/app',
  defaultBranch: 'main',
  private: true,
  description: 'Map me',
  now: '2026-06-01T00:00:00.000Z',
};

describe('project access grants', () => {
  it('saves a repository once, grants view access, and revokes it', async () => {
    const store = openStore();
    await store.ensure();
    const created = await store.upsert({ ...base, id: crypto.randomUUID() });
    const updated = await store.upsert({
      ...base,
      id: crypto.randomUUID(),
      defaultBranch: 'dev',
      now: '2026-06-02T00:00:00.000Z',
    });
    expect(updated.id).toBe(created.id);
    expect(updated.defaultBranch).toBe('dev');

    const ownerList = await store.listForUser('owner', 'ada@example.com');
    expect(ownerList.mine.map((project) => project.fullName)).toEqual(['acme/app']);
    expect(ownerList.shared).toEqual([]);
    expect((await store.getAccess('owner', 'ada@example.com', created.id))?.access).toBe('owner');

    const grant = await store.createGrant({
      id: crypto.randomUUID(),
      projectId: created.id,
      email: 'grace@example.com',
      granteeUserId: null,
      createdBy: 'owner',
      now: '2026-06-02T00:00:00.000Z',
    });
    expect(grant.created).toBe(true);
    expect(toGrantSummary(grant.grant).pending).toBe(true);

    const again = await store.createGrant({
      id: crypto.randomUUID(),
      projectId: created.id,
      email: 'grace@example.com',
      granteeUserId: 'guest',
      createdBy: 'owner',
      now: '2026-06-03T00:00:00.000Z',
    });
    expect(again.created).toBe(false);
    expect(again.grant.id).toBe(grant.grant.id);

    const shared = await store.listForUser('guest', 'grace@example.com');
    expect(shared.shared).toHaveLength(1);
    expect(shared.shared[0]).toMatchObject({
      fullName: 'acme/app',
      access: 'view',
      sharedBy: { email: 'Ada@Example.com', name: 'Ada' },
    });
    expect(toGrantSummary((await store.listGrants(created.id))[0]!).pending).toBe(false);
    expect((await store.getAccess('guest', 'grace@example.com', created.id))?.access).toBe('view');
    expect(await store.getAccess('stranger', 'stranger@example.com', created.id)).toBeNull();

    expect(await store.revokeGrant(created.id, grant.grant.id, '2026-06-04T00:00:00.000Z')).toBe(
      true,
    );
    expect(await store.getAccess('guest', 'grace@example.com', created.id)).toBeNull();
    expect(await store.revokeGrant(created.id, grant.grant.id, '2026-06-04T00:00:00.000Z')).toBe(
      false,
    );

    const regranted = await store.createGrant({
      id: crypto.randomUUID(),
      projectId: created.id,
      email: 'grace@example.com',
      granteeUserId: 'guest',
      createdBy: 'owner',
      now: '2026-06-05T00:00:00.000Z',
    });
    expect(regranted.created).toBe(true);
    expect((await store.getAccess('guest', 'grace@example.com', created.id))?.access).toBe('view');
  });
});
