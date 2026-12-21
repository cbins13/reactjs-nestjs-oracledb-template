export const PATIENT_TYPES = ['Student', 'Employee'] as const;
export const PURPOSES = [
  'Consultation',
  'Follow-up',
  'Physical Exam',
  'Vaccine',
  'Dental',
] as const;

export type Selection = {
  userType: (typeof PATIENT_TYPES)[number];
  queueType: (typeof PURPOSES)[number];
};
type Reservation = { ticket: string; reservationKey: string };
export type TicketDraft = Selection & Reservation;
export type SavedTicket = Selection & { ticket: string; displayTime: Date };
export type QueueStatus = 'ACTIVE' | 'INACTIVE';

type Failure = { ok: false; status: number; message: string; code?: string };
export type Result<T> = { ok: true; data: T } | Failure;
type Attempts = {
  status: () => Promise<Result<QueueStatus>>;
  reserve: (selection: Selection) => Promise<Result<Reservation>>;
  save: (draft: TicketDraft) => Promise<Result<{ ticket: string; id: number }>>;
};

export type IssuanceResult =
  | { kind: 'paused' }
  | { kind: 'error'; message: string; code?: string }
  | { kind: 'unresolved'; draft: TicketDraft; message: string }
  | { kind: 'saved'; ticket: SavedTicket };

export async function issueTicket(
  api: Attempts,
  input: { selection: Selection } | { draft: TicketDraft },
): Promise<IssuanceResult> {
  let draft: TicketDraft;
  if ('draft' in input) {
    draft = input.draft;
  } else {
    const status = await api.status();
    if (!status.ok) return { kind: 'error', message: status.message };
    if (status.data === 'INACTIVE') return { kind: 'paused' };
    const reservation = await api.reserve(input.selection);
    if (!reservation.ok) return { kind: 'error', message: reservation.message };
    draft = { ...input.selection, ...reservation.data };
  }

  const saved = await api.save(draft);
  if (
    !saved.ok &&
    (saved.status === 400 ||
      (saved.status === 409 &&
        (saved.code === 'CONFLICT' || saved.code === 'CONSULT_LIMIT_REACHED')))
  ) {
    return { kind: 'error', message: saved.message, code: saved.code };
  }
  if (
    !saved.ok ||
    saved.data.ticket !== draft.ticket ||
    !Number.isSafeInteger(saved.data.id) ||
    saved.data.id < 1
  ) {
    return {
      kind: 'unresolved',
      draft,
      message:
        'We could not confirm that your ticket was saved. Retry saving this ticket.',
    };
  }

  return {
    kind: 'saved',
    ticket: {
      ticket: draft.ticket,
      userType: draft.userType,
      queueType: draft.queueType,
      displayTime: new Date(),
    },
  };
}
