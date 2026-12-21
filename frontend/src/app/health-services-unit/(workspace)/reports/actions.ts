'use server';

import { api } from '@/lib/api';
import type { ReportRow } from './report-model';

export async function generateReport(input: {
  selectedDate: string;
  userType: string;
  queueType: string;
}) {
  return api<{ data: ReportRow[] }>('/clinicQueue/getGeneratedReport', {
    method: 'POST',
    body: input,
  });
}
