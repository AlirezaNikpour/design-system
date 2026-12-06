import type { ProjectAccess } from './types';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const REPO_PART = /^[A-Za-z0-9_.-]+$/;
const PROJECT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function normalizeGrantEmail(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const email = value.trim().toLowerCase();
  if (email.length < 3 || email.length > 320 || !EMAIL.test(email)) return null;
  return email;
}

export function grantRecipientError(ownerEmail: string, granteeEmail: string): string | null {
  if (ownerEmail.trim().toLowerCase() === granteeEmail) {
    return 'You already have access to this project.';
  }
  return null;
}

export function parseRepoCoordinates(body: unknown): { owner: string; name: string } | null {
  if (!body || typeof body !== 'object') return null;
  const owner = (body as { owner?: unknown }).owner;
  const name = (body as { name?: unknown }).name;
  if (typeof owner !== 'string' || typeof name !== 'string') return null;
  if (owner.length > 100 || name.length > 100) return null;
  if (!REPO_PART.test(owner) || !REPO_PART.test(name)) return null;
  if (owner === '.' || owner === '..' || name === '.' || name === '..') return null;
  return { owner, name };
}

export function parseGrantRequest(body: unknown): { email: string } | null {
  if (!body || typeof body !== 'object') return null;
  const email = normalizeGrantEmail((body as { email?: unknown }).email);
  return email ? { email } : null;
}

export function isProjectId(value: string | undefined): value is string {
  return typeof value === 'string' && PROJECT_ID.test(value);
}

/** `repo` covers private repositories. `public_repo` does not. */
export function scopeGrantsRepos(scope: string | null | undefined): boolean {
  if (!scope) return false;
  return scope.split(/[,\s]+/).some((part) => part === 'repo');
}

export function decideProjectAccess(args: {
  userId: string;
  email: string;
  ownerUserId: string;
  grant: {
    granteeUserId: string | null;
    granteeEmail: string;
    revokedAt: string | null;
  } | null;
}): ProjectAccess | null {
  if (args.userId && args.userId === args.ownerUserId) return 'owner';
  const grant = args.grant;
  if (!grant || grant.revokedAt) return null;
  const email = args.email.trim().toLowerCase();
  if (grant.granteeUserId && grant.granteeUserId === args.userId) return 'view';
  if (grant.granteeEmail === email) return 'view';
  return null;
}

export function tokenNeedsRefresh(expiresAt: unknown, now = Date.now()): boolean {
  if (expiresAt == null || expiresAt === '') return false;
  const date =
    expiresAt instanceof Date
      ? expiresAt
      : new Date(
          typeof expiresAt === 'number' && expiresAt < 1e12 ? expiresAt * 1000 : String(expiresAt),
        );
  if (Number.isNaN(date.getTime())) return false;
  return date.getTime() - now < 60_000;
}
