import 'server-only';
import { cookies } from 'next/headers';
import { ACCESS_COOKIE, REFRESH_COOKIE, REFRESH_COOKIE_MAX_AGE, cookieOptions, type TokenPair } from '@/lib/auth-constants';

/** Writes both auth cookies. Only callable where cookies are writable (server actions, route handlers). */
export async function storeTokens(tokens: TokenPair) {
  const cookieStore = await cookies();
  cookieStore.set(ACCESS_COOKIE, tokens.accessToken, cookieOptions(tokens.expiresIn));
  cookieStore.set(REFRESH_COOKIE, tokens.refreshToken, cookieOptions(REFRESH_COOKIE_MAX_AGE));
}
