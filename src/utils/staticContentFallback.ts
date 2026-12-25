/**
 * Checks whether a Fetch Response explicitly carries a JSON payload.
 * On static hosts like Netlify, SPA fallback rules can return index.html
 * with HTTP 200 for unknown /api/* paths; checking content-type prevents
 * treating HTML as valid API JSON.
 */
function isJsonResponse(res: Response): boolean {
  if (!res.ok) return false;
  const contentType = res.headers?.get('content-type') || '';
  if (!contentType) return true;
  return contentType.toLowerCase().includes('application/json');
}

/**
 * Fetches live JSON from an Express API endpoint first, and falls back to a
 * build-time static snapshot under /static-api/*.json when hosted statically
 * (for example on Netlify, where server.ts is not running).
 */
export async function fetchContentJsonWithStaticFallback<T>(
  apiUrl: string,
  staticUrl: string,
  init?: RequestInit,
  fetchImpl: typeof fetch = fetch
): Promise<T | null> {
  try {
    const apiRes = await fetchImpl(apiUrl, init);
    if (isJsonResponse(apiRes)) {
      return (await apiRes.json()) as T;
    }
  } catch {
    // Fall through to build-time static snapshot
  }

  try {
    const staticRes = await fetchImpl(staticUrl, { cache: 'no-store' });
    if (isJsonResponse(staticRes)) {
      return (await staticRes.json()) as T;
    }
  } catch {
    // No static snapshot available
  }

  return null;
}
