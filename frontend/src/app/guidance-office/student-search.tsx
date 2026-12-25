'use client';

import { useMemo, useState, useTransition, type FormEvent } from 'react';
import { createColumnHelper } from '@tanstack/react-table';
import { FormError } from '@/components/admin/form-error';
import { DataTable, type AppColumnDef } from '@/components/data-table/data-table';
import { type AppFeatures } from '@/components/data-table/features';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { Spinner } from '@/components/ui/spinner';
import { SearchIcon } from '@/lib/icons';
import { searchStudents } from './actions';
import type { StudentSummary } from './types';

const MODES = {
  number: { label: 'ID number', placeholder: 'e.g. 2012345', maxLength: 7, valid: /^\d{1,7}$/, hint: 'Enter an ID number of up to 7 digits.' },
  text: { label: 'Student name', placeholder: 'e.g. Dela Cruz, Juan', maxLength: 50, valid: /^(?=.*\S\s*\S)[\p{L}\p{M} ,.'’-]+$/u, hint: 'Enter at least 2 letters of the student’s name.' },
};
type Mode = keyof typeof MODES;

const helper = createColumnHelper<AppFeatures, StudentSummary>();

export function StudentSearch({ onSelect }: { onSelect: (student: StudentSummary) => void }) {
  const [mode, setMode] = useState<Mode | ''>('');
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [result, setResult] = useState<{ students: StudentSummary[]; truncated: boolean } | null>(null);
  const [pending, startSearch] = useTransition();

  const columns = useMemo(() => helper.columns([
    helper.accessor('idNumber', { header: 'ID number', enableHiding: false }),
    helper.accessor('lastName', { header: 'Last name', enableHiding: false }),
    helper.accessor('firstName', { header: 'First name', enableHiding: false }),
    helper.accessor((student) => student.middleName ?? '', { id: 'middleName', header: 'Middle name', enableHiding: false, cell: ({ getValue }) => getValue() || '—' }),
    helper.accessor((student) => student.sex ?? '', { id: 'sex', header: 'Sex', enableHiding: false, cell: ({ getValue }) => getValue() || '—' }),
    helper.display({
      id: 'select', header: () => <span className="sr-only">Select</span>, enableSorting: false, enableHiding: false, meta: { align: 'end' },
      cell: ({ row: { original } }) => (
        <Button size="sm" variant="outline" aria-label={`Select ${original.firstName} ${original.lastName}, ${original.idNumber}`}
          onClick={() => onSelect(original)}>Select</Button>
      ),
    }),
  ]) as AppColumnDef<StudentSummary>[], [onSelect]);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!mode) return;
    const input = text.trim();
    if (!MODES[mode].valid.test(input)) return setError(MODES[mode].hint);
    setError('');
    startSearch(async () => {
      const response = await searchStudents(mode, input);
      setResult(response.ok ? response.data : null);
      setError(response.ok ? '' : response.error);
    });
  }

  return (
    <div className="space-y-4">
      <form onSubmit={submit} noValidate className="flex flex-wrap items-end gap-3 rounded-xl border bg-card p-4">
        <div className="space-y-1.5">
          <Label htmlFor="student-search-mode">Search by</Label>
          <NativeSelect id="student-search-mode" className="w-44" value={mode} disabled={pending}
            onChange={(event) => { setMode(event.target.value as Mode | ''); setText(''); setError(''); setResult(null); }}>
            <option value="">Choose one</option>
            {Object.entries(MODES).map(([value, { label }]) => <option key={value} value={value}>{label}</option>)}
          </NativeSelect>
        </div>
        <div className="min-w-56 flex-1 space-y-1.5">
          <Label htmlFor="student-search-text">{mode ? MODES[mode].label : 'Student'}</Label>
          <Input id="student-search-text" autoComplete="off" value={text} disabled={!mode || pending}
            inputMode={mode === 'number' ? 'numeric' : 'text'} maxLength={mode ? MODES[mode].maxLength : undefined}
            placeholder={mode ? MODES[mode].placeholder : 'Choose how to search first'}
            aria-invalid={!!error} aria-describedby={error ? 'student-search-error' : undefined}
            onChange={(event) => setText(event.target.value)} />
        </div>
        <Button type="submit" disabled={!mode || !text.trim() || pending}>
          {pending ? <Spinner className="size-4" /> : <SearchIcon className="size-4" />}{pending ? 'Searching…' : 'Search'}
        </Button>
      </form>
      <FormError id="student-search-error" message={error} />
      {result && (
        <div className="space-y-3" aria-busy={pending}>
          <p role="status" className="text-sm text-muted-foreground">
            {result.truncated
              ? `Showing the first ${result.students.length} matches. Add more of the name or ID number to narrow the list.`
              : `${result.students.length} ${result.students.length === 1 ? 'student' : 'students'} found.`}
          </p>
          <DataTable mode="client" columns={columns} data={result.students} getRowId={(student) => student.idNumber}
            emptyMessage="No students match your search." bulkDelete={null} />
        </div>
      )}
    </div>
  );
}
