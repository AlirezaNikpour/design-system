import { describe, expect, it } from 'vitest';
import { canModerateUser, mapAdminUserRow, toIsoDate } from './admin';

describe('canModerateUser', () => {
  it('prevents an admin from banning or demoting themselves', () => {
    expect(canModerateUser('admin-1', 'admin-1')).toBe(false);
    expect(canModerateUser('admin-1', 'user-2')).toBe(true);
    expect(canModerateUser('', 'user-2')).toBe(false);
  });
});

describe('toIsoDate', () => {
  it('normalizes Date, epoch, and ISO strings', () => {
    expect(toIsoDate(new Date('2026-12-02T00:00:00.000Z'))).toBe('2026-12-02T00:00:00.000Z');
    expect(toIsoDate('2026-12-02T00:00:00.000Z')).toBe('2026-12-02T00:00:00.000Z');
    expect(toIsoDate(null)).toBeNull();
    expect(toIsoDate('')).toBeNull();
  });
});

describe('mapAdminUserRow', () => {
  it('maps session last-active and banned flags', () => {
    const row = mapAdminUserRow({
      id: 'u1',
      name: 'Ada',
      email: 'ada@example.com',
      role: 'user',
      createdAt: '2026-01-02T00:00:00.000Z',
      lastActiveAt: '2026-12-01T12:00:00.000Z',
      banned: 1,
      banReason: 'spam',
      banExpires: null,
    });
    expect(row).toMatchObject({
      id: 'u1',
      name: 'Ada',
      email: 'ada@example.com',
      role: 'user',
      banned: true,
      banReason: 'spam',
      lastActiveAt: '2026-12-01T12:00:00.000Z',
    });
  });
});
