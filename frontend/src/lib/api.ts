import 'server-only';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { backendFetch } from '@/lib/backend';
import { ACCESS_COOKIE } from '@/lib/auth-constants';

export type ApiResult<T> = { ok: true; data: T } | { ok: false; status: number; error: string };

type Options = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  query?: Record<string, string | number | undefined | null>;
};

/** Pulls a readable message out of a Nest error body ({ message: string | string[] }). */
function messageFrom(body: unknown, status: number): string {
  if (body && typeof body === 'object' && 'message' in body) {
    const { message } = body as { message: unknown };
    if (typeof message === 'string' && message) return message;
    if (Array.isArray(message) && message.length) return message.filter((m) => typeof m === 'string').join('. ');
  }
  if (status === 403) return 'You do not have permission to do that.';
  if (status === 404) return 'That record no longer exists.';
  return 'Something went wrong. Please try again.';
}

/** Calls the backend with the signed-in user's access token. Never throws. */
export async function api<T = unknown>(path: string, options: Options = {}): Promise<ApiResult<T>> {
  const token = (await cookies()).get(ACCESS_COOKIE)?.value;
  if (!token) return { ok: false, status: 401, error: 'Your session has expired. Please sign in again.' };

  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(options.query ?? {})) {
    if (value !== undefined && value !== null && value !== '') params.set(key, String(value));
  }
  const qs = params.toString();

  let response: Response;
  try {
    response = await backendFetch(`${path}${qs ? `?${qs}` : ''}`, {
      method: options.method ?? 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    return { ok: false, status: 0, error: 'We could not reach the server. Please try again.' };
  }

  if (response.status === 204) return { ok: true, data: undefined as T };
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    body = undefined;
  }
  if (!response.ok) return { ok: false, status: response.status, error: messageFrom(body, response.status) };
  return { ok: true, data: body as T };
}

/** For pages: returns the data, sends signed-out users to /login, and throws on any other failure. */
export async function apiOrThrow<T = unknown>(path: string, options: Options = {}): Promise<T> {
  const result = await api<T>(path, options);
  if (result.ok) return result.data;
  if (result.status === 401) redirect('/login');
  throw new Error(result.error);
}

/** Result type for server actions called from client forms. */
export type ActionResult<T = undefined> = { ok: true; data?: T } | { ok: false; error: string };

export function toActionError(result: Extract<ApiResult<unknown>, { ok: false }>): ActionResult {
  return { ok: false, error: result.error };
}
