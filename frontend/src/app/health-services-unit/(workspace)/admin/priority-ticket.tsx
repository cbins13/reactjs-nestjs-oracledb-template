'use client';

import { useRef, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { NativeSelect } from '@/components/ui/native-select';
import {
  PATIENT_TYPES,
  PURPOSES,
  type Selection,
  type TicketDraft,
} from '../../kiosk-issuance';
import { printTicket } from '../../print-ticket';
import { reservePriorityTicket, savePriorityTicket } from './actions';
import type { Priority } from './queue-types';

export function PriorityTicket({
  onSaved,
}: {
  onSaved: (ticket: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [userType, setUserType] = useState<Selection['userType']>('Student');
  const [queueType, setQueueType] =
    useState<Selection['queueType']>('Consultation');
  const [priority, setPriority] = useState<Priority>('URGENT');
  const [draft, setDraft] = useState<
    (TicketDraft & { displayTime: Date }) | null
  >(null);
  const [busy, setBusy] = useState(false);
  const [printing, setPrinting] = useState(false);
  const [printed, setPrinted] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(false);

  function close() {
    setOpen(false);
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

  function reserve(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (draft) return;
    void run(async () => {
      const result = await reservePriorityTicket({ userType, queueType });
      if (!result.ok) setError(result.error);
      else
        setDraft({
          ...result.data,
          userType,
          queueType,
          displayTime: new Date(),
        });
    });
  }

  function print() {
    if (!draft || printing) return;
    setPrinting(true);
    setError('');
    try {
      printTicket({ ...draft, priority }, () => setPrinting(false));
      setPrinted(true);
    } catch {
      setError('Printing could not start. Try printing this ticket again.');
    }
  }

  function save() {
    if (!draft || !printed || printing) return;
    void run(async () => {
      const { userType, queueType, ticket, reservationKey } = draft;
      const result = await savePriorityTicket(
        { userType, queueType, ticket, reservationKey },
        priority,
      );
      if (!result.ok) setError(result.error);
      else {
        onSaved(result.data.ticket);
        close();
      }
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) setOpen(true);
        else if (!draft && !busy) close();
      }}
    >
      <DialogTrigger render={<Button variant="outline" />}>
        Priority ticket
      </DialogTrigger>
      <DialogContent showCloseButton={!draft && !busy}>
        <DialogHeader>
          <DialogTitle>Issue a priority ticket</DialogTitle>
          <DialogDescription>
            {draft
              ? 'Print this ticket, then confirm whether to save it to the queue.'
              : 'Choose a patient type, service, and priority.'}
          </DialogDescription>
        </DialogHeader>
        {draft ? (
          <div className="rounded-lg border p-3">
            <p className="font-mono text-xl font-semibold">{draft.ticket}</p>
            <p className="text-sm text-muted-foreground">
              {draft.userType} · {draft.queueType} · {priority}
            </p>
          </div>
        ) : (
          <form id="reserve-priority" className="grid gap-3" onSubmit={reserve}>
            <label className="grid gap-1">
              Patient type
              <NativeSelect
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
            <label className="grid gap-1">
              Service
              <NativeSelect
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
            <label className="grid gap-1">
              Priority
              <NativeSelect
                value={priority}
                disabled={busy}
                onChange={(event) =>
                  setPriority(event.target.value as Priority)
                }
              >
                <option value="URGENT">Urgent</option>
                <option value="EMERGENCY">Emergency</option>
              </NativeSelect>
            </label>
          </form>
        )}
        {error && (
          <p role="alert" className="text-destructive">
            {error}
          </p>
        )}
        <DialogFooter>
          {draft ? (
            <>
              <Button
                variant="outline"
                disabled={busy || printing}
                onClick={close}
              >
                Discard
              </Button>
              <Button
                variant="outline"
                disabled={busy || printing}
                onClick={print}
              >
                {printed ? 'Print again' : 'Print Ticket'}
              </Button>
              <Button disabled={busy || printing || !printed} onClick={save}>
                {busy ? 'Saving…' : 'Save ticket'}
              </Button>
            </>
          ) : (
            <Button type="submit" form="reserve-priority" disabled={busy}>
              {busy ? 'Reserving…' : 'Reserve ticket'}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
