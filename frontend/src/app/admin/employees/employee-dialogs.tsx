'use client';

import { useState, useTransition, type FormEvent } from 'react';
import { FormError } from '@/components/admin/form-error';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { Spinner } from '@/components/ui/spinner';
import { DeleteIcon, EditIcon, MoreIcon } from '@/lib/icons';
import type { EmployeeRecord } from '@/lib/types';
import { createEmployee, deleteEmployee, updateEmployee, type EmployeeInput } from './actions';

/** Creates an employee, or edits one when `employee` is given. */
function EmployeeDialog({ employee, onClose }: { employee?: EmployeeRecord; onClose: () => void }) {
  const [form, setForm] = useState<EmployeeInput>({
    employeeNo: employee?.employeeNo ?? '',
    name: employee?.name ?? '',
    department: employee?.department ?? '',
    status: employee?.status ?? 'ACTIVE',
    hiredOn: employee?.hiredOn.slice(0, 10) ?? '',
  });
  const [error, setError] = useState('');
  const [pending, start] = useTransition();
  const set = (patch: Partial<EmployeeInput>) => setForm((f) => ({ ...f, ...patch }));

  function submit(event: FormEvent) {
    event.preventDefault();
    setError('');
    start(async () => {
      const result = employee ? await updateEmployee(employee.id, form) : await createEmployee(form);
      if (result.ok) onClose();
      else setError(result.error);
    });
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !pending && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{employee ? `Edit ${employee.name}` : 'New employee'}</DialogTitle>
          <DialogDescription>{employee ? 'Change this employee’s details.' : 'Add an employee record.'}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4" aria-busy={pending}>
          <div className="space-y-2"><Label htmlFor="e-no">Employee no.</Label>
            <Input id="e-no" value={form.employeeNo} onChange={(e) => set({ employeeNo: e.target.value })} required disabled={pending} /></div>
          <div className="space-y-2"><Label htmlFor="e-name">Name</Label>
            <Input id="e-name" value={form.name} onChange={(e) => set({ name: e.target.value })} required disabled={pending} /></div>
          <div className="space-y-2"><Label htmlFor="e-department">Department (optional)</Label>
            <Input id="e-department" value={form.department} onChange={(e) => set({ department: e.target.value })} disabled={pending} /></div>
          <div className="space-y-2"><Label htmlFor="e-hired">Hire date</Label>
            <Input id="e-hired" type="date" value={form.hiredOn} onChange={(e) => set({ hiredOn: e.target.value })} required disabled={pending} /></div>
          <div className="space-y-2"><Label htmlFor="e-status">Status</Label>
            <NativeSelect id="e-status" value={form.status} onChange={(e) => set({ status: e.target.value as EmployeeInput['status'] })} disabled={pending}>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </NativeSelect></div>
          <FormError message={error} />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={pending}>Cancel</Button>
            <Button type="submit" disabled={pending}>{pending && <Spinner />}{employee ? 'Save changes' : 'Create employee'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function DeleteEmployeeDialog({ employee, onClose }: { employee: EmployeeRecord; onClose: () => void }) {
  const [error, setError] = useState('');
  const [pending, start] = useTransition();

  function confirm() {
    setError('');
    start(async () => {
      const result = await deleteEmployee(employee.id);
      if (result.ok) onClose();
      else setError(result.error);
    });
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !pending && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete {employee.name}?</DialogTitle>
          <DialogDescription>This permanently removes the employee record.</DialogDescription>
        </DialogHeader>
        <FormError message={error} />
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={pending}>Cancel</Button>
          <Button variant="destructive" onClick={confirm} disabled={pending}>{pending && <Spinner />}Delete employee</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function NewEmployeeButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>New employee</Button>
      {open && <EmployeeDialog onClose={() => setOpen(false)} />}
    </>
  );
}

export function EmployeeRowActions({ employee, canUpdate, canDelete }: {
  employee: EmployeeRecord; canUpdate: boolean; canDelete: boolean;
}) {
  const [dialog, setDialog] = useState<'edit' | 'delete' | null>(null);
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="ghost" size="icon" aria-label={`Actions for ${employee.name}`} />}>
          <MoreIcon className="size-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {canUpdate && <DropdownMenuItem onClick={() => setDialog('edit')}><EditIcon className="size-4" />Edit</DropdownMenuItem>}
          {canDelete && <DropdownMenuItem variant="destructive" onClick={() => setDialog('delete')}><DeleteIcon className="size-4" />Delete</DropdownMenuItem>}
        </DropdownMenuContent>
      </DropdownMenu>
      {dialog === 'edit' && <EmployeeDialog employee={employee} onClose={() => setDialog(null)} />}
      {dialog === 'delete' && <DeleteEmployeeDialog employee={employee} onClose={() => setDialog(null)} />}
    </>
  );
}
