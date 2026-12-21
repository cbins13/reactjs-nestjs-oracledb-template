export const WAITING_COLUMNS = ['Employee', 'Student', 'Vaccine'] as const;

export type BoardTicket = {
  id: number;
  ticket: string;
  userType: string;
  queueType: string;
  datetime: string;
  status: 'WAITING' | 'SERVING' | 'COMPLETED' | 'VOIDED' | null;
  priority: 'URGENT' | 'EMERGENCY' | null;
  doctorName?: string | null;
  doctorType?: string | null;
  doctorAssignment?: string | null;
};

const priorityRank = { EMERGENCY: 0, URGENT: 1 };

function compareIssued(a: BoardTicket, b: BoardTicket) {
  return a.datetime.localeCompare(b.datetime) || a.id - b.id;
}

function isWaiting(row: BoardTicket) {
  return row.status === 'WAITING' || row.status === null;
}

export function buildBoard(tickets: BoardTicket[]) {
  const serving = tickets
    .filter((row) => row.status === 'SERVING')
    .sort(compareIssued);
  const waiting: Record<(typeof WAITING_COLUMNS)[number], BoardTicket[]> = {
    Employee: [],
    Student: [],
    Vaccine: [],
  };
  for (const row of tickets) {
    if (!isWaiting(row)) continue;
    if (row.queueType === 'Vaccine') waiting.Vaccine.push(row);
    else if (row.userType === 'Student' || row.userType === 'Employee')
      waiting[row.userType].push(row);
  }
  for (const section of WAITING_COLUMNS) {
    waiting[section].sort(
      (a, b) =>
        (a.priority ? priorityRank[a.priority] : 2) -
          (b.priority ? priorityRank[b.priority] : 2) || compareIssued(a, b),
    );
  }
  return { serving, waiting };
}

export function shouldChime(
  previous: BoardTicket[] | null,
  current: BoardTicket[],
) {
  if (!previous) return false;
  const waiting = new Set(previous.filter(isWaiting).map(({ id }) => id));
  return current.some((row) => row.status === 'SERVING' && waiting.has(row.id));
}

export function assignmentLabel(ticket: BoardTicket) {
  return (
    ticket.doctorAssignment ||
    [ticket.doctorName, ticket.doctorType].filter(Boolean).join(' · ') ||
    (ticket.ticket === 'SC000' ? 'DOCTOR' : '—')
  );
}

export function pollDelay(
  interval: number,
  maximum: number,
  failures: number,
  jitter = Math.random(),
) {
  return Math.min(
    maximum,
    Math.round(interval * 2 ** failures * (0.9 + jitter * 0.2)),
  );
}
