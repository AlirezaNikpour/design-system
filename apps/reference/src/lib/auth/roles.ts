export type AtlasRole = 'admin' | 'user';

/** Empty admin list means nobody is an admin via email. */
export function isAdminEmail(email: string | undefined, adminEmails: readonly string[]): boolean {
  if (adminEmails.length === 0) return false;
  const normalized = email?.trim().toLowerCase();
  if (!normalized) return false;
  if (adminEmails.includes(normalized)) return true;
  const at = normalized.lastIndexOf('@');
  if (at <= 0) return false;
  const domain = normalized.slice(at + 1);
  return Boolean(domain) && (adminEmails.includes(domain) || adminEmails.includes('@' + domain));
}

export function resolveUserRole(
  email: string | undefined,
  adminEmails: readonly string[],
): AtlasRole {
  return isAdminEmail(email, adminEmails) ? 'admin' : 'user';
}

export function parseUserRole(value: unknown): AtlasRole {
  return value === 'admin' ? 'admin' : 'user';
}

/**
 * Admin if the stored role is admin, or the email is in BETTER_AUTH_ADMIN_EMAILS
 * (case-insensitive). Existing accounts are included; the env list is the source of truth.
 */
export function effectiveRole(
  user: { email?: string | null; role?: unknown },
  adminEmails: readonly string[],
): AtlasRole {
  if (isAdminEmail(user.email ?? undefined, adminEmails)) return 'admin';
  return parseUserRole(user.role);
}

export function isAtlasAdmin(
  user: { email?: string | null; role?: unknown },
  adminEmails: readonly string[],
): boolean {
  return effectiveRole(user, adminEmails) === 'admin';
}

export function shouldPromoteStoredRole(
  user: { email?: string | null; role?: unknown },
  adminEmails: readonly string[],
): boolean {
  return isAdminEmail(user.email ?? undefined, adminEmails) && parseUserRole(user.role) !== 'admin';
}