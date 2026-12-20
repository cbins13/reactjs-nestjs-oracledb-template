import 'server-only';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { backendFetch } from '@/lib/backend';
import { ACCESS_COOKIE } from '@/lib/auth-constants';
import type { Access } from '@/lib/permissions';

export { ACCESS_COOKIE };

export type SessionUser = Access & { userId: number; username: string };

function strings(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
}

/** The signed-in user as the backend sees them in the access token; null when signed out. */
export const getSession = cache(async (): Promise<SessionUser | null> => {
  const token = (await cookies()).get(ACCESS_COOKIE)?.value;
  if (!token) return null;
  try {
    const response = await backendFetch('/auth/me', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!response.ok) return null;
    const user: unknown = await response.json();
    if (!user || typeof user !== 'object' ||
      !('userId' in user) || typeof user.userId !== 'number' ||
      !('username' in user) || typeof user.username !== 'string') return null;
    const identity = user as Record<string, unknown>;
    return {
      userId: user.userId,
      username: user.username,
      roles: strings(identity.roles),
      permissions: strings(identity.permissions),
    };
  } catch {
    return null;
  }
});
