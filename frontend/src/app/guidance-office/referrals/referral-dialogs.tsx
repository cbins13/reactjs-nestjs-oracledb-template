'use client';

import { useState, useTransition, type ReactNode } from 'react';
import { FormError } from '@/components/admin/form-error';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Spinner } from '@/components/ui/spinner';
import { deleteReferral } from '../actions';
import { termLabel } from '../term';
import type { Referral, ReferralOptions, StudentSummary } from '../types';
import { REFERRAL_GROUPS, dateLabel, optionsFor } from './referral-groups';

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 break-words whitespace-pre-wrap">{children || '—'}</dd>
    </div>
  );
}

export function ReferralDetailsDialog({ student, referral, options, onClose }: {
  student: StudentSummary; referral: Referral; options: ReferralOptions; onClose: () => void;
}) {
  const yesNo = (value: boolean) => (value ? 'Yes' : 'No');
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Referral for {referral.term}</DialogTitle>
          <DialogDescription>{student.firstName} {student.lastName}, {student.idNumber}. {termLabel(referral.term)}.</DialogDescription>
        </DialogHeader>
        <dl className="grid gap-4 sm:grid-cols-2">
          <Detail label="Referral date">{dateLabel(referral.date)}</Detail>
          <Detail label="Course and year">{referral.courseYear}</Detail>
          <Detail label="Referred by">{referral.referredBy}</Detail>
          <Detail label="Counselor">{referral.counselor}</Detail>
          {REFERRAL_GROUPS.map(({ group, title }) => (
            <Detail key={group} label={title}>{optionsFor(referral[group], options[group]).map(({ description }) => description).join('\n')}</Detail>
          ))}
          <Detail label="Academic difficulty">{yesNo(referral.academicDifficulty)}</Detail>
          <Detail label="Other reasons">{referral.otherReasons}</Detail>
          <Detail label="Prelim grade submitted">{yesNo(referral.prelimSubmitted)}</Detail>
          <Detail label="Midterm grade submitted">{yesNo(referral.midtermSubmitted)}</Detail>
          <Detail label="Prelim: reasons for academic performance">{referral.prelimPerformance}</Detail>
          <Detail label="Midterm: reasons for academic performance">{referral.midtermPerformance}</Detail>
          <Detail label="Prelim: reasons for absences">{referral.prelimAbsences}</Detail>
          <Detail label="Midterm: reasons for absences">{referral.midtermAbsences}</Detail>
          {referral.otherRemarks && <Detail label="Other remarks">{referral.otherRemarks}</Detail>}
        </dl>
      </DialogContent>
    </Dialog>
  );
}

export function DeleteReferralDialog({ student, referral, onClose, onDeleted }: {
  student: StudentSummary; referral: Referral; onClose: (outdated: boolean) => void; onDeleted: () => void;
}) {
  const [error, setError] = useState('');
  const [pending, start] = useTransition();
  function confirm() {
    setError('');
    start(async () => {
      try {
        const result = await deleteReferral(student.idNumber, referral);
        if (result.ok) onDeleted();
        else setError(result.error);
      } catch {
        setError('We could not confirm that this was deleted. Close this and check the list before trying again.');
      }
    });
  }
  return (
    <Dialog open onOpenChange={(open) => !open && !pending && onClose(Boolean(error))}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete this referral?</DialogTitle>
          <DialogDescription>
            This permanently deletes the {referral.term} referral ({termLabel(referral.term)}) of {student.firstName} {student.lastName}, {student.idNumber}. Comments and student records are not affected.
          </DialogDescription>
        </DialogHeader>
        <FormError message={error} />
        <DialogFooter>
          <Button variant="outline" onClick={() => onClose(Boolean(error))} disabled={pending}>Cancel</Button>
          <Button variant="destructive" onClick={confirm} disabled={pending}>{pending && <Spinner />}Delete referral</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
