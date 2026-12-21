'use client';

import { Fragment, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Combobox } from '@/components/ui/combobox';
import { NativeSelect } from '@/components/ui/native-select';
import { Tooltip } from '@/components/ui/tooltip';
import { Icon } from '@/components/ui/icon';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  CompleteIcon,
  EditIcon,
  EmergencyIcon,
  RestoreIcon,
  ReturnIcon,
  SaveIcon,
  SearchIcon,
  ServeIcon,
  ServingIcon,
  SortAscIcon,
  SortDescIcon,
  UrgentIcon,
  VoidIcon,
  WaitingIcon,
  type LucideIcon,
} from '@/lib/icons';
import type { QueueCommand, QueueTicket, Staff } from './queue-types';

const SORTS = [
  'ticket',
  'priority',
  'userType',
  'queueType',
  'datetime',
  'status',
  'doctorName',
] as const;
type Sort = (typeof SORTS)[number];
const HEADERS = [
  'Ticket',
  'Priority',
  'Patient',
  'Service',
  'Issued',
  'Status',
  'Assigned staff',
];
const STATUS_LABEL = {
  WAITING: 'Waiting',
  SERVING: 'Serving',
  COMPLETED: 'Completed',
  VOIDED: 'Voided',
};
const STATUS_ICON: Record<keyof typeof STATUS_LABEL, LucideIcon> = {
  WAITING: WaitingIcon,
  SERVING: ServingIcon,
  COMPLETED: CompleteIcon,
  VOIDED: VoidIcon,
};
const PRIORITY_ICON = { URGENT: UrgentIcon, EMERGENCY: EmergencyIcon };
const PRIORITY_LABEL = { URGENT: 'Urgent', EMERGENCY: 'Emergency' };
const staffLabel = (person: Staff) =>
  `${person.name} · ${person.specialization}`;
const STATUS_ORDER = ['WAITING', 'SERVING', 'COMPLETED', 'VOIDED'] as const;
const PRIORITY_ORDER = { EMERGENCY: 0, URGENT: 1 };
const statusOf = (row: QueueTicket) => row.status ?? 'WAITING';
const priorityRank = (row: QueueTicket) =>
  row.priority ? PRIORITY_ORDER[row.priority] : 2;

/** "20:41" from the stored local timestamp, shown as "8:41 PM". */
function clockTime(datetime: string) {
  const hours = Number(datetime.slice(11, 13));
  return `${hours % 12 || 12}:${datetime.slice(14, 16)} ${hours < 12 ? 'AM' : 'PM'}`;
}
const numericCode = new Intl.Collator('en', { numeric: true });
const PAGE_SIZES = [15, 25, 50, 100];

type Props = {
  tickets: QueueTicket[];
  staff: Staff[];
  canEdit: boolean;
  canAssign: boolean;
  busy: boolean;
  run: (command: QueueCommand) => Promise<boolean>;
  confirmTicket: (ticket: QueueTicket, kind: 'void' | 'restore') => void;
};

function compare(a: QueueTicket, b: QueueTicket, field: Sort) {
  if (field === 'ticket') {
    return numericCode.compare(
      a.ticket.match(/\d+$/)?.[0] ?? '',
      b.ticket.match(/\d+$/)?.[0] ?? '',
    );
  }
  if (field === 'status') {
    return (
      STATUS_ORDER.indexOf(statusOf(a)) - STATUS_ORDER.indexOf(statusOf(b))
    );
  }
  return (a[field] ?? '').localeCompare(
    b[field] ?? '',
  );
}

function IconAction({
  label,
  icon,
  variant = 'default',
  disabled,
  onClick,
}: {
  label: string;
  icon: LucideIcon;
  variant?: 'default' | 'outline' | 'destructive';
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <Tooltip label={label}>
      <Button
        size="icon-sm"
        variant={variant}
        aria-label={label}
        disabled={disabled}
        onClick={onClick}
      >
        <Icon icon={icon} />
      </Button>
    </Tooltip>
  );
}

export function QueueTable({
  tickets,
  staff,
  canEdit,
  canAssign,
  busy,
  run,
  confirmTicket,
}: Props) {
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<{ field: Sort; desc: boolean }>({
    field: 'status',
    desc: false,
  });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZES[0]);
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const term = search.trim().toLowerCase();
  const rows = tickets
    .filter((row) =>
      [
        row.ticket,
        row.priority,
        row.userType,
        row.queueType,
        row.status ?? 'WAITING',
        row.doctorName,
        row.doctorType,
      ].some((field) => field?.toLowerCase().includes(term)),
    )
    .sort(
      (a, b) =>
        (sort.desc ? -1 : 1) * compare(a, b, sort.field) ||
        (sort.field === 'status' ? priorityRank(a) - priorityRank(b) : 0) ||
        a.datetime.localeCompare(b.datetime) ||
        a.id - b.id,
    );
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const current = Math.min(page, pages);

  async function submit(command: QueueCommand, id: number) {
    if (await run(command)) {
      setDrafts((previous) => {
        const next = { ...previous };
        delete next[id];
        return next;
      });
    }
  }

  return (
    <section aria-labelledby="queue-tickets" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="queue-tickets" className="text-lg font-semibold">
          Today’s tickets
        </h2>
        <div className="relative w-full sm:w-64">
          <Icon
            icon={SearchIcon}
            className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            className="pl-8"
            aria-label="Search tickets"
            placeholder="Search tickets…"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
          />
        </div>
      </div>
      <div className="overflow-hidden rounded-xl border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              {SORTS.map((field, index) => (
                <TableHead
                  key={field}
                  aria-sort={
                    sort.field === field
                      ? sort.desc
                        ? 'descending'
                        : 'ascending'
                      : undefined
                  }
                >
                  <button
                    type="button"
                    className="rounded px-1 py-1 hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
                    onClick={() => {
                      setSort({
                        field,
                        desc: field === sort.field && !sort.desc,
                      });
                      setPage(1);
                    }}
                  >
                    {HEADERS[index]}{' '}
                    {sort.field === field && (
                      <Icon
                        icon={sort.desc ? SortDescIcon : SortAscIcon}
                        size="sm"
                        className="inline"
                      />
                    )}
                  </button>
                </TableHead>
              ))}
              {canEdit && <TableHead>Actions</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={canEdit ? 8 : 7}
                  className="h-24 text-center text-muted-foreground"
                >
                  {term
                    ? 'No tickets match this search.'
                    : 'No tickets issued today.'}
                </TableCell>
              </TableRow>
            )}
            {rows
              .slice((current - 1) * pageSize, current * pageSize)
              .map((row, index, visible) => {
                const status = statusOf(row);
                const groupStart =
                  sort.field === 'status' &&
                  (index === 0 || statusOf(visible[index - 1]) !== status);
                const matches = staff.filter(
                  (person) =>
                    person.name === row.doctorName &&
                    person.specialization === row.doctorType,
                );
                const existing =
                  matches.length === 1 ? String(matches[0].id) : '';
                const pending = drafts[row.id] ?? existing;
                const changed =
                  staff.some((person) => String(person.id) === pending) &&
                  pending !== existing;
                return (
                  <Fragment key={row.id}>
                  {groupStart && (
                    <TableRow className="bg-muted/40 hover:bg-muted/40">
                      <TableCell
                        colSpan={canEdit ? 8 : 7}
                        className="py-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase"
                      >
                        <span className="flex items-center gap-1.5">
                          <Icon icon={STATUS_ICON[status]} size="sm" />
                          {STATUS_LABEL[status]} ·{' '}
                          {rows.filter((r) => statusOf(r) === status).length}
                        </span>
                      </TableCell>
                    </TableRow>
                  )}
                  <TableRow>
                    <TableCell className="font-mono font-semibold">
                      {row.ticket}
                    </TableCell>
                    <TableCell>
                      {row.priority && (
                        <Badge variant="outline">
                          <Icon icon={PRIORITY_ICON[row.priority]} />
                          {PRIORITY_LABEL[row.priority]}
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell>{row.userType}</TableCell>
                    <TableCell>{row.queueType}</TableCell>
                    <TableCell>
                      <time dateTime={row.datetime}>
                        {clockTime(row.datetime)}
                      </time>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="h-6 px-2.5">
                        <Icon icon={STATUS_ICON[status]} />
                        {STATUS_LABEL[status]}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {row.doctorName && (
                        <div className="mb-1">
                          {row.doctorName}{' '}
                          <span className="text-xs text-muted-foreground">
                            {row.doctorType}
                          </span>
                        </div>
                      )}
                      {canAssign && status === 'SERVING' && staff.length > 0 ? (
                        <div className="grid gap-1">
                        <div className="flex items-center gap-1">
                          <Combobox
                            className="w-56"
                            aria-label={`Staff for ${row.ticket}`}
                            placeholder="Select staff"
                            emptyText="No matching staff."
                            items={staff}
                            value={
                              staff.find(
                                (person) => String(person.id) === pending,
                              ) ?? null
                            }
                            getLabel={staffLabel}
                            getKey={(person) => person.id}
                            disabled={busy}
                            onValueChange={(person) =>
                              setDrafts({
                                ...drafts,
                                [row.id]: person ? String(person.id) : '',
                              })
                            }
                          />
                          <Tooltip label={`Save staff for ${row.ticket}`}>
                            <Button
                              size="icon"
                              variant={changed ? 'default' : 'outline'}
                              aria-label={`Save staff for ${row.ticket}`}
                              disabled={busy || !changed}
                              onClick={() =>
                                void submit(
                                  {
                                    kind: 'assign',
                                    ticketId: row.id,
                                    doctorId: Number(pending),
                                  },
                                  row.id,
                                )
                              }
                            >
                              <Icon icon={SaveIcon} />
                            </Button>
                          </Tooltip>
                        </div>
                          {changed && (
                            <p className="flex items-center gap-1 text-xs text-muted-foreground">
                              <Icon icon={EditIcon} size="xs" />
                              Unsaved change
                            </p>
                          )}
                        </div>
                      ) : !row.doctorName ? (
                        <span className="text-muted-foreground">—</span>
                      ) : null}
                    </TableCell>
                    {canEdit && (
                      <TableCell>
                        <div className="flex gap-1">
                          {status === 'WAITING' && (
                            <IconAction
                              label={`Serve ${row.ticket}`}
                              icon={ServeIcon}
                              disabled={busy}
                              onClick={() =>
                                void submit(
                                  { kind: 'status', ticketId: row.id, status: 'SERVING' },
                                  row.id,
                                )
                              }
                            />
                          )}
                          {status === 'SERVING' && (
                            <IconAction
                              label={`Complete ${row.ticket}`}
                              icon={CompleteIcon}
                              disabled={busy}
                              onClick={() =>
                                void submit(
                                  { kind: 'status', ticketId: row.id, status: 'COMPLETED' },
                                  row.id,
                                )
                              }
                            />
                          )}
                          {(status === 'SERVING' || status === 'COMPLETED') && (
                            <IconAction
                              label={`Return ${row.ticket} to waiting`}
                              icon={ReturnIcon}
                              variant="outline"
                              disabled={busy}
                              onClick={() =>
                                void submit(
                                  { kind: 'status', ticketId: row.id, status: 'WAITING' },
                                  row.id,
                                )
                              }
                            />
                          )}
                          {(status === 'WAITING' || status === 'SERVING') && (
                            <IconAction
                              label={`Void ${row.ticket}`}
                              icon={VoidIcon}
                              variant="destructive"
                              disabled={busy}
                              onClick={() => confirmTicket(row, 'void')}
                            />
                          )}
                          {status === 'VOIDED' && (
                            <IconAction
                              label={`Restore ${row.ticket}`}
                              icon={RestoreIcon}
                              variant="outline"
                              disabled={busy}
                              onClick={() => confirmTicket(row, 'restore')}
                            />
                          )}
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                  </Fragment>
                );
              })}
          </TableBody>
        </Table>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
        <p>
          {rows.length === 0
            ? 'No tickets'
            : `${(current - 1) * pageSize + 1}–${Math.min(rows.length, current * pageSize)} of ${rows.length}`}
        </p>
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2">
            Rows per page
            <NativeSelect
              className="w-20"
              value={pageSize}
              onChange={(event) => {
                setPageSize(Number(event.target.value));
                setPage(1);
              }}
            >
              {PAGE_SIZES.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </NativeSelect>
          </label>
          <span>
            Page {current} of {pages}
          </span>
          <div className="flex gap-1">
            <Tooltip label="Previous page">
              <Button
                size="icon"
                variant="outline"
                aria-label="Previous page"
                disabled={current === 1}
                onClick={() => setPage(current - 1)}
              >
                <Icon icon={ChevronLeftIcon} />
              </Button>
            </Tooltip>
            <Tooltip label="Next page">
              <Button
                size="icon"
                variant="outline"
                aria-label="Next page"
                disabled={current === pages}
                onClick={() => setPage(current + 1)}
              >
                <Icon icon={ChevronRightIcon} />
              </Button>
            </Tooltip>
          </div>
        </div>
      </div>
    </section>
  );
}
