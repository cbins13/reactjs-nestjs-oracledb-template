'use server';

import { revalidatePath } from 'next/cache';
import { api } from '@/lib/api';

export type StaffForm = {
  firstName: string;
  lastName: string;
  middleInitial: string | null;
  specialization: string;
};

export async function saveStaff(id: number | null, values: StaffForm) {
  if (id !== null && (!Number.isSafeInteger(id) || id < 1))
    return { ok: false as const, error: 'Invalid staff entry.' };
  const result = await api(
    id === null ? '/clinicQueue/doctors' : `/clinicQueue/doctors/${id}`,
    {
      method: id === null ? 'POST' : 'PUT',
      body: values,
    },
  );
  if (result.ok) revalidatePath('/health-services-unit/doctors-list');
  return result;
}

export async function deleteStaff(id: number) {
  if (!Number.isSafeInteger(id) || id < 1)
    return { ok: false as const, error: 'Invalid staff entry.' };
  const result = await api(`/clinicQueue/doctors/${id}`, { method: 'DELETE' });
  if (result.ok) revalidatePath('/health-services-unit/doctors-list');
  return result;
}
