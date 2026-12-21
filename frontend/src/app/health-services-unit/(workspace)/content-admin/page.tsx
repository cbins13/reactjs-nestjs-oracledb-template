import { NoAccess } from '@/components/admin/no-access';
import { PageHeader } from '@/components/admin/page-header';
import { can } from '@/lib/permissions';
import { getSession } from '@/lib/session';
import { refreshContent } from './actions';
import { ContentWorkspace } from './content-workspace';

export const metadata = { title: 'Content Admin | Health Services Unit' };

export default async function ContentPage() {
  const session = await getSession();
  if (!session || !can(session, 'hsu.content.manage'))
    return <NoAccess what="Content Admin" />;
  const result = await refreshContent();
  return (
    <>
      <PageHeader
        title="Content Admin"
        description="Manage what appears on the public queue board."
      />
      {result.ok ? (
        <ContentWorkspace initial={result.data} />
      ) : (
        <p role="alert" className="text-destructive">
          {result.error}
        </p>
      )}
    </>
  );
}
