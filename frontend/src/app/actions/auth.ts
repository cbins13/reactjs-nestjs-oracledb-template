'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { backendFetch } from '@/lib/backend';
import { ACCESS_COOKIE, REFRESH_COOKIE } from '@/lib/session';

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
  if (!response.ok) {
    return {
      error: response.status === 401 || response.status === 403
        ? 'Your username or password is incorrect, or your account is inactive.'
        : 'Sign-in is temporarily unavailable. Please try again.',
      username: trimmedUsername,
    };
  }

  let tokens: { accessToken: string; refreshToken: string; expiresIn: number };
  try {
    const data = await response.json();
    if (typeof data?.accessToken !== 'string' || !data.accessToken ||
      typeof data.refreshToken !== 'string' || !data.refreshToken ||
      !Number.isSafeInteger(data.expiresIn) || data.expiresIn <= 0) throw new Error('Invalid token response');
    tokens = data;
  } catch {
    return { error: 'The sign-in service returned an invalid response. Please try again.', username: trimmedUsername };
  }
  const cookieStore = await cookies();
  const options = { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax' as const, path: '/' };
  cookieStore.set(ACCESS_COOKIE, tokens.accessToken, { ...options, maxAge: tokens.expiresIn });
  // Retain the refresh token only for revoking this session on logout.
  cookieStore.set(REFRESH_COOKIE, tokens.refreshToken, options);
  redirect('/dashboard');
}

export async function logout() {
  const cookieStore = await cookies();
  const accessToken = cookieStore.get(ACCESS_COOKIE)?.value;
  const refreshToken = cookieStore.get(REFRESH_COOKIE)?.value;
  try {
    if (accessToken && refreshToken) {
      await backendFetch('/auth/logout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({ refreshToken }),
      });
    }
  } catch {
    // Always end the local session, including when the API is unavailable.
  } finally {
    cookieStore.delete(ACCESS_COOKIE);
    cookieStore.delete(REFRESH_COOKIE);
  }
  redirect('/login');
}
