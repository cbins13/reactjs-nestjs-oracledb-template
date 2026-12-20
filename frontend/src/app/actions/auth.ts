'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { backendFetch } from '@/lib/backend';
import { ACCESS_COOKIE, REFRESH_COOKIE, parseTokens, type TokenPair } from '@/lib/auth-constants';
import { storeTokens } from '@/lib/auth-cookies';

export type LoginState = { error: string; username: string };

export async function login(_previous: LoginState, formData: FormData): Promise<LoginState> {
  const username = formData.get('username');
  const password = formData.get('password');
  const trimmedUsername = typeof username === 'string' ? username.trim() : '';
  if (!trimmedUsername || typeof password !== 'string' || !password ||
    trimmedUsername.length > 255 || password.length > 255) {
    return { error: 'Enter your username and password (up to 255 characters each).', username: trimmedUsername.slice(0, 255) };
  }

  let response: Response;
  try {
    response = await backendFetch('/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: trimmedUsername, password }),
    });
  } catch {
    return { error: 'We could not reach the sign-in service. Please try again.', username: trimmedUsername };
  }
  if (response.status === 429) {
    const wait = Number(response.headers.get('retry-after'));
    const when = Number.isFinite(wait) && wait > 0 ? `in ${Math.ceil(wait / 60) <= 1 ? 'a minute' : `${Math.ceil(wait / 60)} minutes`}` : 'shortly';
    return { error: `Too many sign-in attempts for this account. Please try again ${when}.`, username: trimmedUsername };
  }
  if (!response.ok) {
    return {
      error: response.status === 401 || response.status === 403
        ? 'Your username or password is incorrect, or your account is inactive.'
        : 'Sign-in is temporarily unavailable. Please try again.',
      username: trimmedUsername,
    };
  }

  let tokens: TokenPair | null = null;
  try {
    tokens = parseTokens(await response.json());
  } catch {
    tokens = null;
  }
  if (!tokens) {
    return { error: 'The sign-in service returned an invalid response. Please try again.', username: trimmedUsername };
  }
  await storeTokens(tokens);
  redirect('/admin');
}

export async function logout() {
  const cookieStore = await cookies();
  const access = cookieStore.get(ACCESS_COOKIE)?.value;
  const refresh = cookieStore.get(REFRESH_COOKIE)?.value;
  // Revoke this browser's refresh token on the backend (and record the logout); a failure must not trap the user signed in.
  if (access) {
    try {
      await backendFetch('/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${access}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(refresh ? { refreshToken: refresh } : {}),
      });
    } catch {
      // Ignore: local cookies are cleared below regardless.
    }
  }
  cookieStore.delete(ACCESS_COOKIE);
  cookieStore.delete(REFRESH_COOKIE);
  redirect('/login');
}
