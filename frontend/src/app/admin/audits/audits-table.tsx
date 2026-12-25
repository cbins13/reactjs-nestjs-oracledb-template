'use client';

import { useMemo } from 'react';
import { createColumnHelper } from '@tanstack/react-table';
import { Badge } from '@/components/ui/badge';
import { DataTable, type AppColumnDef } from '@/components/data-table/data-table';
import { type AppFeatures, type FilterMeta } from '@/components/data-table/features';
import { formatDateTime } from '@/lib/format';
import type { AuditFacets, AuditRecord } from '@/lib/types';
import { AuditDetailButton } from './audit-detail';

const helper = createColumnHelper<AppFeatures, AuditRecord>();
const options = (values: string[]) => values.map((v) => ({ value: v, label: v }));

/** Hidden column that exists only to carry a filter control. */
const filterOnly = (id: string, filter: FilterMeta) =>
  helper.accessor(() => '', { id, enableSorting: false, enableHiding: false, meta: { filter } });

export function AuditsTable({ audits, facets, activeFilters }: { audits: AuditRecord[]; facets: AuditFacets; activeFilters: Record<string, string> }) {
  const columns = useMemo(() => {
    // Keep a filter chosen via a link (e.g. "View history") selectable even if it is not in the facet list.
    const withActive = (id: keyof AuditFacets, key: string) => {
      const list = facets[id];
      const current = activeFilters[key];
      return options(current && !list.includes(current) ? [current, ...list] : list);
    };
    return helper.columns([
      filterOnly('auditableId', { label: 'Record ID', type: 'text', placeholder: 'e.g. 12' }),
      filterOnly('tags', { label: 'Tag', type: 'select', options: withActive('tags', 'tags') }),
      filterOnly('from', { label: 'From', type: 'date' }),
      filterOnly('to', { label: 'To', type: 'date' }),
      helper.accessor('createdon', {
        header: 'When',
        enableHiding: false,
        cell: ({ getValue }) => <span className="whitespace-nowrap">{formatDateTime(getValue())}</span>,
      }),
      helper.accessor('event', {
        header: 'Event',
        meta: { label: 'Event', filter: { label: 'Event', type: 'select', options: withActive('events', 'event') } },
        cell: ({ getValue }) => <Badge variant={getValue() === 'login_failed' || getValue() === 'deleted' ? 'destructive' : 'outline'}>{getValue()}</Badge>,
      }),
      helper.accessor('auditableType', {
        header: 'Record',
        meta: { label: 'Record', filter: { label: 'Record type', type: 'select', options: withActive('auditableTypes', 'auditableType') } },
        cell: ({ row }) => <>{row.original.auditableType} <span className="text-muted-foreground">#{row.original.auditableId}</span></>,
      }),
      helper.accessor((a) => a.userId, {
        id: 'userId',
        header: 'Done by',
        meta: { label: 'Done by', filter: { label: 'User ID', type: 'text', placeholder: 'e.g. 3' } },
        cell: ({ row }) => {
          const a = row.original;
          if (a.actor) return <>{a.actor.displayname} <span className="text-muted-foreground">@{a.actor.username}</span></>;
          return <span className="text-muted-foreground">{a.userId ? `User #${a.userId} (deleted)` : 'System'}</span>;
        },
      }),
      helper.accessor('ipAddress', {
        header: 'IP address',
        enableSorting: false,
        meta: { label: 'IP address' },
        cell: ({ getValue }) => <span className="text-muted-foreground">{getValue() ?? '—'}</span>,
      }),
      helper.display({
        id: 'details',
        header: () => <span className="sr-only">Details</span>,
        enableHiding: false,
        meta: { align: 'end' },
        cell: ({ row }) => <AuditDetailButton audit={row.original} />,
      }),
    ]) as AppColumnDef<AuditRecord>[];
  }, [facets, activeFilters]);

  return <DataTable mode="server" columns={columns} data={audits} getRowId={(a) => String(a.id)}
    initialHidden={['auditableId', 'tags', 'from', 'to']} emptyMessage="No events match these filters." bulkDelete={null} />;
}
