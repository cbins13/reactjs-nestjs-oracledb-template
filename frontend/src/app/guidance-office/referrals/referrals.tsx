'use client';

import { useMemo, useState } from 'react';
import { createColumnHelper } from '@tanstack/react-table';
import { FormError, FormSuccess } from '@/components/admin/form-error';
import { DataTable, type AppColumnDef } from '@/components/data-table/data-table';
import { type AppFeatures } from '@/components/data-table/features';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { DeleteIcon, EditIcon, RefreshIcon, ShowIcon } from '@/lib/icons';
import { deleteReferrals, loadReferrals } from '../actions';
import { StudentWorkspace } from '../student-workspace';
import { termLabel } from '../term';
import type { Referral, ReferralOptions, StudentSummary } from '../types';
import { useStudentData } from '../use-student-data';
import { DeleteReferralDialog, ReferralDetailsDialog } from './referral-dialogs';
import { ReferralForm } from './referral-form';
import { REFERRAL_GROUPS, dateLabel, optionsFor } from './referral-groups';

type Access = { canCreate: boolean; canEdit: boolean; canDelete: boolean };
type OpenDialog = { type: 'add' } | { type: 'details' | 'edit' | 'delete'; referral: Referral };
const helper = createColumnHelper<AppFeatures, Referral>();

function referralColumns(options: ReferralOptions, { canEdit, canDelete }: Access, open: (dialog: OpenDialog) => void) {
  return helper.columns([
    helper.accessor('term', {
      header: 'Term', enableHiding: false,
      cell: ({ getValue }) => <><span className="font-medium">{getValue()}</span><span className="block text-xs text-muted-foreground">{termLabel(getValue())}</span></>,
    }),
    helper.accessor((referral) => referral.date ?? '', { id: 'date', header: 'Date', enableHiding: false, cell: ({ row }) => dateLabel(row.original.date) }),
    ...REFERRAL_GROUPS.map(({ group, heading }) =>
      helper.accessor((referral) => optionsFor(referral[group], options[group]).map(({ label }) => label).join(', '), {
        id: group, header: heading, enableHiding: false,
        cell: ({ getValue }) => <span className="block min-w-24 whitespace-normal">{getValue() || '—'}</span>,
      })),
    helper.display({
      id: 'actions', header: () => <span className="sr-only">Actions</span>, enableSorting: false, enableHiding: false, meta: { align: 'end' },
      cell: ({ row: { original: referral } }) => (
        <div className="flex justify-end gap-1">
          <Button size="icon-sm" variant="ghost" title="Details" aria-label={`Details of the ${referral.term} referral`} onClick={() => open({ type: 'details', referral })}><ShowIcon className="size-4" /></Button>
          {canEdit && <Button size="icon-sm" variant="ghost" title="Edit" aria-label={`Edit the ${referral.term} referral`} onClick={() => open({ type: 'edit', referral })}><EditIcon className="size-4" /></Button>}
          {canDelete && <Button size="icon-sm" variant="ghost" title="Delete" aria-label={`Delete the ${referral.term} referral`} onClick={() => open({ type: 'delete', referral })}><DeleteIcon className="size-4" /></Button>}
        </div>
      ),
    }),
  ]) as AppColumnDef<Referral>[];
}

function StudentReferrals({ student, ...access }: Access & { student: StudentSummary }) {
  const { data, failed, reload } = useStudentData(loadReferrals, student.idNumber);
  const { canCreate, canEdit, canDelete } = access;
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const [saved, setSaved] = useState('');
  const options = data?.ok ? data.data.options : null;

  const columns = useMemo(() => options && referralColumns(options, { canCreate, canEdit, canDelete }, (next) => { setSaved(''); setDialog(next); }),
    [options, canCreate, canEdit, canDelete]);

  if (failed || (data && !data.ok)) {
    return (
      <div className="space-y-3">
        <FormSuccess message={saved} />
        <FormError message={data && !data.ok ? data.error : 'We could not load this student’s referrals. Please try again.'} />
        <Button variant="outline" onClick={() => reload()}><RefreshIcon className="size-4" />Try again</Button>
      </div>
    );
  }
  if (!data?.ok || !columns) return <div role="status"><span className="sr-only">Loading referrals</span><Skeleton className="h-48 rounded-xl" /></div>;

  const { referrals, enrollments } = data.data;
  // After a failed save the list may be out of date, for example because someone else changed the referral.
  const close = (outdated = false) => { setDialog(null); if (outdated) reload(true); };
  const finish = (message: string) => { setDialog(null); setSaved(message); reload(true); };

  return (
    <div className="space-y-4">
      {canCreate && (
        <div className="space-y-2">
          <Button onClick={() => { setSaved(''); setDialog({ type: 'add' }); }} disabled={!enrollments.length}>Add new referral</Button>
          {!enrollments.length && <p className="text-sm text-muted-foreground">A referral needs an enrolled term, and this student has no enrollment on record.</p>}
        </div>
      )}
      <FormSuccess message={saved} />
      <DataTable mode="client" columns={columns} data={referrals} getRowId={({ term }) => term} emptyMessage="This student has no Guidance Office referrals."
        bulkDelete={canDelete ? {
          noun: ['referral', 'referrals'],
          label: ({ term }) => `${term} (${termLabel(term)})`,
          warning: `This permanently deletes these referrals of ${student.firstName} ${student.lastName}, ${student.idNumber}. Comments and student records are not affected.`,
          action: (rows) => deleteReferrals(student.idNumber, rows),
          onSettled: () => { setSaved(''); reload(true); },
        } : null} />

      {(dialog?.type === 'add' || dialog?.type === 'edit') && (
        <ReferralForm student={student} data={data.data} referral={dialog.type === 'edit' ? dialog.referral : undefined}
          onClose={close} onSaved={() => finish(dialog.type === 'edit' ? 'Referral updated.' : 'Referral added.')} />
      )}
      {dialog?.type === 'details' && <ReferralDetailsDialog student={student} referral={dialog.referral} options={data.data.options} onClose={close} />}
      {dialog?.type === 'delete' && <DeleteReferralDialog student={student} referral={dialog.referral} onClose={close} onDeleted={() => finish('Referral deleted.')} />}
    </div>
  );
}

export function Referrals(access: Access) {
  return <StudentWorkspace>{(student) => <StudentReferrals student={student} {...access} />}</StudentWorkspace>;
}
