/**
 * Reject open redirects — only same-origin relative paths (no protocol-relative URLs).
 */
export function sanitizeNextPath(raw: string | null | undefined, fallback = '/'): string {
  if (!raw) return fallback;
  const path = raw.trim();
  if (!path.startsWith('/') || path.startsWith('//') || path.includes('://')) {
    return fallback;
  }
  if (path.includes('\\') || path.includes('\0')) return fallback;
  return path;
}