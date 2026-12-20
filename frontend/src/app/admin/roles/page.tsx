import type { Metadata } from 'next';
import { NoAccess } from '@/components/admin/no-access';
import { PageHeader } from '@/components/admin/page-header';
import { apiOrThrow } from '@/lib/api';
import { can } from '@/lib/permissions';
import { getSession } from '@/lib/session';
import type { PermissionRecord, RoleRecord } from '@/lib/types';
import { NewRoleButton } from './role-dialogs';
import { RolesTable } from './roles-table';

export const metadata: Metadata = { title: 'Roles & permissions | Workspace' };

export default async function RolesPage() {
  const session = (await getSession())!;
  if (!can(session, 'roles.manage')) return <NoAccess what="roles and permissions" />;

  const [roles, permissions] = await Promise.all([
    apiOrThrow<RoleRecord[]>('/roles'),
    apiOrThrow<PermissionRecord[]>('/permissions'),
  ]);

  return (
    <>
      <PageHeader title="Roles & permissions" description="A role is a named set of permissions. Assign roles to users on the Users page."
        actions={<NewRoleButton permissions={permissions} />} />
      <RolesTable roles={roles} permissions={permissions} />
    </>
  );
}
