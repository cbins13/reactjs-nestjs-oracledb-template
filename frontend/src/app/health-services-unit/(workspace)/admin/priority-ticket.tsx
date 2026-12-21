'use client';

import { useRef, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { NativeSelect } from '@/components/ui/native-select';
import {
  CloseIcon,
  EmergencyIcon,
  PrintIcon,
  SaveIcon,
  UrgentIcon,
} from '@/lib/icons';
import { cn } from '@/lib/utils';
import {
  PATIENT_TYPES,
  PURPOSES,
  type Selection,
  type TicketDraft,
} from '../../kiosk-issuance';
import { printTicket } from '../../print-ticket';
import { reservePriorityTicket, savePriorityTicket } from './actions';
import type { Priority } from './queue-types';

const PRIORITIES = [
  { value: 'URGENT', label: 'Urgent', icon: UrgentIcon },
  { value: 'EMERGENCY', label: 'Emergency', icon: EmergencyIcon },
] as const;

type Draft = TicketDraft & { displayTime: Date; priority: Priority };

/**
 * Inline priority ticket form. "Generate & Print" reserves a number and prints it
 * straight away; the ticket only joins the queue once the operator confirms it was
 * printed with "Save to queue".
 */
export function PriorityTicket({
  onSaved,
}: {
  onSaved: (ticket: string) => void;
}) {
  const [userType, setUserType] = useState<Selection['userType']>('Student');
  const [queueType, setQueueType] =
    useState<Selection['queueType']>('Consultation');
  const [priority, setPriority] = useState<Priority>('URGENT');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [printing, setPrinting] = useState(false);
  const [printed, setPrinted] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(false);

  function discard() {
    setDraft(null);
    setPrinted(false);
    setError('');
  }

  async function run(work: () => Promise<void>) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError('');
    try {
      await work();
    } catch {
      setError('The request could not be confirmed. Please try again.');
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  function print(target: Draft) {
    if (printing) return;
    setPrinting(true);
    setError('');
    try {
      printTicket(target, () => setPrinting(false));
      setPrinted(true);
    } catch {
      setPrinting(false);
      setError('Printing could not start. Try printing this ticket again.');
    }
  }

  function generate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (draft) return;
    void run(async () => {
      const result = await reservePriorityTicket({ userType, queueType });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      const next = {
        ...result.data,
        userType,
        queueType,
        priority,
        displayTime: new Date(),
      };
      setDraft(next);
      print(next);
    });
  }

  function save() {
    if (!draft || !printed || printing) return;
    void run(async () => {
      const { userType, queueType, ticket, reservationKey } = draft;
      const result = await savePriorityTicket(
        { userType, queueType, ticket, reservationKey },
        draft.priority,
      );
      if (!result.ok) setError(result.error);
      else {
        onSaved(result.data.ticket);
        discard();
      }
    });
  }

  return (
    <section className="space-y-3 rounded-xl border bg-card p-4">
      <div>
        <h2 className="flex items-center gap-1.5 text-base font-semibold">
          <Icon icon={EmergencyIcon} />
          Generate priority ticket
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Creates an urgent or emergency ticket from the kiosk number series.
          Priority tickets are called ahead of normal waiting tickets.
        </p>
      </div>

      {draft ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3">
          <div>
            <p className="font-mono text-xl font-semibold">{draft.ticket}</p>
            <p className="text-sm text-muted-foreground">
              {draft.userType} · {draft.queueType} ·{' '}
              {draft.priority === 'URGENT' ? 'Urgent' : 'Emergency'}
            </p>
            <p className="mt-1 text-sm">
              {printed
                ? 'Printed. Save it to the queue once the ticket is in hand.'
                : 'Print this ticket, then save it to the queue.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              disabled={busy || printing}
              onClick={discard}
            >
              <Icon icon={CloseIcon} />
              Discard
            </Button>
            <Button
              variant="outline"
              disabled={busy || printing}
              onClick={() => print(draft)}
            >
              <Icon icon={PrintIcon} />
              {printed ? 'Print again' : 'Print ticket'}
            </Button>
            <Button disabled={busy || printing || !printed} onClick={save}>
              <Icon icon={SaveIcon} />
              {busy ? 'Saving…' : 'Save to queue'}
            </Button>
          </div>
        </div>
      ) : (
        <form className="flex flex-wrap items-end gap-3" onSubmit={generate}>
          <label className="grid gap-1 text-sm">
            Patient type
            <NativeSelect
              className="w-40"
              value={userType}
              disabled={busy}
              onChange={(event) =>
                setUserType(event.target.value as Selection['userType'])
              }
            >
              {PATIENT_TYPES.map((type) => (
                <option key={type}>{type}</option>
              ))}
            </NativeSelect>
          </label>
          <label className="grid gap-1 text-sm">
            Service
            <NativeSelect
              className="w-44"
              value={queueType}
              disabled={busy}
              onChange={(event) =>
                setQueueType(event.target.value as Selection['queueType'])
              }
            >
              {PURPOSES.map((purpose) => (
                <option key={purpose}>{purpose}</option>
              ))}
            </NativeSelect>
          </label>
          <div className="grid gap-1 text-sm">
            <span id="priority-level">Priority</span>
            <div
              role="radiogroup"
              aria-labelledby="priority-level"
              className="flex overflow-hidden rounded-lg border"
            >
              {PRIORITIES.map(({ value, label, icon }) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={priority === value}
                  disabled={busy}
                  onClick={() => setPriority(value)}
                  className={cn(
                    'flex h-8 items-center gap-1.5 px-3 text-sm font-medium outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50',
                    priority === value
                      ? 'bg-primary text-primary-foreground'
                      : 'hover:bg-muted',
                  )}
                >
                  <Icon icon={icon} size="sm" />
                  {label}
                </button>
              ))}
            </div>
          </div>
          <Button type="submit" disabled={busy}>
            <Icon icon={PrintIcon} />
            {busy ? 'Generating…' : 'Generate & Print'}
          </Button>
        </form>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </section>
  );
}
