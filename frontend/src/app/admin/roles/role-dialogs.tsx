'use client';

import { useMemo, useState, useTransition } from 'react';
import { Lock, LoaderCircle, MoreHorizontal, Pencil, Trash2 } from 'lucide-react';
import { FormError } from '@/components/admin/form-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { PermissionRecord, RoleRecord } from '@/lib/types';
import { createRole, deleteRole, updateRole } from './actions';

/** Permissions are named "area.action"; group them by area. */
function groupByArea(permissions: PermissionRecord[]): [string, PermissionRecord[]][] {
  const groups = new Map<string, PermissionRecord[]>();
  for (const p of permissions) {
    const area = p.name.split('.')[0];
    groups.set(area, [...(groups.get(area) ?? []), p]);
  }
  return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b));
}

function PermissionPicker({ permissions, selected, onChange, disabled }: {
  permissions: PermissionRecord[]; selected: string[]; onChange: (names: string[]) => void; disabled: boolean;
}) {
  const groups = useMemo(() => groupByArea(permissions), [permissions]);
  const toggle = (name: string, on: boolean) => onChange(on ? [...selected, name] : selected.filter((n) => n !== name));
  return (
    <fieldset disabled={disabled} className="space-y-4">
      <legend className="mb-2 text-sm font-medium">Permissions</legend>
      {groups.map(([area, items]) => (
        <div key={area} className="rounded-lg border p-3">
          <p className="mb-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">{area}</p>
          <div className="space-y-2">
            {items.map((p) => (
              <label key={p.id} className="flex cursor-pointer items-center gap-2.5 text-sm">
                <Checkbox checked={selected.includes(p.name)} onCheckedChange={(on) => toggle(p.name, !!on)} />
                <code className="text-[13px]">{p.name}</code>
              </label>
            ))}
          </div>
        </div>
      ))}
    </fieldset>
  );
}

/** Create (role undefined) or edit a role. */
export function RoleDialog({ open, onOpenChange, role, permissions }: {
  open: boolean; onOpenChange: (open: boolean) => void; role?: RoleRecord; permissions: PermissionRecord[];
}) {
  const [name, setName] = useState(role?.name ?? '');
  const [selected, setSelected] = useState<string[]>(role?.permissions ?? []);
  const [error, setError] = useState('');
  const [pending, start] = useTransition();

  function submit(event: React.FormEvent) {
    event.preventDefault();
    setError('');
    start(async () => {
      let result;
      if (!role) result = await createRole(name, selected);
      else result = await updateRole(role.id, {
        ...(role.protected ? {} : { name }),
        ...(role.locked ? {} : { permissions: selected }),
      });
      if (result.ok) onOpenChange(false);
      else setError(result.error);
    });
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !pending && onOpenChange(next)}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{role ? `Edit ${role.name}` : 'New role'}</DialogTitle>
          <DialogDescription>
            {role?.locked ? 'The super-admin role always has every permission and cannot be changed.'
              : 'People with this role get every permission ticked below.'}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4" aria-busy={pending}>
          <div className="space-y-2">
            <Label htmlFor="r-name">Name</Label>
            <Input id="r-name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={100}
              disabled={pending || role?.protected} placeholder="e.g. auditor" autoComplete="off" />
            <p className="text-xs text-muted-foreground">{role?.protected ? 'Built-in roles cannot be renamed.' : 'Lowercase letters, digits, dots, dashes and underscores.'}</p>
          </div>
          <PermissionPicker permissions={permissions} selected={role?.locked ? permissions.map((p) => p.name) : selected}
            onChange={setSelected} disabled={pending || !!role?.locked} />
          <FormError message={error} />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>Cancel</Button>
            {!(role?.locked) && <Button type="submit" disabled={pending}>{pending && <LoaderCircle className="size-4 animate-spin" />}{role ? 'Save changes' : 'Create role'}</Button>}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function DeleteRoleDialog({ open, onOpenChange, role }: { open: boolean; onOpenChange: (open: boolean) => void; role: RoleRecord }) {
  const [error, setError] = useState('');
  const [pending, start] = useTransition();
  function confirm() {
    setError('');
    start(async () => {
      const result = await deleteRole(role.id);
      if (result.ok) onOpenChange(false);
      else setError(result.error);
    });
  }
  return (
    <Dialog open={open} onOpenChange={(next) => !pending && onOpenChange(next)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete {role.name}?</DialogTitle>
          <DialogDescription>The role and its permission grants are removed. This cannot be undone.</DialogDescription>
        </DialogHeader>
        <FormError message={error} />
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>Cancel</Button>
          <Button variant="destructive" onClick={confirm} disabled={pending}>{pending && <LoaderCircle className="size-4 animate-spin" />}Delete role</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function NewRoleButton({ permissions }: { permissions: PermissionRecord[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>New role</Button>
      {open && <RoleDialog open onOpenChange={setOpen} permissions={permissions} />}
    </>
  );
}

export function RoleRowActions({ role, permissions }: { role: RoleRecord; permissions: PermissionRecord[] }) {
  const [dialog, setDialog] = useState<'edit' | 'delete' | null>(null);
  return (
    <div className="flex items-center justify-end">
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="ghost" size="icon" aria-label={`Actions for ${role.name}`} />}>
          <MoreHorizontal className="size-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-44">
          <DropdownMenuItem onClick={() => setDialog('edit')}>
            {role.locked ? <><Lock className="size-4" />View</> : <><Pencil className="size-4" />Edit</>}
          </DropdownMenuItem>
          {!role.protected && <>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onClick={() => setDialog('delete')}><Trash2 className="size-4" />Delete</DropdownMenuItem>
          </>}
        </DropdownMenuContent>
      </DropdownMenu>
      {dialog === 'edit' && <RoleDialog open onOpenChange={(o) => !o && setDialog(null)} role={role} permissions={permissions} />}
      {dialog === 'delete' && <DeleteRoleDialog open onOpenChange={(o) => !o && setDialog(null)} role={role} />}
    </div>
  );
}

export function PermissionBadges({ role }: { role: RoleRecord }) {
  if (role.locked) return <Badge variant="outline">All permissions</Badge>;
  if (role.permissions.length === 0) return <span className="text-muted-foreground">None</span>;
  return <div className="flex flex-wrap gap-1">{role.permissions.map((p) => <Badge key={p} variant="outline">{p}</Badge>)}</div>;
}
