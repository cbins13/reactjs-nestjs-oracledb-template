import type { ApiResult } from '@/lib/api';

export type OrdinaryStatus = 'WAITING' | 'SERVING' | 'COMPLETED';
export type Priority = 'URGENT' | 'EMERGENCY';
export type QueueStatus = 'ACTIVE' | 'INACTIVE';

export type QueueTicket = {
  id: number;
  ticket: string;
  userType: string;
  queueType: string;
  datetime: string;
  status: OrdinaryStatus | 'VOIDED' | null;
  priority: Priority | null;
  doctorName: string | null;
  doctorType: string | null;
};

export type Staff = {
  id: number;
  name: string;
  firstName: string;
  lastName: string;
  middleInitial: string | null;
  specialization: string;
};
export type SessionUsage = { count: number; limit: number; full: boolean };
export type ConsultationStats = {
  configured: boolean;
  am: SessionUsage;
  pm: SessionUsage;
};

export type QueueSnapshot = {
  tickets: ApiResult<{ tickets: QueueTicket[] }>;
  status: ApiResult<{ status: QueueStatus }>;
  stats: ApiResult<ConsultationStats> | null;
  staff: ApiResult<{ staff: Staff[] }> | null;
};

export type QueueCommand =
  | { kind: 'status'; ticketId: number; status: OrdinaryStatus }
  | { kind: 'assign'; ticketId: number; doctorId: number }
  | { kind: 'void' | 'restore'; ticketId: number }
  | { kind: 'bulk'; ticketIds: number[] }
  | { kind: 'toggle'; status: QueueStatus }
  | { kind: 'reset' }
  | { kind: 'limits'; amLimit: number; pmLimit: number };
