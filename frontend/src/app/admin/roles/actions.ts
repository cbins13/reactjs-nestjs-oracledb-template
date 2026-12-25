'use server';

import { revalidatePath } from 'next/cache';
import { api, toActionError, type ActionResult } from '@/lib/api';

const NAME = /^[a-z0-9][a-z0-9._-]*$/;

export async function createRole(name: string, permissions: string[]): Promise<ActionResult> {
  const trimmed = name.trim();
  if (!NAME.test(trimmed)) return { ok: false, error: 'Use lowercase letters, digits, dots, dashes or underscores, starting with a letter or digit.' };
  const result = await api('/roles', { method: 'POST', body: { name: trimmed, permissions } });
  if (!result.ok) return toActionError(result);
  revalidatePath('/admin/roles');
  revalidatePath('/admin/users');
  return { ok: true };
}

export async function updateRole(id: number, patch: { name?: string; permissions?: string[] }): Promise<ActionResult> {
  if (patch.name !== undefined && !NAME.test(patch.name.trim())) {
    return { ok: false, error: 'Use lowercase letters, digits, dots, dashes or underscores, starting with a letter or digit.' };
  }
  const result = await api(`/roles/${id}`, { method: 'PATCH', body: { ...patch, ...(patch.name !== undefined ? { name: patch.name.trim() } : {}) } });
  if (!result.ok) return toActionError(result);
  revalidatePath('/admin/roles');
  revalidatePath('/admin/users');
  return { ok: true };
}

export async function deleteRole(id: number): Promise<ActionResult> {
  const result = await api(`/roles/${id}`, { method: 'DELETE' });
  if (!result.ok) return toActionError(result);
  revalidatePath('/admin/roles');
  return { ok: true };
}

export async function deleteRoles(ids: number[]): Promise<ActionResult> {
  const result = await api('/roles/bulk-delete', { method: 'POST', body: { ids } });
  // Also after a refusal, which usually means the list on screen is out of date.
  revalidatePath('/admin/roles');
  return result.ok ? { ok: true } : toActionError(result);
}
