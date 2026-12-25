import type { Metadata } from 'next';
import { NoAccess } from '@/components/admin/no-access';
import { PageHeader } from '@/components/admin/page-header';
import { can } from '@/lib/permissions';
import { getSession } from '@/lib/session';
import { BasicInformation } from './basic-information';

export const metadata: Metadata = { title: 'Basic Information | Guidance Office' };

export default async function BasicInformationPage() {
  const session = await getSession();
  if (!session || !can(session, 'guidance.students.search', 'guidance.basic-information.view'))
    return <NoAccess what="student basic information" />;
  return (
    <>
      <PageHeader title="Basic Information" description="Find a student to see their profile, contact details and grade summary." />
      <BasicInformation />
    </>
  );
}
