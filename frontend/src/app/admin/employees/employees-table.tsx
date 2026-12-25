'use client';

import { useMemo } from 'react';
import { createColumnHelper } from '@tanstack/react-table';
import { Badge } from '@/components/ui/badge';
import { DataTable, type AppColumnDef } from '@/components/data-table/data-table';
import { type AppFeatures } from '@/components/data-table/features';
import { formatDate } from '@/lib/format';
import type { EmployeeRecord } from '@/lib/types';
import { deleteEmployees } from './actions';
import { EmployeeRowActions } from './employee-dialogs';

const helper = createColumnHelper<AppFeatures, EmployeeRecord>();

export function EmployeesTable({ employees, canUpdate, canDelete }: {
  employees: EmployeeRecord[]; canUpdate: boolean; canDelete: boolean;
}) {
  const columns = useMemo(() => helper.columns([
    // Not a real column: it only adds the search box.
    helper.accessor(() => '', {
      id: 'search', enableSorting: false, enableHiding: false,
      meta: { filter: { label: 'Search', type: 'text', placeholder: 'Name or employee no.' } },
    }),
    helper.accessor('employeeNo', { header: 'Employee no.', meta: { label: 'Employee no.' } }),
    helper.accessor('name', {
      header: 'Name',
      enableHiding: false,
      cell: ({ getValue }) => <span className="font-medium">{getValue()}</span>,
    }),
    helper.accessor('department', { header: 'Department', meta: { label: 'Department' }, cell: ({ getValue }) => getValue() ?? '—' }),
    helper.accessor('status', {
      header: 'Status',
      meta: {
        label: 'Status',
        filter: { label: 'Status', type: 'select', options: [{ value: 'ACTIVE', label: 'Active' }, { value: 'INACTIVE', label: 'Inactive' }] },
      },
      cell: ({ getValue }) => <Badge variant={getValue() === 'ACTIVE' ? 'default' : 'outline'}>{getValue() === 'ACTIVE' ? 'Active' : 'Inactive'}</Badge>,
    }),
    helper.accessor('hiredOn', { header: 'Hired', meta: { label: 'Hired' }, cell: ({ getValue }) => formatDate(getValue()) }),
    // The menu column exists only for people who can use something in it.
    ...(canUpdate || canDelete ? [helper.display({
      id: 'actions',
      header: () => <span className="sr-only">Actions</span>,
      enableSorting: false,
      enableHiding: false,
      meta: { align: 'end' },
      cell: ({ row }) => <EmployeeRowActions employee={row.original} canUpdate={canUpdate} canDelete={canDelete} />,
    })] : []),
  ]) as AppColumnDef<EmployeeRecord>[], [canUpdate, canDelete]);

  return <DataTable mode="server" columns={columns} data={employees} getRowId={(e) => String(e.id)}
    initialHidden={['search']} emptyMessage="No employees match your filters."
    bulkDelete={canDelete ? {
      noun: ['employee', 'employees'],
      label: (e) => `${e.name} (${e.employeeNo})`,
      warning: 'This permanently removes these employee records.',
      action: (rows) => deleteEmployees(rows.map((e) => e.id)),
    } : null} />;
}
