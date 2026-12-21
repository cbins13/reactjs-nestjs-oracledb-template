'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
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
const numericCode = new Intl.Collator('en', { numeric: true });
const PAGE_SIZE = 15;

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
  return (a[field] ?? (field === 'status' ? 'WAITING' : '')).localeCompare(
    b[field] ?? (field === 'status' ? 'WAITING' : ''),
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
    desc: true,
  });
  const [page, setPage] = useState(1);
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
        a.datetime.localeCompare(b.datetime) ||
        a.id - b.id,
    );
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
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
        <Input
          className="w-full sm:w-64"
          aria-label="Search tickets"
          placeholder="Search tickets…"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
        />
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
                      <span aria-hidden="true">{sort.desc ? '↓' : '↑'}</span>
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
              .slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE)
              .map((row) => {
                const status = row.status ?? 'WAITING';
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
                  <TableRow key={row.id}>
                    <TableCell className="font-mono font-semibold">
                      {row.ticket}
                    </TableCell>
                    <TableCell>{row.priority ?? 'Normal'}</TableCell>
                    <TableCell>{row.userType}</TableCell>
                    <TableCell>{row.queueType}</TableCell>
                    <TableCell>
                      <time dateTime={row.datetime}>
                        {row.datetime.slice(11, 16)}
                      </time>
                    </TableCell>
                    <TableCell>
                      <span className="rounded-full border px-2 py-1 text-xs font-medium">
                        {STATUS_LABEL[status]}
                      </span>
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
                        <div className="flex items-center gap-1">
                          <NativeSelect
                            className="w-36"
                            aria-label={`Staff for ${row.ticket}`}
                            value={pending}
                            disabled={busy}
                            onChange={(event) =>
                              setDrafts({
                                ...drafts,
                                [row.id]: event.target.value,
                              })
                            }
                          >
                            <option value="">Select staff</option>
                            {staff.map((person) => (
                              <option key={person.id} value={person.id}>
                                {person.name} · {person.specialization}
                              </option>
                            ))}
                          </NativeSelect>
                          <Button
                            size="sm"
                            variant="outline"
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
                            Save
                          </Button>
                        </div>
                      ) : !row.doctorName ? (
                        <span className="text-muted-foreground">—</span>
                      ) : null}
                    </TableCell>
                    {canEdit && (
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {status === 'WAITING' && (
                            <Button
                              size="sm"
                              disabled={busy}
                              onClick={() =>
                                void submit(
                                  {
                                    kind: 'status',
                                    ticketId: row.id,
                                    status: 'SERVING',
                                  },
                                  row.id,
                                )
                              }
                            >
                              Serve
                            </Button>
                          )}
                          {status === 'SERVING' && (
                            <Button
                              size="sm"
                              disabled={busy}
                              onClick={() =>
                                void submit(
                                  {
                                    kind: 'status',
                                    ticketId: row.id,
                                    status: 'COMPLETED',
                                  },
                                  row.id,
                                )
                              }
                            >
                              Complete
                            </Button>
                          )}
                          {(status === 'SERVING' || status === 'COMPLETED') && (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={busy}
                              onClick={() =>
                                void submit(
                                  {
                                    kind: 'status',
                                    ticketId: row.id,
                                    status: 'WAITING',
                                  },
                                  row.id,
                                )
                              }
                            >
                              Return to waiting
                            </Button>
                          )}
                          {(row.status === 'WAITING' || row.status === 'SERVING') && (
                            <Button
                              size="sm"
                              variant="destructive"
                              disabled={busy}
                              onClick={() => confirmTicket(row, 'void')}
                            >
                              Void
                            </Button>
                          )}
                          {status === 'VOIDED' && (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={busy}
                              onClick={() => confirmTicket(row, 'restore')}
                            >
                              Restore
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                );
              })}
          </TableBody>
        </Table>
      </div>
      {pages > 1 && (
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">
            Page {current} of {pages} · {rows.length} tickets
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              disabled={current === 1}
              onClick={() => setPage(current - 1)}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              disabled={current === pages}
              onClick={() => setPage(current + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
