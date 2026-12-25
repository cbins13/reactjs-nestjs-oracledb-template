'use client';

import { useMemo } from 'react';
import { createColumnHelper } from '@tanstack/react-table';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { DataTable, type AppColumnDef } from '@/components/data-table/data-table';
import { type AppFeatures } from '@/components/data-table/features';
import { formatDate, initials } from '@/lib/format';
import type { RoleRecord, UserRecord } from '@/lib/types';
import { deleteUsers } from './actions';
import { UserRowActions } from './user-row-actions';

const helper = createColumnHelper<AppFeatures, UserRecord>();

/** Hidden column that exists only to carry a filter control. */
const filterOnly = (id: string, filter: NonNullable<NonNullable<Parameters<typeof helper.accessor>[1]['meta']>['filter']>) =>
  helper.accessor(() => '', { id, enableSorting: false, enableHiding: false, meta: { filter } });

export function UsersTable({ users, roles, roleNames, currentUserId, canViewAudits }: {
  users: UserRecord[]; roles: RoleRecord[] | null; roleNames: string[]; currentUserId: number; canViewAudits: boolean;
}) {
  const columns = useMemo(() => helper.columns([
    filterOnly('search', { label: 'Search', type: 'text', placeholder: 'Name, username or email' }),
    filterOnly('status', { label: 'Status', type: 'select', options: [{ value: 'ACTIVE', label: 'Active' }, { value: 'INACTIVE', label: 'Inactive' }] }),
    ...(roleNames.length ? [filterOnly('role', { label: 'Role', type: 'select', options: roleNames.map((r) => ({ value: r, label: r })) })] : []),
    helper.accessor('displayname', {
      header: 'User',
      enableHiding: false,
      cell: ({ row }) => {
        const user = row.original;
        return (
          <div className="flex items-center gap-3">
            <Avatar>{user.avatar && <AvatarImage src={user.avatar} alt="" />}<AvatarFallback>{initials(user.displayname || user.username)}</AvatarFallback></Avatar>
            <div className="min-w-0">
              <p className="truncate font-medium">{user.displayname}{user.id === currentUserId && <span className="ml-2 text-xs font-normal text-muted-foreground">(you)</span>}</p>
              <p className="truncate text-xs text-muted-foreground">@{user.username}</p>
            </div>
          </div>
        );
      },
    }),
    helper.accessor('username', { header: 'Username', meta: { label: 'Username' }, cell: ({ getValue }) => <span className="text-muted-foreground">@{getValue()}</span> }),
    helper.accessor('email', { header: 'Email', meta: { label: 'Email' }, cell: ({ getValue }) => getValue() ?? <span className="text-muted-foreground">—</span> }),
    helper.accessor('roles', {
      header: 'Roles',
      enableSorting: false,
      meta: { label: 'Roles' },
      cell: ({ getValue }) => (
        <div className="flex flex-wrap gap-1">
          {getValue().length ? getValue().map((r: string) => <Badge key={r} variant="secondary">{r}</Badge>) : <span className="text-muted-foreground">—</span>}
        </div>
      ),
    }),
    helper.accessor('userstatus', {
      header: 'Status',
      meta: { label: 'Status' },
      cell: ({ getValue }) => <Badge variant={getValue() === 'ACTIVE' ? 'default' : 'outline'}>{getValue() === 'ACTIVE' ? 'Active' : 'Inactive'}</Badge>,
    }),
    helper.accessor('createdon', {
      header: 'Created',
      meta: { label: 'Created' },
      cell: ({ getValue }) => <span className="whitespace-nowrap text-muted-foreground">{formatDate(getValue())}</span>,
    }),
    helper.display({
      id: 'actions',
      header: () => <span className="sr-only">Actions</span>,
      enableSorting: false,
      enableHiding: false,
      meta: { align: 'end' },
      cell: ({ row }) => <UserRowActions user={row.original} roles={roles} isSelf={row.original.id === currentUserId} canViewAudits={canViewAudits} />,
    }),
  ]) as AppColumnDef<UserRecord>[], [roles, roleNames, currentUserId, canViewAudits]);

  return <DataTable mode="server" columns={columns} data={users} getRowId={(u) => String(u.id)}
    initialHidden={['username', 'email', 'search', 'status', 'role']} emptyMessage="No users match your filters."
    bulkDelete={{
      noun: ['user', 'users'],
      label: (u) => `${u.displayname} (@${u.username})`,
      blocked: (u) => (u.id === currentUserId ? 'You cannot delete your own account' : undefined),
      warning: 'This permanently removes these accounts and their access. The audit history is kept.',
      action: (rows) => deleteUsers(rows.map((u) => u.id)),
    }} />;
}
