import type {
  QueueStatus,
  Result,
  Selection,
  TicketDraft,
} from './kiosk-issuance';

type JsonObject = Record<string, unknown>;
type Availability = { session: 'AM' | 'PM'; full: boolean };

function object(value: unknown): value is JsonObject {
  return value != null && typeof value === 'object' && !Array.isArray(value);
}

async function request<T>(
  operation: string,
  decode: (body: JsonObject) => T | null,
  payload?: Selection | TicketDraft,
  cancel?: AbortSignal,
): Promise<Result<T>> {
  const timeout = AbortSignal.timeout(12_000);
  try {
    const response = await fetch(`/health-services-unit/api/${operation}`, {
      method: payload ? 'POST' : 'GET',
      ...(payload && {
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }),
      cache: 'no-store',
      signal: cancel ? AbortSignal.any([cancel, timeout]) : timeout,
    });
    const body: unknown = await response.json();
    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        message:
          object(body) && typeof body.message === 'string'
            ? body.message
            : 'The request could not be completed.',
        code:
          object(body) && typeof body.code === 'string' ? body.code : undefined,
      };
    }
    const data = object(body) ? decode(body) : null;
    if (data !== null) return { ok: true, data };
  } catch {
    // Timeouts and unreadable responses leave the outcome unknown.
  }
  return {
    ok: false,
    status: 0,
    message: 'We could not reach the clinic queue. Please try again.',
  };
}

export const kioskApi = {
  status: (cancel?: AbortSignal) =>
    request<QueueStatus>(
      'getQueueStatus',
      ({ status }) =>
        status === 'ACTIVE' || status === 'INACTIVE' ? status : null,
      undefined,
      cancel,
    ),
  reserve: (selection: Selection) =>
    request(
      'reserveTicket',
      ({ ticket, reservationKey }) =>
        typeof ticket === 'string' &&
        /^[SE][CFPVD][0-9]{3,18}$/.test(ticket) &&
        typeof reservationKey === 'string' &&
        reservationKey.length > 0
          ? { ticket, reservationKey }
          : null,
      selection,
    ),
  save: (draft: TicketDraft) =>
    request(
      'saveTicket',
      ({ id, ticket }) =>
        typeof id === 'number' && typeof ticket === 'string'
          ? { id, ticket }
          : null,
      draft,
    ),
  availability: (cancel: AbortSignal) =>
    request<Availability>(
      'getConsultationStats',
      (body) => {
        const { currentSession, configured } = body;
        if (
          (currentSession !== 'AM' && currentSession !== 'PM') ||
          typeof configured !== 'boolean'
        )
          return null;
        const usage = currentSession === 'AM' ? body.am : body.pm;
        if (!object(usage) || typeof usage.full !== 'boolean') return null;
        return { session: currentSession, full: configured && usage.full };
      },
      undefined,
      cancel,
    ),
};
