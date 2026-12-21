import { PageHeader } from '@/components/admin/page-header';
import { NoAccess } from '@/components/admin/no-access';
import { api } from '@/lib/api';
import { can } from '@/lib/permissions';
import { getSession } from '@/lib/session';
import type { Staff } from '../admin/queue-types';
import { StaffDirectory } from './staff-directory';

export const metadata = { title: 'Doctors List | Health Services Unit' };

export default async function DoctorsPage() {
  const session = await getSession();
  if (!session || !can(session, 'hsu.directory.view'))
    return <NoAccess what="the Health Services Unit staff directory" />;
  const result = await api<{ staff: Staff[] }>('/clinicQueue/getDoctorsList');
  return (
    <>
      <PageHeader
        title="Doctors List"
        description="Manage doctors and nurses available for ticket assignment."
      />
      {result.ok ? (
        <StaffDirectory
          rows={result.data.staff}
          create={can(session, 'hsu.directory.create')}
          edit={can(session, 'hsu.directory.edit')}
          remove={can(session, 'hsu.directory.delete')}
        />
      ) : (
        <p role="alert" className="text-destructive">
          {result.error}
        </p>
      )}
    </>
  );
}
