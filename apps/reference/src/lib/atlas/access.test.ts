import { describe, expect, it } from 'vitest';
import {
  decideProjectAccess,
  grantRecipientError,
  isProjectId,
  normalizeGrantEmail,
  parseGrantRequest,
  parseRepoCoordinates,
  scopeGrantsRepos,
  tokenNeedsRefresh,
} from './access';

describe('grant emails', () => {
  it('normalizes a recipient and rejects the owner inviting themselves', () => {
    expect(normalizeGrantEmail('  Ada@Example.com ')).toBe('ada@example.com');
    expect(normalizeGrantEmail('not-an-email')).toBeNull();
    expect(parseGrantRequest({ email: 'Teammate@Example.com' })).toEqual({
      email: 'teammate@example.com',
    });
    expect(grantRecipientError('Ada@Example.com', 'ada@example.com')).toMatch(
      /already have access/i,
    );
    expect(grantRecipientError('ada@example.com', 'teammate@example.com')).toBeNull();
  });
});

describe('repository coordinates', () => {
  it('accepts GitHub owner and name and rejects path tricks', () => {
    expect(parseRepoCoordinates({ owner: 'acme', name: 'app' })).toEqual({
      owner: 'acme',
      name: 'app',
    });
    expect(parseRepoCoordinates({ owner: 'acme', name: '../app' })).toBeNull();
    expect(parseRepoCoordinates({ owner: 'acme/app', name: 'app' })).toBeNull();
    expect(isProjectId('00000000-0000-4000-8000-000000000001')).toBe(true);
    expect(isProjectId('not-an-id')).toBe(false);
  });
});

describe('repo scope', () => {
  it('treats only the repo scope as private-repository access', () => {
    expect(scopeGrantsRepos('read:user, repo, user:email')).toBe(true);
    expect(scopeGrantsRepos('read:user user:email')).toBe(false);
    expect(scopeGrantsRepos('public_repo')).toBe(false);
    expect(scopeGrantsRepos(null)).toBe(false);
  });
});

describe('decideProjectAccess', () => {
  const grant = {
    granteeUserId: 'user-2',
    granteeEmail: 'grace@example.com',
    revokedAt: null,
  };

  it('lets the owner and an active grantee through', () => {
    expect(
      decideProjectAccess({
        userId: 'owner',
        email: 'ada@example.com',
        ownerUserId: 'owner',
        grant: null,
      }),
    ).toBe('owner');
    expect(
      decideProjectAccess({
        userId: 'user-2',
        email: 'other@example.com',
        ownerUserId: 'owner',
        grant,
      }),
    ).toBe('view');
    expect(
      decideProjectAccess({
        userId: 'someone',
        email: 'Grace@Example.com',
        ownerUserId: 'owner',
        grant,
      }),
    ).toBe('view');
  });

  it('blocks strangers and revoked grants', () => {
    expect(
      decideProjectAccess({
        userId: 'stranger',
        email: 'stranger@example.com',
        ownerUserId: 'owner',
        grant,
      }),
    ).toBeNull();
    expect(
      decideProjectAccess({
        userId: 'user-2',
        email: 'grace@example.com',
        ownerUserId: 'owner',
        grant: { ...grant, revokedAt: '2026-01-01T00:00:00.000Z' },
      }),
    ).toBeNull();
  });
});

describe('tokenNeedsRefresh', () => {
  it('refreshes only when an expiry is near', () => {
    const now = Date.parse('2026-06-01T00:00:00.000Z');
    expect(tokenNeedsRefresh(null, now)).toBe(false);
    expect(tokenNeedsRefresh('2026-06-01T00:02:00.000Z', now)).toBe(false);
    expect(tokenNeedsRefresh('2026-06-01T00:00:30.000Z', now)).toBe(true);
    expect(tokenNeedsRefresh(new Date('2026-05-01T00:00:00.000Z'), now)).toBe(true);
  });
});
