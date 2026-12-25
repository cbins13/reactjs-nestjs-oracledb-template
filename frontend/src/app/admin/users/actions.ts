'use server';

import { revalidatePath } from 'next/cache';
import { api, toActionError, type ActionResult } from '@/lib/api';

export type UserInput = {
  username: string;
  displayname: string;
  email: string;
  password: string;
  userstatus: 'ACTIVE' | 'INACTIVE';
};

function validate(input: UserInput, creating: boolean): string | null {
  if (!input.username.trim()) return 'Enter a username.';
  if (!input.displayname.trim()) return 'Enter a name.';
  if (creating && !input.password) return 'Enter an initial password.';
  if (input.password && (input.password.length < 8 || input.password.length > 72)) return 'The password must be 8 to 72 characters.';
  return null;
}

export async function createUser(input: UserInput, roleIds: number[]): Promise<ActionResult> {
  const problem = validate(input, true);
  if (problem) return { ok: false, error: problem };
  const created = await api<{ id: number }>('/users', {
    method: 'POST',
    body: {
      username: input.username.trim(),
      displayname: input.displayname.trim(),
      password: input.password,
      userstatus: input.userstatus,
      ...(input.email.trim() ? { email: input.email.trim() } : {}),
    },
  });
  if (!created.ok) return toActionError(created);
  if (roleIds.length) {
    const assigned = await api(`/users/${created.data.id}/roles`, { method: 'PUT', body: { roleIds } });
    if (!assigned.ok) {
      revalidatePath('/admin/users');
      return { ok: false, error: `The user was created, but roles could not be assigned: ${assigned.error}` };
    }
  }
  revalidatePath('/admin/users');
  return { ok: true };
}

export async function updateUser(id: number, input: UserInput): Promise<ActionResult> {
  const problem = validate(input, false);
  if (problem) return { ok: false, error: problem };
  const result = await api(`/users/${id}`, {
    method: 'PATCH',
    body: {
      username: input.username.trim(),
      displayname: input.displayname.trim(),
      userstatus: input.userstatus,
      ...(input.email.trim() ? { email: input.email.trim() } : {}),
      ...(input.password ? { password: input.password } : {}),
    },
  });
  if (!result.ok) return toActionError(result);
  revalidatePath('/admin/users');
  return { ok: true };
}

export async function setUserStatus(id: number, userstatus: 'ACTIVE' | 'INACTIVE'): Promise<ActionResult> {
  const result = await api(`/users/${id}`, { method: 'PATCH', body: { userstatus } });
  if (!result.ok) return toActionError(result);
  revalidatePath('/admin/users');
  return { ok: true };
}

export async function deleteUser(id: number): Promise<ActionResult> {
  const result = await api(`/users/${id}`, { method: 'DELETE' });
  if (!result.ok) return toActionError(result);
  revalidatePath('/admin/users');
  return { ok: true };
}

export async function setUserRoles(id: number, roleIds: number[]): Promise<ActionResult> {
  const result = await api(`/users/${id}/roles`, { method: 'PUT', body: { roleIds } });
  if (!result.ok) return toActionError(result);
  revalidatePath('/admin/users');
  return { ok: true };
}

export async function deleteUsers(ids: number[]): Promise<ActionResult> {
  const result = await api('/users/bulk-delete', { method: 'POST', body: { ids } });
  // Also after a refusal, which usually means the list on screen is out of date.
  revalidatePath('/admin/users');
  return result.ok ? { ok: true } : toActionError(result);
}
