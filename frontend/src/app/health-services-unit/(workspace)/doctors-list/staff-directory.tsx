'use client';

import { useMemo, useState, useRef, type FormEvent } from 'react';
import { createColumnHelper } from '@tanstack/react-table';
import {
  DataTable,
  type AppColumnDef,
} from '@/components/data-table/data-table';
import { type AppFeatures } from '@/components/data-table/features';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import type { Staff } from '../admin/queue-types';
import {
  deleteStaff,
  deleteStaffEntries,
  saveStaff,
  type StaffForm,
} from './actions';

const TYPES = ['PHYSICIAN', 'DENTIST', 'HSU HEAD', 'NURSE'];
const FIELDS = [
  ['lastName', 'Last name'],
  ['firstName', 'First name'],
  ['middleInitial', 'Middle initial'],
  ['specialization', 'Specialization'],
] as const;
const helper = createColumnHelper<AppFeatures, Staff>();
const blank: StaffForm = {
  firstName: '',
  lastName: '',
  middleInitial: '',
  specialization: '',
};

export function StaffDirectory({
  rows,
  create,
  edit,
  remove,
}: {
  rows: Staff[];
  create: boolean;
  edit: boolean;
  remove: boolean;
}) {
  const [dialog, setDialog] = useState<{
    row: Staff | null;
    deleting?: boolean;
  }>();
  const [form, setForm] = useState<StaffForm>(blank);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const pending = useRef(false);

  function open(row: Staff | null, deleting = false) {
    setForm(
      row
        ? {
            firstName: row.firstName,
            lastName: row.lastName,
            middleInitial: row.middleInitial,
            specialization: row.specialization,
          }
        : blank,
    );
    setError('');
    setDone('');
    setDialog({ row, deleting });
  }

  const columns = useMemo(
    () =>
      helper.columns([
        // Not a real column: it only adds the search box.
        helper.accessor(
          (row) => `${row.lastName} ${row.name} ${row.specialization}`,
          {
            id: 'search',
            enableSorting: false,
            enableHiding: false,
            filterFn: (row, id, value) =>
              String(row.getValue(id))
                .toLowerCase()
                .includes(String(value).trim().toLowerCase()),
            meta: {
              filter: {
                label: 'Search',
                type: 'text',
                placeholder: 'Name or specialization',
              },
            },
          },
        ),
        ...FIELDS.map(([field, label]) =>
          helper.accessor((row) => row[field] ?? '', {
            id: field,
            header: label,
            enableHiding: false,
            sortFn: 'text',
            cell: ({ getValue }) => getValue() || '—',
          }),
        ),
        ...(edit || remove
          ? [
              helper.display({
                id: 'actions',
                header: 'Actions',
                enableSorting: false,
                enableHiding: false,
                cell: ({ row: { original: row } }) => (
                  <div className="space-x-2">
                    {edit && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => open(row)}
                      >
                        Edit
                      </Button>
                    )}
                    {remove && (
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => open(row, true)}
                      >
                        Delete
                      </Button>
                    )}
                  </div>
                ),
              }),
            ]
          : []),
      ]) as AppColumnDef<Staff>[],
    [edit, remove],
  );

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (pending.current || !dialog) return;
    pending.current = true;
    setBusy(true);
    setError('');
    try {
      const result =
        dialog.deleting && dialog.row
          ? await deleteStaff(dialog.row.id)
          : await saveStaff(dialog.row?.id ?? null, form);
      if (result.ok)
        setDone(
          dialog.deleting ? 'Staff entry deleted.' : 'Staff entry saved.',
        );
      else setError(result.error);
    } catch {
      setError(
        'The request could not be confirmed. Refresh the directory before retrying.',
      );
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return (
    <section className="space-y-4">
      {create && <Button onClick={() => open(null)}>Add Doctor</Button>}
      <DataTable
        mode="client"
        columns={columns}
        data={rows}
        getRowId={(row) => String(row.id)}
        initialHidden={['search']}
        pageSize={100}
        pageSizes={[10, 25, 50, 100]}
        emptyMessage={rows.length ? 'No matching staff.' : 'No staff entries yet.'}
        bulkDelete={
          remove
            ? {
                noun: ['staff entry', 'staff entries'],
                label: (row) => `${row.name} (${row.specialization})`,
                warning:
                  'This removes them from the directory. Tickets already assigned to them keep the name.',
                action: (selected) =>
                  deleteStaffEntries(selected.map((row) => row.id)),
              }
            : null
        }
      />
      <Dialog
        open={Boolean(dialog)}
        onOpenChange={(value) => {
          if (!value && !busy) setDialog(undefined);
        }}
      >
        {dialog && (
          <DialogContent showCloseButton={!busy}>
            <DialogHeader>
              <DialogTitle>
                {dialog.deleting
                  ? 'Delete staff entry'
                  : dialog.row
                    ? 'Edit staff entry'
                    : 'Add staff entry'}
              </DialogTitle>
              <DialogDescription>
                {dialog.deleting
                  ? `Delete ${dialog.row?.name} (${dialog.row?.specialization}) from the directory?`
                  : 'Enter the staff member’s name and specialization.'}
              </DialogDescription>
            </DialogHeader>
            {done ? (
              <p role="status">{done}</p>
            ) : (
              <form className="space-y-3" id="staff-form" onSubmit={submit}>
                {!dialog.deleting && (
                  <>
                    {FIELDS.slice(0, 3).map(([field, label]) => (
                      <label className="grid gap-1" key={field}>
                        {label}
                        <Input
                          value={form[field] ?? ''}
                          required={field !== 'middleInitial'}
                          maxLength={field === 'middleInitial' ? 10 : 100}
                          disabled={busy}
                          onChange={(e) =>
                            setForm({ ...form, [field]: e.target.value })
                          }
                        />
                      </label>
                    ))}
                    <label className="grid gap-1">
                      Specialization{' '}
                      <NativeSelect
                        required
                        disabled={busy}
                        value={form.specialization}
                        onChange={(e) =>
                          setForm({ ...form, specialization: e.target.value })
                        }
                      >
                        <option value="">Choose specialization</option>
                        {TYPES.map((type) => (
                          <option key={type}>{type}</option>
                        ))}
                      </NativeSelect>
                    </label>
                  </>
                )}
                {error && (
                  <p role="alert" className="text-destructive">
                    {error}
                  </p>
                )}
              </form>
            )}
            <DialogFooter>
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => setDialog(undefined)}
              >
                {done ? 'Done' : 'Cancel'}
              </Button>
              {!done && (
                <Button
                  type="submit"
                  form="staff-form"
                  variant={dialog.deleting ? 'destructive' : 'default'}
                  disabled={busy}
                >
                  {busy ? 'Working…' : dialog.deleting ? 'Delete' : 'Save'}
                </Button>
              )}
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>
    </section>
  );
}
