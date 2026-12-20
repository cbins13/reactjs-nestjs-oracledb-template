import type { Metadata } from 'next';
import { NoAccess } from '@/components/admin/no-access';
import { PageHeader } from '@/components/admin/page-header';
import { Pagination } from '@/components/admin/pagination';
import { apiOrThrow } from '@/lib/api';
import { param } from '@/lib/format';
import { can } from '@/lib/permissions';
import { getSession } from '@/lib/session';
import type { AuditFacets, AuditRecord, Paged } from '@/lib/types';
import { AuditsTable } from './audits-table';

export const metadata: Metadata = { title: 'Audit log | Workspace' };
const LIMIT = 25;
const SORTS = ['id', 'createdon', 'event', 'auditableType', 'userId'];
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export default async function AuditsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const session = (await getSession())!;
  if (!can(session, 'audits.view')) return <NoAccess what="the audit log" />;

  const sp = await searchParams;
  const filters = {
    event: param(sp.event), auditableType: param(sp.auditableType), auditableId: param(sp.auditableId).trim(),
    tags: param(sp.tags), userId: param(sp.userId).trim(), from: param(sp.from), to: param(sp.to),
  };
  const sort = SORTS.includes(param(sp.sort)) ? param(sp.sort) : '';
  const dir = param(sp.dir) === 'asc' ? 'asc' : 'desc';
  const page = Math.max(1, Number.parseInt(param(sp.page), 10) || 1);
  const from = DATE.test(filters.from) ? `${filters.from}T00:00:00.000Z` : undefined;
  const to = DATE.test(filters.to) ? `${filters.to}T23:59:59.999Z` : undefined;
  const userId = /^\d+$/.test(filters.userId) && Number(filters.userId) > 0 ? filters.userId : undefined;

  const [audits, facets] = await Promise.all([
    apiOrThrow<Paged<AuditRecord>>('/audits', {
      query: { event: filters.event, auditableType: filters.auditableType, auditableId: filters.auditableId, tags: filters.tags, userId, from, to, sort, dir: sort ? dir : '', page, limit: LIMIT },
    }),
    apiOrThrow<AuditFacets>('/audits/facets'),
  ]);

  return (
    <>
      <PageHeader title="Audit log" description="Sign-ins and every change to users and roles, newest first. Times are UTC." />
      <AuditsTable audits={audits.items} facets={facets} activeFilters={filters} />
      <Pagination page={audits.page} limit={audits.limit} total={audits.total} basePath="/admin/audits"
        query={{ event: filters.event, auditableType: filters.auditableType, auditableId: filters.auditableId, tags: filters.tags, userId: userId ?? '', from: filters.from, to: filters.to, sort, dir: sort ? dir : '' }} />
    </>
  );
}
