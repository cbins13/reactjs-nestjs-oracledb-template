import { NextResponse, type NextRequest } from 'next/server';
import { ACCESS_COOKIE, REFRESH_COOKIE, REFRESH_COOKIE_MAX_AGE, cookieOptions, parseTokens, type TokenPair } from '@/lib/auth-constants';

// Concurrent requests (prefetches, parallel actions) must not each spend the same one-time
// refresh token, so they share one refresh call. Best effort: it only helps within one server process.
const inflight = new Map<string, Promise<TokenPair | null>>();

function refreshTokens(refreshToken: string, clientIp: string | null): Promise<TokenPair | null> {
  const existing = inflight.get(refreshToken);
  if (existing) return existing;
  const baseUrl = (process.env.BACKEND_URL ?? 'http://localhost:3000').replace(/\/+$/, '');
  const pending = (async () => {
    try {
      const response = await fetch(`${baseUrl}/auth/refresh`, {
        method: 'POST',
        // X-Real-IP is set by nginx; the API trusts the forwarded address from loopback only.
        headers: { 'Content-Type': 'application/json', ...(clientIp ? { 'X-Forwarded-For': clientIp } : {}) },
        body: JSON.stringify({ refreshToken }),
        cache: 'no-store',
        redirect: 'error',
        signal: AbortSignal.timeout(10_000),
      });
      return response.ok ? parseTokens(await response.json()) : null;
    } catch {
      return null;
    }
  })().finally(() => setTimeout(() => inflight.delete(refreshToken), 10_000));
  inflight.set(refreshToken, pending);
  return pending;
}

function toLogin(request: NextRequest) {
  const response = NextResponse.redirect(new URL('/login', request.url));
  response.cookies.delete(ACCESS_COOKIE);
  response.cookies.delete(REFRESH_COOKIE);
  return response;
}

/**
 * Guards workspace routes. The access cookie expires with the access token, so when it is gone but a
 * refresh cookie remains we renew both here, where cookies can be written, and pass the new
 * values on so the page being rendered already sees them.
 */
export async function proxy(request: NextRequest) {
  if (request.cookies.has(ACCESS_COOKIE)) return NextResponse.next();

  const refreshToken = request.cookies.get(REFRESH_COOKIE)?.value;
  if (!refreshToken) return toLogin(request);
  const tokens = await refreshTokens(refreshToken, request.headers.get('x-real-ip')?.trim() || null);
  if (!tokens) return toLogin(request);

  request.cookies.set(ACCESS_COOKIE, tokens.accessToken);
  request.cookies.set(REFRESH_COOKIE, tokens.refreshToken);
  const response = NextResponse.next({ request: { headers: new Headers(request.headers) } });
  response.cookies.set(ACCESS_COOKIE, tokens.accessToken, cookieOptions(tokens.expiresIn));
  response.cookies.set(REFRESH_COOKIE, tokens.refreshToken, cookieOptions(REFRESH_COOKIE_MAX_AGE));
  return response;
}

export const config = {
  matcher: [
    '/admin/:path*',
    '/health-services-unit/admin/:path*',
    '/health-services-unit/doctors-list/:path*',
    '/health-services-unit/reports/:path*',
    '/health-services-unit/content-admin/:path*',
  ],
};
