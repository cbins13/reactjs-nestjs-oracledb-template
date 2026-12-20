import type { Metadata } from 'next';
import { NoAccess } from '@/components/admin/no-access';
import { PageHeader } from '@/components/admin/page-header';
import { Pagination } from '@/components/admin/pagination';
import { apiOrThrow } from '@/lib/api';
import { param } from '@/lib/format';
import { can } from '@/lib/permissions';
import { getSession } from '@/lib/session';
import type { Paged, RoleRecord, UserRecord } from '@/lib/types';
import { NewUserButton } from './user-row-actions';
import { UsersTable } from './users-table';

export const metadata: Metadata = { title: 'Users | Workspace' };
const LIMIT = 15;
const SORTS = ['id', 'username', 'displayname', 'email', 'userstatus', 'createdon'];

export default async function UsersPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const session = (await getSession())!;
  if (!can(session, 'users.manage')) return <NoAccess what="users" />;

  const sp = await searchParams;
  const search = param(sp.search).trim();
  const role = param(sp.role);
  const sort = SORTS.includes(param(sp.sort)) ? param(sp.sort) : '';
  const dir = param(sp.dir) === 'desc' ? 'desc' : 'asc';
  const status = param(sp.status);
  const page = Math.max(1, Number.parseInt(param(sp.page), 10) || 1);

  const canRoles = can(session, 'roles.manage');
  const [users, roles] = await Promise.all([
    apiOrThrow<Paged<UserRecord>>('/users', { query: { search, status, role, sort, dir: sort ? dir : '', page, limit: LIMIT } }),
    canRoles ? apiOrThrow<RoleRecord[]>('/roles') : Promise.resolve(null),
  ]);
  const canAudits = can(session, 'audits.view');

  return (
    <>
      <PageHeader title="Users" description="Everyone who can sign in to this workspace." actions={<NewUserButton roles={roles} />} />
      <UsersTable users={users.items} roles={roles} roleNames={roles?.map((r) => r.name) ?? []} currentUserId={session.userId} canViewAudits={canAudits} />
      <Pagination page={users.page} limit={users.limit} total={users.total} basePath="/admin/users" query={{ search, status, role, sort, dir: sort ? dir : '' }} />
    </>
  );
}
