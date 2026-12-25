'use server';

import { revalidatePath } from 'next/cache';
import { api, toActionError, type ActionResult } from '@/lib/api';

export type EmployeeInput = {
  employeeNo: string;
  name: string;
  department: string;
  status: 'ACTIVE' | 'INACTIVE';
  hiredOn: string;
};

function toBody(input: EmployeeInput) {
  return { ...input, employeeNo: input.employeeNo.trim(), name: input.name.trim(), department: input.department.trim() || null };
}

function validate(input: EmployeeInput): string | null {
  if (!input.employeeNo.trim()) return 'Enter an employee number.';
  if (!input.name.trim()) return 'Enter a name.';
  if (!input.hiredOn) return 'Enter the hire date.';
  return null;
}

export async function createEmployee(input: EmployeeInput): Promise<ActionResult> {
  const problem = validate(input);
  if (problem) return { ok: false, error: problem };
  const result = await api('/employees', { method: 'POST', body: toBody(input) });
  if (!result.ok) return toActionError(result);
  revalidatePath('/admin/employees');
  return { ok: true };
}

export async function updateEmployee(id: number, input: EmployeeInput): Promise<ActionResult> {
  const problem = validate(input);
  if (problem) return { ok: false, error: problem };
  const result = await api(`/employees/${id}`, { method: 'PATCH', body: toBody(input) });
  if (!result.ok) return toActionError(result);
  revalidatePath('/admin/employees');
  return { ok: true };
}

export async function deleteEmployee(id: number): Promise<ActionResult> {
  const result = await api(`/employees/${id}`, { method: 'DELETE' });
  if (!result.ok) return toActionError(result);
  revalidatePath('/admin/employees');
  return { ok: true };
}

export async function deleteEmployees(ids: number[]): Promise<ActionResult> {
  const result = await api('/employees/bulk-delete', { method: 'POST', body: { ids } });
  // Also after a refusal, which usually means the list on screen is out of date.
  revalidatePath('/admin/employees');
  return result.ok ? { ok: true } : toActionError(result);
}
