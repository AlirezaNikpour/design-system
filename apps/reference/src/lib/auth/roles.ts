export type AtlasRole = 'admin' | 'user';

/** Empty admin list means nobody is an admin. */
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
