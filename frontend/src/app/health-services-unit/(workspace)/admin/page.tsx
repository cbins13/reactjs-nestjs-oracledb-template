import type { Metadata } from 'next';
import { NoAccess } from '@/components/admin/no-access';
import { can } from '@/lib/permissions';
import { getSession } from '@/lib/session';
import { QueueAdmin } from './queue-admin';

export const metadata: Metadata = { title: 'Admin | Health Services Unit' };

export default async function HsuAdminPage() {
  const session = await getSession();
  if (!session || !can(session, 'hsu.admin.view'))
    return <NoAccess what="Health Services Unit administration" />;
  return (
    <QueueAdmin
      canEdit={can(session, 'hsu.admin.edit')}
      canAssign={can(session, 'hsu.admin.edit', 'hsu.directory.view')}
      canIssuePriority={can(session, 'hsu.tickets.issue-priority')}
    />
  );
}
