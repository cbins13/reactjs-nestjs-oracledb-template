'use client';

import { useState, useTransition } from 'react';
import { LoaderCircle } from 'lucide-react';
import { FormError } from '@/components/admin/form-error';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import type { RoleRecord, UserRecord } from '@/lib/types';
import { createUser, deleteUser, setUserRoles, updateUser, type UserInput } from './actions';

function RoleChecklist({ roles, selected, onChange, disabled }: {
  roles: RoleRecord[]; selected: number[]; onChange: (ids: number[]) => void; disabled: boolean;
}) {
  if (roles.length === 0) return <p className="text-sm text-muted-foreground">No roles exist yet.</p>;
  return (
    <fieldset className="space-y-2" disabled={disabled}>
      <legend className="mb-2 text-sm font-medium">Roles</legend>
      {roles.map((role) => (
        <label key={role.id} className="flex cursor-pointer items-center gap-2.5 text-sm">
          <Checkbox checked={selected.includes(role.id)}
            onCheckedChange={(checked) => onChange(checked ? [...selected, role.id] : selected.filter((id) => id !== role.id))} />
          <span className="font-medium">{role.name}</span>
          <span className="text-muted-foreground">{role.permissions.length} permission{role.permissions.length === 1 ? '' : 's'}</span>
        </label>
      ))}
    </fieldset>
  );
}

/** Create (user undefined) or edit a user. `roles` is null when the viewer cannot manage roles. */
export function UserDialog({ open, onOpenChange, user, roles }: {
  open: boolean; onOpenChange: (open: boolean) => void; user?: UserRecord; roles: RoleRecord[] | null;
}) {
  const editing = !!user;
  const [form, setForm] = useState<UserInput>(() => ({
    username: user?.username ?? '', displayname: user?.displayname ?? '', email: user?.email ?? '',
    password: '', userstatus: (user?.userstatus === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE'),
  }));
  const [roleIds, setRoleIds] = useState<number[]>([]);
  const [error, setError] = useState('');
  const [pending, start] = useTransition();
  const set = (patch: Partial<UserInput>) => setForm((f) => ({ ...f, ...patch }));

  function submit(event: React.FormEvent) {
    event.preventDefault();
    setError('');
    start(async () => {
      const result = editing ? await updateUser(user.id, form) : await createUser(form, roleIds);
      if (result.ok) onOpenChange(false);
      else setError(result.error);
    });
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !pending && onOpenChange(next)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{editing ? `Edit ${user.username}` : 'New user'}</DialogTitle>
          <DialogDescription>{editing ? 'Change this person’s details.' : 'They can sign in with these details straight away.'}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4" aria-busy={pending}>
          <div className="space-y-2"><Label htmlFor="u-username">Username</Label>
            <Input id="u-username" value={form.username} onChange={(e) => set({ username: e.target.value })} required maxLength={255} disabled={pending} autoComplete="off" /></div>
          <div className="space-y-2"><Label htmlFor="u-name">Name</Label>
            <Input id="u-name" value={form.displayname} onChange={(e) => set({ displayname: e.target.value })} required maxLength={255} disabled={pending} /></div>
          <div className="space-y-2"><Label htmlFor="u-email">Email <span className="font-normal text-muted-foreground">(optional)</span></Label>
            <Input id="u-email" type="email" value={form.email} onChange={(e) => set({ email: e.target.value })} maxLength={255} disabled={pending} /></div>
          <div className="space-y-2"><Label htmlFor="u-password">{editing ? 'New password' : 'Initial password'}</Label>
            <Input id="u-password" type="password" value={form.password} onChange={(e) => set({ password: e.target.value })}
              required={!editing} minLength={8} maxLength={72} disabled={pending} autoComplete="new-password" placeholder={editing ? 'Leave empty to keep the current one' : ''} /></div>
          <div className="space-y-2"><Label htmlFor="u-status">Status</Label>
            <NativeSelect id="u-status" value={form.userstatus} onChange={(e) => set({ userstatus: e.target.value as UserInput['userstatus'] })} disabled={pending}>
              <option value="ACTIVE">Active</option><option value="INACTIVE">Inactive (cannot sign in)</option>
            </NativeSelect></div>
          {!editing && roles && <RoleChecklist roles={roles} selected={roleIds} onChange={setRoleIds} disabled={pending} />}
          <FormError message={error} />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>Cancel</Button>
            <Button type="submit" disabled={pending}>{pending && <LoaderCircle className="size-4 animate-spin" />}{editing ? 'Save changes' : 'Create user'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function UserRolesDialog({ open, onOpenChange, user, roles }: {
  open: boolean; onOpenChange: (open: boolean) => void; user: UserRecord; roles: RoleRecord[];
}) {
  const [roleIds, setRoleIds] = useState<number[]>(() => roles.filter((r) => user.roles.includes(r.name)).map((r) => r.id));
  const [error, setError] = useState('');
  const [pending, start] = useTransition();

  function save() {
    setError('');
    start(async () => {
      const result = await setUserRoles(user.id, roleIds);
      if (result.ok) onOpenChange(false);
      else setError(result.error);
    });
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !pending && onOpenChange(next)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Roles for {user.username}</DialogTitle>
          <DialogDescription>Roles decide what this person can do. Changes apply the next time their session refreshes (within 15 minutes).</DialogDescription>
        </DialogHeader>
        <RoleChecklist roles={roles} selected={roleIds} onChange={setRoleIds} disabled={pending} />
        <FormError message={error} />
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>Cancel</Button>
          <Button onClick={save} disabled={pending}>{pending && <LoaderCircle className="size-4 animate-spin" />}Save roles</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function DeleteUserDialog({ open, onOpenChange, user }: { open: boolean; onOpenChange: (open: boolean) => void; user: UserRecord }) {
  const [error, setError] = useState('');
  const [pending, start] = useTransition();

  function confirm() {
    setError('');
    start(async () => {
      const result = await deleteUser(user.id);
      if (result.ok) onOpenChange(false);
      else setError(result.error);
    });
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !pending && onOpenChange(next)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete {user.username}?</DialogTitle>
          <DialogDescription>This permanently removes the account and its access. The audit history is kept. To only block sign-in, set the user to inactive instead.</DialogDescription>
        </DialogHeader>
        <FormError message={error} />
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>Cancel</Button>
          <Button variant="destructive" onClick={confirm} disabled={pending}>{pending && <LoaderCircle className="size-4 animate-spin" />}Delete user</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
