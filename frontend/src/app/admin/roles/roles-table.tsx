'use client';

import { useMemo } from 'react';
import { createColumnHelper } from '@tanstack/react-table';
import { Badge } from '@/components/ui/badge';
import { DataTable, type AppColumnDef } from '@/components/data-table/data-table';
import { type AppFeatures } from '@/components/data-table/features';
import { formatDate } from '@/lib/format';
import type { PermissionRecord, RoleRecord } from '@/lib/types';
import { deleteRoles } from './actions';
import { PermissionBadges, RoleRowActions } from './role-dialogs';

const helper = createColumnHelper<AppFeatures, RoleRecord>();

export function RolesTable({ roles, permissions }: { roles: RoleRecord[]; permissions: PermissionRecord[] }) {
  const columns = useMemo(() => helper.columns([
    helper.accessor('name', {
      header: 'Role',
      enableHiding: false,
      filterFn: 'includesString',
      meta: { label: 'Role', filter: { label: 'Search', type: 'text', placeholder: 'Role name' } },
      cell: ({ row }) => <div className="flex items-center gap-2 font-medium">{row.original.name}{row.original.protected && <Badge variant="secondary">Built-in</Badge>}</div>,
    }),
    helper.accessor('permissions', {
      header: 'Permissions',
      meta: {
        label: 'Permissions',
        filter: { label: 'Permission', type: 'select', options: permissions.map((p) => ({ value: p.name, label: p.name })) },
      },
      // Match roles that grant the chosen permission (super-admin grants all of them).
      filterFn: (row, _columnId, value) => row.original.locked || row.original.permissions.includes(String(value)),
      sortFn: (a, b) => (a.original.locked ? Infinity : a.original.permissions.length) - (b.original.locked ? Infinity : b.original.permissions.length),
      cell: ({ row }) => <div className="whitespace-normal"><PermissionBadges role={row.original} /></div>,
    }),
    helper.accessor('userCount', {
      header: 'Users',
      meta: { label: 'Users', align: 'end' },
      cell: ({ getValue }) => <span className="tabular-nums">{getValue()}</span>,
    }),
    helper.accessor('createdon', { header: 'Created', meta: { label: 'Created' }, cell: ({ getValue }) => <span className="whitespace-nowrap text-muted-foreground">{formatDate(getValue())}</span> }),
    helper.display({
      id: 'actions',
      header: () => <span className="sr-only">Actions</span>,
      enableSorting: false,
      enableHiding: false,
      meta: { align: 'end' },
      cell: ({ row }) => <RoleRowActions role={row.original} permissions={permissions} />,
    }),
  ]) as AppColumnDef<RoleRecord>[], [permissions]);

  return <DataTable mode="client" columns={columns} data={roles} getRowId={(r) => String(r.id)} initialHidden={['createdon']} emptyMessage="No roles match your filters."
    bulkDelete={{
      noun: ['role', 'roles'],
      label: (r) => r.name,
      blocked: (r) => (r.protected ? 'Built-in roles cannot be deleted' : r.userCount > 0 ? 'Assigned to users; unassign it first' : undefined),
      warning: 'These roles and their permission grants are removed. This cannot be undone.',
      action: (rows) => deleteRoles(rows.map((r) => r.id)),
    }} />;
}
