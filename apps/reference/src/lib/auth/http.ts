export function jsonResponse(body: unknown, init?: ResponseInit): Response {
  const headers = new Headers(init?.headers);
  if (!headers.has('content-type')) {
    headers.set('content-type', 'application/json; charset=utf-8');
  }
  headers.set('cache-control', 'no-store');
  return new Response(JSON.stringify(body), { ...init, headers });
}

export function jsonError(
  status: number,
  error: string,
  details?: Record<string, unknown>,
): Response {
  return jsonResponse({ error, ...details }, { status });
}