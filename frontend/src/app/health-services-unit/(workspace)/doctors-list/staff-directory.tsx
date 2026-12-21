'use client';

import { useState, useRef, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import type { Staff } from '../admin/queue-types';
import { saveStaff, deleteStaff, type StaffForm } from './actions';

const TYPES = ['PHYSICIAN', 'DENTIST', 'HSU HEAD', 'NURSE'];
const FIELDS = [
  ['lastName', 'Last name'],
  ['firstName', 'First name'],
  ['middleInitial', 'Middle initial'],
  ['specialization', 'Specialization'],
] as const;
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
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<{
    field: (typeof FIELDS)[number][0];
    descending: boolean;
  }>({ field: 'lastName', descending: false });
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(100);
  const [dialog, setDialog] = useState<{
    row: Staff | null;
    deleting?: boolean;
  }>();
  const [form, setForm] = useState<StaffForm>(blank);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const pending = useRef(false);
  const term = query.trim().toLowerCase();
  const filtered = rows
    .filter((row) =>
      `${row.lastName} ${row.name} ${row.specialization}`
        .toLowerCase()
        .includes(term),
    )
    .sort(
      (a, b) =>
        (sort.descending ? -1 : 1) *
          (a[sort.field] ?? '').localeCompare(b[sort.field] ?? '') ||
        a.id - b.id,
    );
  const pages = Math.max(1, Math.ceil(filtered.length / size));
  const current = Math.min(page, pages);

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
      <div className="flex flex-wrap items-center gap-3">
        <Input
          className="w-64"
          aria-label="Search staff"
          placeholder="Search staff…"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setPage(1);
          }}
        />
        {create && <Button onClick={() => open(null)}>Add Doctor</Button>}
      </div>
      <div className="rounded-xl border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              {FIELDS.map(([field, label]) => (
                <TableHead
                  key={field}
                  aria-sort={
                    sort.field === field
                      ? sort.descending
                        ? 'descending'
                        : 'ascending'
                      : undefined
                  }
                >
                  <button
                    type="button"
                    className="rounded p-1 hover:bg-muted"
                    onClick={() => {
                      setSort({
                        field,
                        descending: sort.field === field && !sort.descending,
                      });
                      setPage(1);
                    }}
                  >
                    {label}
                  </button>
                </TableHead>
              ))}
              {(edit || remove) && <TableHead>Actions</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={edit || remove ? 5 : 4}
                  className="h-20 text-center text-muted-foreground"
                >
                  {term ? 'No matching staff.' : 'No staff entries yet.'}
                </TableCell>
              </TableRow>
            )}
            {filtered.slice((current - 1) * size, current * size).map((row) => (
              <TableRow key={row.id}>
                {FIELDS.map(([field]) => (
                  <TableCell key={field}>{row[field] || '—'}</TableCell>
                ))}
                {(edit || remove) && (
                  <TableCell className="space-x-2">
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
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <label className="flex items-center gap-2">
          Rows per page{' '}
          <NativeSelect
            value={size}
            onChange={(e) => {
              setSize(Number(e.target.value));
              setPage(1);
            }}
          >
            {[10, 25, 50, 100].map((option) => (
              <option key={option}>{option}</option>
            ))}
          </NativeSelect>
        </label>
        <span className="ml-auto">
          Page {current} of {pages}
        </span>
        <Button
          variant="outline"
          disabled={current <= 1}
          onClick={() => setPage(current - 1)}
        >
          Previous
        </Button>
        <Button
          variant="outline"
          disabled={current >= pages}
          onClick={() => setPage(current + 1)}
        >
          Next
        </Button>
      </div>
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
