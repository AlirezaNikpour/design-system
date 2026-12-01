export function parseAllowedEmails(raw: string | undefined): string[] {
  if (!raw?.trim()) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of raw.split(',')) {
    const value = part.trim().toLowerCase();
    if (!value || seen.has(value)) continue;
    seen.add(value);
    out.push(value);
  }
  return out;
}

/** When the allowlist is empty, this helper does not restrict. */
export function isEmailAllowed(email: string | undefined, allowed: readonly string[]): boolean {
  if (allowed.length === 0) return true;
  const normalized = email?.trim().toLowerCase();
  if (!normalized) return false;
  if (allowed.includes(normalized)) return true;
  const at = normalized.lastIndexOf('@');
  if (at <= 0) return false;
  const domain = normalized.slice(at + 1);
  return Boolean(domain) && (allowed.includes(domain) || allowed.includes('@' + domain));
}
