import type { Metadata } from 'next';
import { NoAccess } from '@/components/admin/no-access';
import { PageHeader } from '@/components/admin/page-header';
import { can } from '@/lib/permissions';
import { getSession } from '@/lib/session';
import { Referrals } from './referrals';

export const metadata: Metadata = { title: 'Referrals | Guidance Office' };

export default async function ReferralsPage() {
  const session = await getSession();
  if (!session || !can(session, 'guidance.students.search', 'guidance.referrals.view'))
    return <NoAccess what="student referrals" />;
  return (
    <>
      <PageHeader title="Referrals" description="Find a student to see and manage their Guidance Office referrals." />
      <Referrals
        canCreate={can(session, 'guidance.referrals.create')}
        canEdit={can(session, 'guidance.referrals.edit')}
        canDelete={can(session, 'guidance.referrals.delete')}
      />
    </>
  );
}
