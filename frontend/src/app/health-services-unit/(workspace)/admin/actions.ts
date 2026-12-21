'use server';

import { api } from '@/lib/api';
import { can } from '@/lib/permissions';
import { getSession } from '@/lib/session';
import type {
  Selection,
  TicketDraft,
} from '../../kiosk-issuance';
import type { Priority, QueueCommand } from './queue-types';

async function update(
  path: string,
  message: string,
  body?: object,
  method: 'POST' | 'PUT' = 'POST',
) {
  const result = await api<{ warning?: string }>(`/clinicQueue/${path}`, {
    method,
    body,
  });
  return result.ok
    ? { ok: true as const, message: result.data?.warning ?? message }
    : result;
}

export async function executeQueueCommand(command: QueueCommand) {
  switch (command.kind) {
    case 'status':
      return update('updateTicketStatus', 'Ticket status updated.', {
        ticketId: command.ticketId,
        status: command.status,
      });
    case 'assign':
      return update('assignDoctorToTicket', 'Staff assignment saved.', {
        ticketId: command.ticketId,
        doctorId: command.doctorId,
      });
    case 'void':
      return update('voidTicket', 'Ticket voided.', {
        ticketId: command.ticketId,
      });
    case 'restore':
      return update('restoreTicket', 'Ticket restored to waiting.', {
        ticketId: command.ticketId,
      });
    case 'bulk': {
      const result = await api<{ tickets: string[] }>(
        '/clinicQueue/voidUnservedTickets',
        {
          method: 'POST',
          body: { ticketIds: command.ticketIds },
        },
      );
      if (!result.ok) return result;
      const { tickets } = result.data;
      return {
        ok: true as const,
        message: tickets.length
          ? `Voided ${tickets.join(', ')}.`
          : 'No previewed tickets were still eligible.',
      };
    }
    case 'toggle':
      return update(
        'toggleQueueStatus',
        command.status === 'ACTIVE'
          ? 'Public issuance resumed.'
          : 'Public issuance paused.',
        { status: command.status },
      );
    case 'reset':
      return update(
        'resetQueue',
        'Queue counter reset. Existing tickets were kept.',
      );
    case 'limits':
      return update(
        'consultLimit',
        'Consultation limits saved.',
        { amLimit: command.amLimit, pmLimit: command.pmLimit },
        'PUT',
      );
    default:
      return { ok: false as const, error: 'Unknown queue action.' };
  }
}

export async function previewBulkVoid() {
  return api<{ tickets: { id: number; ticket: string }[] }>(
    '/clinicQueue/voidUnservedTickets/preview',
  );
}

export async function reservePriorityTicket(selection: Selection) {
  const session = await getSession();
  if (!session || !can(session, 'hsu.tickets.issue-priority')) {
    return {
      ok: false as const,
      error: 'You do not have permission to issue priority tickets.',
    };
  }
  return api<{ ticket: string; reservationKey: string }>(
    '/clinicQueue/reserveTicket',
    { method: 'POST', body: selection },
  );
}

export async function savePriorityTicket(
  draft: TicketDraft,
  priority: Priority,
) {
  return api<{ id: number; ticket: string }>(
    '/clinicQueue/savePriorityTicket',
    { method: 'POST', body: { ...draft, priority } },
  );
}
