'use server';

import { revalidatePath } from 'next/cache';
import { api } from '@/lib/api';
import { parseTokens } from '@/lib/auth-constants';
import { storeTokens } from '@/lib/auth-cookies';

export type FormState = { ok: boolean; error: string; message: string };
const fail = (error: string): FormState => ({ ok: false, error, message: '' });

function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === 'string' ? value.trim() : '';
}

export async function updateProfile(_previous: FormState, formData: FormData): Promise<FormState> {
  const displayname = text(formData, 'displayname');
  if (!displayname) return fail('Enter your name.');
  const result = await api('/auth/me/profile', {
    method: 'PATCH',
    body: { displayname, email: text(formData, 'email') || null, avatar: text(formData, 'avatar') || null },
  });
  if (!result.ok) return fail(result.error);
  revalidatePath('/admin', 'layout');
  return { ok: true, error: '', message: 'Profile saved.' };
}

export async function changePassword(_previous: FormState, formData: FormData): Promise<FormState> {
  const currentPassword = formData.get('currentPassword');
  const newPassword = formData.get('newPassword');
  const confirm = formData.get('confirmPassword');
  if (typeof currentPassword !== 'string' || !currentPassword) return fail('Enter your current password.');
  if (typeof newPassword !== 'string' || newPassword.length < 8) return fail('Your new password must be at least 8 characters.');
  if (newPassword.length > 72) return fail('Your new password can be at most 72 characters.');
  if (newPassword !== confirm) return fail('The new passwords do not match.');

  const result = await api('/auth/me/password', { method: 'POST', body: { currentPassword, newPassword } });
  if (!result.ok) return fail(result.error);
  // Other sessions were signed out; keep this one alive with the fresh tokens.
  const tokens = parseTokens(result.data);
  if (tokens) await storeTokens(tokens);
  return { ok: true, error: '', message: 'Password changed. Your other sessions were signed out.' };
}
