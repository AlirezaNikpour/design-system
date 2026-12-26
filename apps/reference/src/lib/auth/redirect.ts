/**
 * Send alias hosts to the canonical auth URL so the OAuth state cookie and
 * callback land on the same host. Preview deployments keep their own host
 * because BETTER_AUTH_URL is unset there and the base URL is the preview origin.
 */
export function canonicalAuthRedirect(args: {
  requestUrl: string;
  method: string;
  canonicalBaseUrl: string;
  trustedOrigins: readonly string[];
}): string | null {
  const method = args.method.toUpperCase();
  if (method !== 'GET' && method !== 'HEAD') return null;

  let current: URL;
  let canonical: URL;
  try {
    current = new URL(args.requestUrl);
    canonical = new URL(args.canonicalBaseUrl);
  } catch {
    return null;
  }

  if (current.host === canonical.host) return null;
  if (!args.trustedOrigins.includes(current.origin)) return null;

  return new URL(`${current.pathname}${current.search}${current.hash}`, canonical.origin).toString();
}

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