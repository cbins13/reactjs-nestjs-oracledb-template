import { api } from '@/lib/api';
import { can } from '@/lib/permissions';
import { getSession } from '@/lib/session';
import type {
  ConsultationStats,
  QueueSnapshot,
  QueueStatus,
  QueueTicket,
  Staff,
} from '../queue-types';

export async function GET() {
  const session = await getSession();
  if (!session) return new Response(null, { status: 401 });
  if (!can(session, 'hsu.admin.view'))
    return new Response(null, { status: 403 });
  const [tickets, status, stats, staff] = await Promise.all([
    api<{ tickets: QueueTicket[] }>('/clinicQueue/admin/tickets'),
    api<{ status: QueueStatus }>('/clinicQueue/getQueueStatus'),
    api<ConsultationStats>('/clinicQueue/getConsultationStats'),
    can(session, 'hsu.directory.view')
      ? api<{ staff: Staff[] }>('/clinicQueue/getDoctorsList')
      : null,
  ]);
  return Response.json(
    { tickets, status, stats, staff } satisfies QueueSnapshot,
    {
      headers: { 'Cache-Control': 'no-store' },
    },
  );
}
