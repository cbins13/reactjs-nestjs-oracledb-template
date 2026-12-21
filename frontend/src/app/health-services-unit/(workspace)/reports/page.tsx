import { NoAccess } from '@/components/admin/no-access';
import { PageHeader } from '@/components/admin/page-header';
import { can } from '@/lib/permissions';
import { getSession } from '@/lib/session';
import { TicketReports } from './ticket-reports';

export const metadata = { title: 'Reports | Health Services Unit' };

export default async function ReportsPage() {
  const session = await getSession();
  if (!session || !can(session, 'hsu.reports.view'))
    return <NoAccess what="Reports" />;
  return (
    <>
      <PageHeader
        title="Ticket Reports"
        description="Generate a snapshot from the selected date onward."
      />
      <TicketReports
        today={new Intl.DateTimeFormat('en-CA', {
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
          timeZone: 'Asia/Manila',
        }).format(new Date())}
      />
    </>
  );
}
