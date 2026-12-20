'use client';

import { useActionState, useState } from 'react';
import { Eye, EyeOff, LoaderCircle } from 'lucide-react';
import { FormError, FormSuccess } from '@/components/admin/form-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { Profile } from '@/lib/types';
import { changePassword, updateProfile, type FormState } from './actions';

const initial: FormState = { ok: false, error: '', message: '' };

function Field({ id, label, hint, children }: { id: string; label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function ProfileForm({ profile }: { profile: Profile }) {
  const [state, action, pending] = useActionState(updateProfile, initial);
  return (
    <form action={action} className="space-y-5" aria-busy={pending}>
      <Field id="username" label="Username" hint="Usernames can only be changed by an administrator.">
        <Input id="username" value={profile.username} readOnly disabled />
      </Field>
      <Field id="displayname" label="Name">
        <Input id="displayname" name="displayname" defaultValue={profile.displayname} required maxLength={255} disabled={pending} />
      </Field>
      <Field id="email" label="Email">
        <Input id="email" name="email" type="email" defaultValue={profile.email ?? ''} maxLength={255} disabled={pending} autoComplete="email" />
      </Field>
      <Field id="avatar" label="Avatar URL" hint="A link to an image, starting with https://. Leave empty to use your initials.">
        <Input id="avatar" name="avatar" type="url" defaultValue={profile.avatar ?? ''} maxLength={255} disabled={pending} />
      </Field>
      <FormError message={state.error} />
      <FormSuccess message={state.message} />
      <Button type="submit" disabled={pending}>{pending && <LoaderCircle className="size-4 animate-spin" />}Save changes</Button>
    </form>
  );
}

export function PasswordForm() {
  const [state, action, pending] = useActionState(changePassword, initial);
  const [show, setShow] = useState(false);
  const type = show ? 'text' : 'password';
  return (
    <form action={action} className="space-y-5" aria-busy={pending} key={state.ok ? 'done' : 'form'}>
      <Field id="currentPassword" label="Current password">
        <Input id="currentPassword" name="currentPassword" type={type} autoComplete="current-password" required maxLength={255} disabled={pending} />
      </Field>
      <Field id="newPassword" label="New password" hint="8 to 72 characters.">
        <Input id="newPassword" name="newPassword" type={type} autoComplete="new-password" required minLength={8} maxLength={72} disabled={pending} />
      </Field>
      <Field id="confirmPassword" label="Confirm new password">
        <Input id="confirmPassword" name="confirmPassword" type={type} autoComplete="new-password" required minLength={8} maxLength={72} disabled={pending} />
      </Field>
      <label className="flex items-center gap-2 text-sm text-muted-foreground">
        <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} className="size-4 accent-[var(--primary)]" />
        {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}Show passwords
      </label>
      <FormError message={state.error} />
      <FormSuccess message={state.message} />
      <Button type="submit" disabled={pending}>{pending && <LoaderCircle className="size-4 animate-spin" />}Change password</Button>
    </form>
  );
}
