/**
 * Validates that a post-authentication redirect path is a safe same-origin
 * application route (not an external URL, protocol-relative URL, or auth page).
 */
export function sanitizeRedirectPath(raw: string | null | undefined): string {
  if (!raw) return '/';
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.startsWith('/\\')) {
    return '/';
  }

  try {
    const parsed = new URL(trimmed, 'http://localhost');
    if (parsed.origin !== 'http://localhost') {
      return '/';
    }
    if (parsed.pathname === '/login' || parsed.pathname === '/register') {
      return '/';
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return '/';
  }
}

/**
 * Extracts the post-authentication destination from the current URL pathname and query string.
 */
export function getRedirectFromLocation(pathname: string, search: string): string {
  if (pathname === '/login' || pathname === '/register') {
    const redirectParam = new URLSearchParams(search).get('redirect');
    return sanitizeRedirectPath(redirectParam);
  }
  return sanitizeRedirectPath(`${pathname}${search}`);
}

/**
 * Builds an auth route URL preserving a sanitized return destination when non-root.
 */
export function buildAuthUrl(
  mode: 'login' | 'register',
  redirectTarget: string
): string {
  const safeTarget = sanitizeRedirectPath(redirectTarget);
  const basePath = mode === 'register' ? '/register' : '/login';
  if (safeTarget === '/') {
    return basePath;
  }
  return `${basePath}?redirect=${encodeURIComponent(safeTarget)}`;
}
