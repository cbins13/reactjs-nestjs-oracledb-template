# How to create an admin page with access control

This guide builds an **Employee records** page: a table with search, a filter, sorting and paging, plus buttons that only appear for people allowed to use them. Reuse it for any other page by changing the names.

> **This example is already built in this project.** Use [employees/](employees/) as working code to compare with, and change the names when you follow the steps for your own page.

| Permission | What the person sees |
|---|---|
| None of these | No menu link, and a "You don't have access" message if they open the URL |
| `employees.view` | The table |
| `employees.create` | The **New employee** button |
| `employees.update` | **Edit** in each row's menu |
| `employees.delete` | **Delete** in each row's menu, and checkboxes to delete several at once |

The page itself needs `employees.view`, so give it to every role that has any of the others.

**Hiding a button is not security.** The frontend only decides what to show. The API must check the permission on every endpoint.

## Before you start

1. **Add the permissions** by following [How to create a migration](../../../../backend/src/database/migrations/README.md).
2. **Build the API** by following [How to create a table and its API](../../../../backend/README.md). This page expects these endpoints:

| Endpoint | Decorator | Returns |
|---|---|---|
| `GET /employees` | `@RequirePermissions('employees.view')` | `{ items, total, page, limit }` |
| `POST /employees` | `@RequirePermissions('employees.create')` | The new record |
| `PATCH /employees/:id` | `@RequirePermissions('employees.update')` | The changed record |
| `DELETE /employees/:id` | `@RequirePermissions('employees.delete')` | Nothing (204) |
| `POST /employees/bulk-delete` | `@RequirePermissions('employees.delete')` | `{ deleted }` |

`GET /employees` must accept `search`, `status`, `sort`, `dir`, `page` and `limit`.

The fields used here (`employeeNo`, `name`, `department`, `status`, `hiredOn`) are examples. Replace them with yours, using the same names the API returns.

## The files

Paths are relative to `frontend/`. Create these in a new folder, `src/app/admin/employees/`:

| File | Purpose |
|---|---|
| `page.tsx` | Checks access and loads the data. Runs on the server. |
| `employees-table.tsx` | Defines the table columns |
| `actions.ts` | Sends changes to the API |
| `employee-dialogs.tsx` | The New, Edit and Delete controls |

The folder name becomes the URL: `/admin/employees`.

For a read-only page, do steps 1, 2, 3 and 6, and leave out the parts marked `CRUD` and everything that mentions `canUpdate` or `canDelete`.

## 1. Describe the record

Add to `src/lib/types.ts`:

```ts
export type EmployeeRecord = {
  id: number;
  employeeNo: string;
  name: string;
  department: string | null;
  status: 'ACTIVE' | 'INACTIVE';
  hiredOn: string;
};
```

## 2. Create the page

```tsx
// src/app/admin/employees/page.tsx
import type { Metadata } from 'next';
import { NoAccess } from '@/components/admin/no-access';
import { PageHeader } from '@/components/admin/page-header';
import { Pagination } from '@/components/admin/pagination';
import { apiOrThrow } from '@/lib/api';
import { param } from '@/lib/format';
import { can } from '@/lib/permissions';
import { getSession } from '@/lib/session';
import type { EmployeeRecord, Paged } from '@/lib/types';
import { NewEmployeeButton } from './employee-dialogs'; // CRUD
import { EmployeesTable } from './employees-table';

export const metadata: Metadata = { title: 'Employee records | Workspace' };
const LIMIT = 15;
const SORTS = ['employeeNo', 'name', 'department', 'status', 'hiredOn'];

export default async function EmployeesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  // Access check. Keep this before any data is loaded.
  const session = (await getSession())!;
  if (!can(session, 'employees.view')) return <NoAccess what="employee records" />;

  // Search, filter, sorting and page number come from the URL.
  const sp = await searchParams;
  const search = param(sp.search).trim();
  const status = param(sp.status);
  const sort = SORTS.includes(param(sp.sort)) ? param(sp.sort) : '';
  const dir = sort ? (param(sp.dir) === 'desc' ? 'desc' : 'asc') : '';
  const page = Math.max(1, Number.parseInt(param(sp.page), 10) || 1);

  const employees = await apiOrThrow<Paged<EmployeeRecord>>('/employees', {
    query: { search, status, sort, dir, page, limit: LIMIT },
  });

  return (
    <>
      <PageHeader title="Employee records" description="Everyone employed by the organization."
        actions={can(session, 'employees.create') && <NewEmployeeButton />} // CRUD
      />
      <EmployeesTable employees={employees.items}
        canUpdate={can(session, 'employees.update')} // CRUD
        canDelete={can(session, 'employees.delete')} // CRUD
      />
      <Pagination page={employees.page} limit={employees.limit} total={employees.total} basePath="/admin/employees"
        query={{ search, status, sort, dir }} />
    </>
  );
}
```

`can(...)` returns true if the person has the permission or is a `super-admin`. Check permissions, never role names, so admins can create new roles without a code change.

## 3. Create the table

```tsx
// src/app/admin/employees/employees-table.tsx
'use client';

import { useMemo } from 'react';
import { createColumnHelper } from '@tanstack/react-table';
import { Badge } from '@/components/ui/badge';
import { DataTable, type AppColumnDef } from '@/components/data-table/data-table';
import { type AppFeatures } from '@/components/data-table/features';
import { formatDate } from '@/lib/format';
import type { EmployeeRecord } from '@/lib/types';
import { deleteEmployees } from './actions'; // CRUD
import { EmployeeRowActions } from './employee-dialogs'; // CRUD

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
    // CRUD: the menu column exists only for people who can use something in it.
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
```

How the table options work:

- **Column names matter.** A column's name is sent to the API as the `sort` value, and as the query parameter for its filter. It must match `SORTS` in `page.tsx` and what the API accepts.
- **`enableSorting: false`** turns off sorting for a column the API cannot sort.
- **`meta.filter`** adds a filter above the table. Its type is `text`, `select` or `date`. A new filter must also be read in `page.tsx`, sent to the API, and added to the `Pagination` query.
- **`initialHidden`** lists columns that start hidden. People can show them from the **Columns** menu, unless `enableHiding` is false.
- **`mode="server"`** means the API sorts, filters and pages. For a short list that loads all at once, use `mode="client"`, as the Roles page does.
- **`bulkDelete` is required**, so every table decides. Pass `null` for a read-only table, or when this person may not delete. Otherwise it adds the checkboxes, the **Delete selected** button and the confirmation:
  - `noun` and `label` name the records on screen, and `warning` says what is lost.
  - `action` receives the selected rows. It must delete all of them or none.
  - `blocked` (optional) returns why a row cannot be selected, as the Users and Roles pages do. The API must check the same rule.
  - `onSettled` (optional) reloads rows that the table's own component fetched, as the Referrals page does.

## 4. Create the actions (CRUD)

```ts
// src/app/admin/employees/actions.ts
'use server';

import { revalidatePath } from 'next/cache';
import { api, toActionError, type ActionResult } from '@/lib/api';

export type EmployeeInput = {
  employeeNo: string;
  name: string;
  department: string;
  status: 'ACTIVE' | 'INACTIVE';
  hiredOn: string;
};

function toBody(input: EmployeeInput) {
  return { ...input, employeeNo: input.employeeNo.trim(), name: input.name.trim(), department: input.department.trim() || null };
}

function validate(input: EmployeeInput): string | null {
  if (!input.employeeNo.trim()) return 'Enter an employee number.';
  if (!input.name.trim()) return 'Enter a name.';
  if (!input.hiredOn) return 'Enter the hire date.';
  return null;
}

export async function createEmployee(input: EmployeeInput): Promise<ActionResult> {
  const problem = validate(input);
  if (problem) return { ok: false, error: problem };
  const result = await api('/employees', { method: 'POST', body: toBody(input) });
  if (!result.ok) return toActionError(result);
  revalidatePath('/admin/employees');
  return { ok: true };
}

export async function updateEmployee(id: number, input: EmployeeInput): Promise<ActionResult> {
  const problem = validate(input);
  if (problem) return { ok: false, error: problem };
  const result = await api(`/employees/${id}`, { method: 'PATCH', body: toBody(input) });
  if (!result.ok) return toActionError(result);
  revalidatePath('/admin/employees');
  return { ok: true };
}

export async function deleteEmployee(id: number): Promise<ActionResult> {
  const result = await api(`/employees/${id}`, { method: 'DELETE' });
  if (!result.ok) return toActionError(result);
  revalidatePath('/admin/employees');
  return { ok: true };
}

export async function deleteEmployees(ids: number[]): Promise<ActionResult> {
  const result = await api('/employees/bulk-delete', { method: 'POST', body: { ids } });
  // Also after a refusal, which usually means the list on screen is out of date.
  revalidatePath('/admin/employees');
  return result.ok ? { ok: true } : toActionError(result);
}
```

There are no `can(...)` checks here because `api()` calls the backend as the signed-in person. If they lack the permission, the API refuses and the dialog shows the error. `revalidatePath` reloads the table after a change.

## 5. Create the buttons and dialogs (CRUD)

```tsx
// src/app/admin/employees/employee-dialogs.tsx
'use client';

import { useState, useTransition, type FormEvent } from 'react';
import { FormError } from '@/components/admin/form-error';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { Spinner } from '@/components/ui/spinner';
import { DeleteIcon, EditIcon, MoreIcon } from '@/lib/icons';
import type { EmployeeRecord } from '@/lib/types';
import { createEmployee, deleteEmployee, updateEmployee, type EmployeeInput } from './actions';

/** Creates an employee, or edits one when `employee` is given. */
function EmployeeDialog({ employee, onClose }: { employee?: EmployeeRecord; onClose: () => void }) {
  const [form, setForm] = useState<EmployeeInput>({
    employeeNo: employee?.employeeNo ?? '',
    name: employee?.name ?? '',
    department: employee?.department ?? '',
    status: employee?.status ?? 'ACTIVE',
    hiredOn: employee?.hiredOn.slice(0, 10) ?? '',
  });
  const [error, setError] = useState('');
  const [pending, start] = useTransition();
  const set = (patch: Partial<EmployeeInput>) => setForm((f) => ({ ...f, ...patch }));

  function submit(event: FormEvent) {
    event.preventDefault();
    setError('');
    start(async () => {
      const result = employee ? await updateEmployee(employee.id, form) : await createEmployee(form);
      if (result.ok) onClose();
      else setError(result.error);
    });
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !pending && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{employee ? `Edit ${employee.name}` : 'New employee'}</DialogTitle>
          <DialogDescription>{employee ? 'Change this employee’s details.' : 'Add an employee record.'}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4" aria-busy={pending}>
          <div className="space-y-2"><Label htmlFor="e-no">Employee no.</Label>
            <Input id="e-no" value={form.employeeNo} onChange={(e) => set({ employeeNo: e.target.value })} required disabled={pending} /></div>
          <div className="space-y-2"><Label htmlFor="e-name">Name</Label>
            <Input id="e-name" value={form.name} onChange={(e) => set({ name: e.target.value })} required disabled={pending} /></div>
          <div className="space-y-2"><Label htmlFor="e-department">Department (optional)</Label>
            <Input id="e-department" value={form.department} onChange={(e) => set({ department: e.target.value })} disabled={pending} /></div>
          <div className="space-y-2"><Label htmlFor="e-hired">Hire date</Label>
            <Input id="e-hired" type="date" value={form.hiredOn} onChange={(e) => set({ hiredOn: e.target.value })} required disabled={pending} /></div>
          <div className="space-y-2"><Label htmlFor="e-status">Status</Label>
            <NativeSelect id="e-status" value={form.status} onChange={(e) => set({ status: e.target.value as EmployeeInput['status'] })} disabled={pending}>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </NativeSelect></div>
          <FormError message={error} />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={pending}>Cancel</Button>
            <Button type="submit" disabled={pending}>{pending && <Spinner />}{employee ? 'Save changes' : 'Create employee'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function DeleteEmployeeDialog({ employee, onClose }: { employee: EmployeeRecord; onClose: () => void }) {
  const [error, setError] = useState('');
  const [pending, start] = useTransition();

  function confirm() {
    setError('');
    start(async () => {
      const result = await deleteEmployee(employee.id);
      if (result.ok) onClose();
      else setError(result.error);
    });
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !pending && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete {employee.name}?</DialogTitle>
          <DialogDescription>This permanently removes the employee record.</DialogDescription>
        </DialogHeader>
        <FormError message={error} />
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={pending}>Cancel</Button>
          <Button variant="destructive" onClick={confirm} disabled={pending}>{pending && <Spinner />}Delete employee</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function NewEmployeeButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>New employee</Button>
      {open && <EmployeeDialog onClose={() => setOpen(false)} />}
    </>
  );
}

export function EmployeeRowActions({ employee, canUpdate, canDelete }: {
  employee: EmployeeRecord; canUpdate: boolean; canDelete: boolean;
}) {
  const [dialog, setDialog] = useState<'edit' | 'delete' | null>(null);
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="ghost" size="icon" aria-label={`Actions for ${employee.name}`} />}>
          <MoreIcon className="size-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {canUpdate && <DropdownMenuItem onClick={() => setDialog('edit')}><EditIcon className="size-4" />Edit</DropdownMenuItem>}
          {canDelete && <DropdownMenuItem variant="destructive" onClick={() => setDialog('delete')}><DeleteIcon className="size-4" />Delete</DropdownMenuItem>}
        </DropdownMenuContent>
      </DropdownMenu>
      {dialog === 'edit' && <EmployeeDialog employee={employee} onClose={() => setDialog(null)} />}
      {dialog === 'delete' && <DeleteEmployeeDialog employee={employee} onClose={() => setDialog(null)} />}
    </>
  );
}
```

## 6. Add the menu link

**`src/lib/icons.ts`**: add an icon to the export list. Every icon in the app comes from this file.

```ts
  IdCard as EmployeesIcon,
```

**`src/components/admin/admin-nav.tsx`**: import `EmployeesIcon`, then add it to `ICONS`.

```ts
  employees: EmployeesIcon,
```

**`src/app/admin/layout.tsx`**: add the link to `items`.

```tsx
    ...(can(session, 'employees.view') ? [{ href: '/admin/employees', label: 'Employee records', icon: 'employees' } as NavItem] : []),
```

**`src/app/admin/page.tsx`** (optional): import `EmployeesIcon`, then add a card to `links` on the Overview page.

```tsx
    { href: '/admin/employees', title: 'Employee records', text: 'View and manage employee records.', icon: EmployeesIcon, show: can(session, 'employees.view') },
```

## 7. Check it

From `frontend/`, check for type errors:

```powershell
npm run typecheck
```

Then create three test users and sign in as each one. Do not test only as a `super-admin`, because they pass every check.

| Sign in as | Expect |
|---|---|
| A user with no employee permissions | No menu link. Opening `/admin/employees` directly shows "You don't have access". |
| `employee-viewer` | The table, with no **New employee** button, row menus or checkboxes |
| `employee-admin` | The table, **New employee**, **Edit**, **Delete**, and checkboxes with **Delete selected** |

Finally, check that the API refuses the viewer too. In Swagger (`http://localhost:3000/docs`), sign in as the viewer and try `DELETE /employees/{id}` on a test record. It must return 403. If it succeeds, that endpoint is missing `@RequirePermissions`.

## Common problems

| Problem | Likely cause |
|---|---|
| The page shows an error instead of the table | `GET /employees` is missing or failing. Open it in Swagger to see why. |
| It fails only when sorting or filtering | The API does not accept that column name or value. See "Column names matter" in step 3. |
| Every admin page fails with "Element type is invalid" | The `icon` name in `layout.tsx` is not in `ICONS` in `admin-nav.tsx`. |
| The link is missing for someone who should have it | Their role lacks `employees.view`, or they were not given the role. They can check under **My profile**. |
| Edit opens, but saving is refused | The button and the endpoint check different permissions. |
