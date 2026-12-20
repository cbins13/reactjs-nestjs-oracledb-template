import type { Metadata } from 'next';
import { NoAccess } from '@/components/admin/no-access';
import { PageHeader } from '@/components/admin/page-header';
import { Pagination } from '@/components/admin/pagination';
import { apiOrThrow } from '@/lib/api';
import { param } from '@/lib/format';
import { can } from '@/lib/permissions';
import { getSession } from '@/lib/session';
import type { EmployeeRecord, Paged } from '@/lib/types';
import { NewEmployeeButton } from './employee-dialogs';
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
        actions={can(session, 'employees.create') && <NewEmployeeButton />}
      />
      <EmployeesTable employees={employees.items}
        canUpdate={can(session, 'employees.update')}
        canDelete={can(session, 'employees.delete')}
      />
      <Pagination page={employees.page} limit={employees.limit} total={employees.total} basePath="/admin/employees"
        query={{ search, status, sort, dir }} />
    </>
  );
}
