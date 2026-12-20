// Safe to import from proxy.ts, server actions and server components (no server-only APIs).
export const ACCESS_COOKIE = 'workspace_access';
export const REFRESH_COOKIE = 'workspace_refresh';

/** Matches the backend's default JWT_REFRESH_EXPIRES_IN (7d); the backend still decides validity. */
export const REFRESH_COOKIE_MAX_AGE = Number(process.env.REFRESH_COOKIE_MAX_AGE_SECONDS) || 7 * 24 * 60 * 60;

export type TokenPair = { accessToken: string; refreshToken: string; expiresIn: number };

/** Validates the backend's token response. */
export function parseTokens(data: unknown): TokenPair | null {
  if (!data || typeof data !== 'object') return null;
  const { accessToken, refreshToken, expiresIn } = data as Record<string, unknown>;
  if (typeof accessToken !== 'string' || !accessToken) return null;
  if (typeof refreshToken !== 'string' || !refreshToken) return null;
  if (typeof expiresIn !== 'number' || !Number.isSafeInteger(expiresIn) || expiresIn <= 0) return null;
  return { accessToken, refreshToken, expiresIn };
}

export function cookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
    maxAge,
  };
}
