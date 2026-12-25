import type { Metadata } from 'next';
import { NoAccess } from '@/components/admin/no-access';
import { PageHeader } from '@/components/admin/page-header';
import { can } from '@/lib/permissions';
import { getSession } from '@/lib/session';
import { Comments } from './comments';

export const metadata: Metadata = { title: 'Comments | Guidance Office' };

export default async function CommentsPage() {
  const session = await getSession();
  if (!session || !can(session, 'guidance.students.search', 'guidance.comments.view'))
    return <NoAccess what="student comments" />;
  return (
    <>
      <PageHeader title="Comments" description="Find a student to see and manage their Guidance Office comments." />
      <Comments canCreate={can(session, 'guidance.comments.create')} canEdit={can(session, 'guidance.comments.edit')} />
    </>
  );
}
