'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { History, KeyRound, MoreHorizontal, Pencil, Power, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import type { RoleRecord, UserRecord } from '@/lib/types';
import { setUserStatus } from './actions';
import { DeleteUserDialog, UserDialog, UserRolesDialog } from './user-dialogs';

type Dialogs = 'edit' | 'roles' | 'delete' | null;

export function UserRowActions({ user, roles, isSelf, canViewAudits }: {
  user: UserRecord; roles: RoleRecord[] | null; isSelf: boolean; canViewAudits: boolean;
}) {
  const [dialog, setDialog] = useState<Dialogs>(null);
  const [error, setError] = useState('');
  const [, start] = useTransition();
  const inactive = user.userstatus !== 'ACTIVE';

  function toggleStatus() {
    setError('');
    start(async () => {
      const result = await setUserStatus(user.id, inactive ? 'ACTIVE' : 'INACTIVE');
      if (!result.ok) setError(result.error);
    });
  }

  return (
    <div className="flex items-center justify-end gap-2">
      {error && <span role="alert" className="max-w-48 text-right text-xs text-destructive">{error}</span>}
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="ghost" size="icon" aria-label={`Actions for ${user.username}`} />}>
          <MoreHorizontal className="size-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuItem onClick={() => setDialog('edit')}><Pencil className="size-4" />Edit details</DropdownMenuItem>
          {roles && <DropdownMenuItem onClick={() => setDialog('roles')}><KeyRound className="size-4" />Manage roles</DropdownMenuItem>}
          {!isSelf && <DropdownMenuItem onClick={toggleStatus}><Power className="size-4" />{inactive ? 'Activate' : 'Deactivate'}</DropdownMenuItem>}
          {canViewAudits && (
            <DropdownMenuItem render={<Link href={`/admin/audits?auditableType=User&auditableId=${user.id}`} />}><History className="size-4" />View history</DropdownMenuItem>
          )}
          {!isSelf && <>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onClick={() => setDialog('delete')}><Trash2 className="size-4" />Delete</DropdownMenuItem>
          </>}
        </DropdownMenuContent>
      </DropdownMenu>
      {dialog === 'edit' && <UserDialog open onOpenChange={(o) => !o && setDialog(null)} user={user} roles={roles} />}
      {dialog === 'roles' && roles && <UserRolesDialog open onOpenChange={(o) => !o && setDialog(null)} user={user} roles={roles} />}
      {dialog === 'delete' && <DeleteUserDialog open onOpenChange={(o) => !o && setDialog(null)} user={user} />}
    </div>
  );
}

export function NewUserButton({ roles }: { roles: RoleRecord[] | null }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>New user</Button>
      {open && <UserDialog open onOpenChange={setOpen} roles={roles} />}
    </>
  );
}
