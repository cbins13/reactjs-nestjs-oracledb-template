import 'server-only';
import { cookies } from 'next/headers';
import { backendFetch } from '@/lib/backend';

export const ACCESS_COOKIE = 'workspace_access';
export const REFRESH_COOKIE = 'workspace_refresh';

export type SessionUser = { userId: number; username: string; roles: string[] };

export async function getSession(): Promise<SessionUser | null> {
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
      !('username' in user) || typeof user.username !== 'string' ||
      !('roles' in user) || !Array.isArray(user.roles) ||
      !user.roles.every((role: unknown) => typeof role === 'string')) return null;
    return { userId: user.userId, username: user.username, roles: user.roles };
  } catch {
    return null;
  }
}
