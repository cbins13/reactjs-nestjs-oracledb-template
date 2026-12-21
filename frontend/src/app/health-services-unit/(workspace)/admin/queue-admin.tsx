'use client';

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import { PageHeader } from '@/components/admin/page-header';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { executeQueueCommand, previewBulkVoid } from './actions';
import { PriorityTicket } from './priority-ticket';
import { QueueTable } from './queue-table';
import type {
  ConsultationStats,
  QueueCommand,
  QueueSnapshot,
  QueueStatus,
  QueueTicket,
  Staff,
} from './queue-types';

type Confirmation = {
  title: string;
  description: string;
  command: QueueCommand;
  codes?: string[];
};
type QueueData = {
  tickets?: QueueTicket[];
  status?: QueueStatus;
  stats?: ConsultationStats;
  staff?: Staff[];
};
type Permissions = {
  canEdit: boolean;
  canAssign: boolean;
  canIssuePriority: boolean;
};

const POLL_INTERVAL = 15_000;

export function QueueAdmin({
  canEdit,
  canAssign,
  canIssuePriority,
}: Permissions) {
  const [data, setData] = useState<QueueData>({});
  const [loadError, setLoadError] = useState('');
  const [accessLost, setAccessLost] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ text: string; error?: boolean }>();
  const [limits, setLimits] = useState<{ am: string; pm: string }>();
  const [confirmation, setConfirmation] = useState<Confirmation>();
  const refreshRequest = useRef<AbortController | null>(null);
  const mutation = useRef(false);

  const refresh = useCallback(
    async (replace = false) => {
      if (refreshRequest.current) {
        if (!replace) return;
        refreshRequest.current.abort();
      }
      const controller = new AbortController();
      refreshRequest.current = controller;
      setRefreshing(true);
      try {
        const response = await fetch(
          '/health-services-unit/admin/data',
          {
            cache: 'no-store',
            signal: AbortSignal.any([
              controller.signal,
              AbortSignal.timeout(12_000),
            ]),
          },
        );
        if (
          response.redirected ||
          response.status === 401 ||
          response.status === 403
        ) {
          setData({});
          setAccessLost(true);
          setLoadError(
            'Your access to the HSU queue has expired. Reload the workspace to continue.',
          );
          return;
        }
        if (!response.ok) throw new Error();
        const snapshot: QueueSnapshot = await response.json();
        if (controller.signal.aborted) return;
        if (
          !snapshot.tickets.ok &&
          [401, 403].includes(snapshot.tickets.status)
        ) {
          setData({});
          setAccessLost(true);
          setLoadError(snapshot.tickets.error);
          return;
        }
        setAccessLost(false);
        setData((previous) => ({
          tickets: snapshot.tickets.ok
            ? snapshot.tickets.data.tickets
            : previous.tickets,
          status: snapshot.status.ok
            ? snapshot.status.data.status
            : previous.status,
          stats: snapshot.stats?.ok ? snapshot.stats.data : previous.stats,
          staff: snapshot.staff?.ok
            ? snapshot.staff.data.staff
            : snapshot.staff && ![401, 403].includes(snapshot.staff.status)
              ? previous.staff
              : undefined,
        }));
        const failures = [
          !snapshot.tickets.ok && 'tickets',
          !snapshot.status.ok && 'queue status',
          snapshot.stats && !snapshot.stats.ok && 'consultation limits',
          snapshot.staff && !snapshot.staff.ok && 'staff choices',
        ].filter(Boolean);
        setLoadError(
          failures.length ? `Could not refresh ${failures.join(', ')}.` : '',
        );
      } catch {
        if (!controller.signal.aborted)
          setLoadError(
            'Could not refresh the HSU queue. Try refreshing again.',
          );
      } finally {
        if (refreshRequest.current === controller) {
          refreshRequest.current = null;
          setRefreshing(false);
        }
      }
    },
    [],
  );

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => {
      if (!mutation.current) void refresh();
    }, POLL_INTERVAL);
    return () => {
      window.clearInterval(timer);
      const request = refreshRequest.current;
      refreshRequest.current = null;
      request?.abort();
    };
  }, [refresh]);

  async function withMutation(work: () => Promise<boolean>) {
    if (mutation.current) return false;
    mutation.current = true;
    setBusy(true);
    setNotice(undefined);
    try {
      return await work();
    } catch {
      setNotice({
        text: 'The request could not be confirmed. Refresh the queue and try again.',
        error: true,
      });
      return false;
    } finally {
      mutation.current = false;
      setBusy(false);
    }
  }

  function run(command: QueueCommand) {
    return withMutation(async () => {
      const result = await executeQueueCommand(command);
      setNotice(
        result.ok
          ? { text: result.message }
          : { text: result.error, error: true },
      );
      if (result.ok) {
        if (command.kind === 'limits') setLimits(undefined);
        await refresh(true);
      }
      return result.ok;
    });
  }

  function confirmTicket(row: QueueTicket, kind: 'void' | 'restore') {
    const morning = Number(row.datetime.slice(11, 13)) < 12;
    const usage = morning ? data.stats?.am : data.stats?.pm;
    const over =
      row.queueType === 'Consultation' && data.stats?.configured && usage?.full;
    setConfirmation({
      title: `${kind === 'void' ? 'Void' : 'Restore'} ${row.ticket}?`,
      description:
        kind === 'void'
          ? 'This ticket will be kept in today’s history and removed from the active queue.'
          : over
            ? `The original ${morning ? 'AM' : 'PM'} consultation session is full. Restoring this ticket will put it back in waiting above the limit.`
            : 'The ticket will return to waiting with its original issue time.',
      command: { kind, ticketId: row.id },
    });
  }

  function bulkPreview() {
    return withMutation(async () => {
      const result = await previewBulkVoid();
      if (!result.ok) {
        setNotice({ text: result.error, error: true });
      } else if (result.data.tickets.length === 0) {
        setNotice({
          text: 'No waiting normal tickets from an ended session are eligible.',
        });
      } else {
        setConfirmation({
          title: 'Void unserved tickets?',
          description:
            'The queue will recheck these tickets when you confirm. Tickets already served or changed will be skipped.',
          command: {
            kind: 'bulk',
            ticketIds: result.data.tickets.map(({ id }) => id),
          },
          codes: result.data.tickets.map(({ ticket }) => ticket),
        });
      }
      return result.ok;
    });
  }

  const { stats, tickets, status, staff } = data;
  const fields = limits ?? {
    am: stats ? String(stats.am.limit) : '',
    pm: stats ? String(stats.pm.limit) : '',
  };
  const validLimits =
    /^\d{1,3}$/.test(fields.am) && /^\d{1,3}$/.test(fields.pm);

  function saveLimits(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!validLimits || !stats?.configured) return;
    const command = {
      kind: 'limits',
      amLimit: Number(fields.am),
      pmLimit: Number(fields.pm),
    } as const;
    if (command.amLimit < stats.am.count || command.pmLimit < stats.pm.count) {
      setConfirmation({
        title: 'Save limits below today’s usage?',
        description:
          'Existing tickets will be kept. Additional consultations in a full session will be blocked.',
        command,
      });
    } else void run(command);
  }

  const totals = { WAITING: 0, SERVING: 0, COMPLETED: 0, VOIDED: 0 };
  for (const row of tickets ?? []) totals[row.status ?? 'WAITING']++;

  return (
    <>
      <PageHeader
        title="Admin"
        description="Manage the Health Services Unit queue."
        actions={
          <Button
            variant="outline"
            disabled={refreshing}
            onClick={() => void refresh(true)}
          >
            {refreshing ? 'Refreshing…' : 'Refresh'}
          </Button>
        }
      />
      {loadError && (
        <p
          role="alert"
          className="rounded-lg border bg-card p-3 text-sm text-destructive"
        >
          {loadError}
        </p>
      )}
      {notice && (
        <p
          role={notice.error ? 'alert' : 'status'}
          className={`break-words rounded-lg border bg-card p-3 text-sm ${notice.error ? 'text-destructive' : ''}`}
        >
          {notice.text}
        </p>
      )}
      {!accessLost && (
        <>
          <section
            aria-label="Queue totals"
            className="grid grid-cols-2 gap-3 md:grid-cols-4"
          >
            {[
              ['Waiting', totals.WAITING],
              ['Serving', totals.SERVING],
              ['Completed', totals.COMPLETED],
              ['Total today', tickets?.length],
            ].map(([label, count]) => (
              <div key={label} className="rounded-xl border bg-card p-4">
                <p className="text-sm text-muted-foreground">{label}</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums">
                  {tickets ? count : '—'}
                </p>
              </div>
            ))}
          </section>

          <div className="grid gap-3 lg:grid-cols-2">
            <section className="space-y-3 rounded-xl border bg-card p-4">
              <h2 className="text-base font-semibold">Queue availability</h2>
              <p className="text-sm text-muted-foreground">
                {status
                  ? status === 'ACTIVE'
                    ? 'Public issuance is active.'
                    : 'Public issuance is paused.'
                  : 'Queue status unavailable.'}
              </p>
              <div className="flex flex-wrap gap-2">
                {canEdit && (
                  <>
                    <Button
                      variant="outline"
                      disabled={busy || !status}
                      onClick={() =>
                        status &&
                        void run({
                          kind: 'toggle',
                          status: status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE',
                        })
                      }
                    >
                      {status === 'INACTIVE' ? 'Resume queue' : 'Pause queue'}
                    </Button>
                    <Button
                      variant="outline"
                      disabled={busy || !status}
                      onClick={() =>
                        setConfirmation({
                          title: 'Reset queue counter?',
                          description:
                            'Existing tickets and consultation counts will be kept. The next number still follows today’s highest saved number.',
                          command: { kind: 'reset' },
                        })
                      }
                    >
                      Reset Queue
                    </Button>
                    <Button
                      variant="outline"
                      disabled={busy || !tickets}
                      onClick={() => void bulkPreview()}
                    >
                      Void Unserved Tickets
                    </Button>
                  </>
                )}
                {canIssuePriority && (
                  <PriorityTicket
                    onSaved={(ticket) => {
                      setNotice({ text: `Priority ticket ${ticket} saved.` });
                      void refresh(true);
                    }}
                  />
                )}
              </div>
            </section>
            <section className="space-y-3 rounded-xl border bg-card p-4">
              <h2 className="text-base font-semibold">Consultation limits</h2>
              {stats && !stats.configured && (
                <p className="text-sm text-destructive">
                  Consultation limits are not configured.
                </p>
              )}
              <form
                className="flex flex-wrap items-end gap-3"
                onSubmit={saveLimits}
              >
                {(['am', 'pm'] as const).map((session) => (
                  <label key={session} className="grid gap-1 text-sm">
                    <span>
                      {session.toUpperCase()} ·{' '}
                      {stats
                        ? `${stats[session].count} / ${stats[session].limit} issued`
                        : 'Unavailable'}
                    </span>
                    <Input
                      className="w-24"
                      type="number"
                      min={0}
                      max={999}
                      step={1}
                      required
                      aria-label={`${session.toUpperCase()} consultation limit`}
                      value={fields[session]}
                      disabled={!canEdit || busy || !stats?.configured}
                      onChange={(event) =>
                        setLimits({
                          ...fields,
                          [session]: event.target.value,
                        })
                      }
                    />
                  </label>
                ))}
                {canEdit && (
                  <Button
                    type="submit"
                    disabled={
                      busy || !limits || !validLimits || !stats?.configured
                    }
                  >
                    Save limits
                  </Button>
                )}
              </form>
            </section>
          </div>
          {canAssign && staff?.length === 0 && (
            <p className="text-sm text-muted-foreground">
              The staff directory has no assignable entries.
            </p>
          )}
          {tickets ? (
            <QueueTable
              tickets={tickets}
              staff={staff ?? []}
              canEdit={canEdit}
              canAssign={canAssign}
              busy={busy}
              run={run}
              confirmTicket={confirmTicket}
            />
          ) : (
            refreshing && (
              <p role="status" className="text-sm text-muted-foreground">
                Loading today’s tickets…
              </p>
            )
          )}
        </>
      )}

      <Dialog
        open={Boolean(confirmation)}
        onOpenChange={(open) => {
          if (!open && !busy) setConfirmation(undefined);
        }}
      >
        {confirmation && (
          <DialogContent showCloseButton={!busy}>
            <DialogHeader>
              <DialogTitle>{confirmation.title}</DialogTitle>
              <DialogDescription>{confirmation.description}</DialogDescription>
            </DialogHeader>
            {confirmation.codes && (
              <p className="max-h-32 overflow-y-auto break-words rounded-md border p-2 font-mono">
                {confirmation.codes.join(', ')}
              </p>
            )}
            <DialogFooter>
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => setConfirmation(undefined)}
              >
                Cancel
              </Button>
              <Button
                disabled={busy}
                onClick={() => {
                  const { command } = confirmation;
                  setConfirmation(undefined);
                  void run(command);
                }}
              >
                Confirm
              </Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}
