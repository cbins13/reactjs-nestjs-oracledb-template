import type { Metadata } from 'next';
import { FormError } from '@/components/admin/form-error';
import { NoAccess } from '@/components/admin/no-access';
import { PageHeader } from '@/components/admin/page-header';
import { api } from '@/lib/api';
import { can } from '@/lib/permissions';
import { getSession } from '@/lib/session';
import type { ReportOptions } from '../types';
import { GuidanceReports } from './guidance-reports';

export const metadata: Metadata = { title: 'Reports | Guidance Office' };

export default async function ReportsPage() {
  const session = await getSession();
  if (!session || !can(session, 'guidance.reports.view')) return <NoAccess what="Guidance Office reports" />;
  const options = await api<ReportOptions>('/guidance/reports/options');
  return (
    <>
      <PageHeader title="Reports" description="Count referral reasons by school, academic year and term." />
      {options.ok ? <GuidanceReports options={options.data} /> : <FormError message={`The report choices could not be loaded. Reload the page to try again. ${options.error}`} />}
    </>
  );
}
