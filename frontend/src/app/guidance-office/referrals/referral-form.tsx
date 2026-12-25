'use client';

import { useState, useTransition, type FormEvent } from 'react';
import { FormError } from '@/components/admin/form-error';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import { addReferral, editReferral } from '../actions';
import { termLabel } from '../term';
import type { Enrollment, Referral, ReferralData, ReferralInput, ReferralOption, StudentSummary } from '../types';
import { REFERRAL_GROUPS, optionsFor } from './referral-groups';

const PERIODS = [
  { title: 'Prelim', submitted: 'prelimSubmitted', performance: 'prelimPerformance', absences: 'prelimAbsences' },
  { title: 'Midterm', submitted: 'midtermSubmitted', performance: 'midtermPerformance', absences: 'midtermAbsences' },
] as const;

/** Today where the user is, as YYYY-MM-DD */
function today() {
  const now = new Date();
  return [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-');
}

const courseKey = ({ degreeCode, yearLevel }: Pick<Enrollment, 'degreeCode' | 'yearLevel'>) => `${degreeCode ?? ''}|${yearLevel ?? ''}`;

function initialValues(referral?: Referral): ReferralInput {
  if (referral) {
    // These are shown elsewhere and are not part of the form.
    const { courseYear: _courseYear, version: _version, ...input } = referral;
    return input;
  }
  return {
    term: '', degreeCode: null, yearLevel: null, date: today(), referredBy: null, counselor: null,
    reasons: [], reasonsGiven: [], recommendations: [], bases: [], academicDifficulty: false, otherReasons: null, otherRemarks: null,
    prelimSubmitted: false, prelimPerformance: null, prelimAbsences: null, midtermSubmitted: false, midtermPerformance: null, midtermAbsences: null,
  };
}

function CheckField({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="flex items-start gap-2 text-sm">
      <Checkbox className="mt-0.5" checked={checked} onCheckedChange={onChange} />
      <span className="min-w-0">{label}</span>
    </label>
  );
}

function OptionGroup({ title, options, selected, onChange }: { title: string; options: ReferralOption[]; selected: number[]; onChange: (codes: number[]) => void }) {
  return (
    <fieldset className="space-y-3">
      <legend className="text-sm font-medium">{title}{selected.length > 0 && <span className="font-normal text-muted-foreground"> ({selected.length} selected)</span>}</legend>
      <div className="grid gap-x-6 gap-y-2.5 sm:grid-cols-2">
        {options.map(({ code, description }) => (
          <CheckField key={code} label={description} checked={selected.includes(code)}
            onChange={(checked) => onChange(checked ? [...selected, code] : selected.filter((other) => other !== code))} />
        ))}
      </div>
    </fieldset>
  );
}

/** Adds a referral, or edits one when `referral` is given. `onClose` gets true when the list may be out of date. */
export function ReferralForm({ student, data, referral, onClose, onSaved }: {
  student: StudentSummary; data: ReferralData; referral?: Referral; onClose: (outdated: boolean) => void; onSaved: () => void;
}) {
  const [initial] = useState(() => initialValues(referral));
  const [values, setValues] = useState(initial);
  const [course, setCourse] = useState(referral ? courseKey(referral) : '');
  const [failed, setFailed] = useState(false);
  const [error, setError] = useState('');
  const [discarding, setDiscarding] = useState(false);
  const [pending, start] = useTransition();
  const set = (change: Partial<ReferralInput>) => setValues((current) => ({ ...current, ...change }));

  // An older referral can be for a course and term that has left the enrollment records. It stays a valid choice.
  const kept = referral && !data.enrollments.some((row) => row.term === referral.term && courseKey(row) === courseKey(referral));
  const enrollments: Enrollment[] = kept ? [referral, ...data.enrollments] : data.enrollments;
  const courses = [...new Map(enrollments.map((row) => [courseKey(row), row])).entries()];
  const terms = enrollments.filter((row) => courseKey(row) === course).map(({ term }) => term);
  const taken = new Set(data.referrals.map(({ term }) => term).filter((term) => term !== referral?.term));

  function chooseCourse(key: string) {
    setCourse(key);
    const rows = enrollments.filter((row) => courseKey(row) === key);
    set({
      degreeCode: rows[0]?.degreeCode ?? null, yearLevel: rows[0]?.yearLevel ?? null,
      term: rows.some(({ term }) => term === values.term) ? values.term : '',
    });
  }

  function close() {
    if (pending) return;
    const changed = course !== (referral ? courseKey(referral) : '') || JSON.stringify(values) !== JSON.stringify(initial);
    if (changed && !discarding) setDiscarding(true);
    else onClose(failed);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!values.date && (!referral || referral.date)) return setError('Enter the referral date.');
    if (values.date && values.date !== referral?.date && values.date > today()) return setError('The referral date cannot be in the future.');
    if (!course) return setError('Choose a course and year.');
    if (!values.term) return setError('Choose a term.');
    setError('');
    start(async () => {
      try {
        const result = referral ? await editReferral(student.idNumber, referral, values) : await addReferral(student.idNumber, values);
        if (result.ok) return onSaved();
        setError(result.error);
      } catch {
        setError('We could not confirm that this was saved. Close this and check the list before trying again.');
      }
      setFailed(true);
    });
  }

  return (
    <Dialog open onOpenChange={(open) => !open && close()} disablePointerDismissal>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{referral ? 'Edit referral' : 'Add new referral'}</DialogTitle>
          <DialogDescription>{student.firstName} {student.lastName}, {student.idNumber}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate aria-busy={pending}>
          {/* Disabling the fieldset disables every field while saving. */}
          <fieldset disabled={pending} className="min-w-0 space-y-6">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="referral-date">Referral date</Label>
                <Input id="referral-date" type="date" max={today()} value={values.date ?? ''} onChange={(event) => set({ date: event.target.value || null })} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="referral-course">Course and year</Label>
                <NativeSelect id="referral-course" value={course} onChange={(event) => chooseCourse(event.target.value)}>
                  <option value="" disabled>Choose a course</option>
                  {courses.map(([key, row]) => <option key={key} value={key}>{row.courseYear ?? 'No course recorded'}</option>)}
                </NativeSelect>
              </div>
              <div className="space-y-2">
                <Label htmlFor="referral-term">Term</Label>
                <NativeSelect id="referral-term" value={values.term} disabled={!course} onChange={(event) => set({ term: event.target.value })}>
                  <option value="" disabled>{course ? 'Choose a term' : 'Choose a course first'}</option>
                  {terms.map((term) => <option key={term} value={term} disabled={taken.has(term)}>{term}, {termLabel(term)}{taken.has(term) ? ' (has a referral)' : ''}</option>)}
                </NativeSelect>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="referral-by">Referred by (optional)</Label>
                <Input id="referral-by" maxLength={30} autoComplete="off" value={values.referredBy ?? ''} onChange={(event) => set({ referredBy: event.target.value })} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="referral-counselor">Counselor (optional)</Label>
                <Input id="referral-counselor" maxLength={30} autoComplete="off" value={values.counselor ?? ''} onChange={(event) => set({ counselor: event.target.value })} />
              </div>
            </div>

            {REFERRAL_GROUPS.map(({ group, title }) => {
              const options = data.options[group];
              const missing = initial[group].filter((code) => !options.some((option) => option.code === code));
              return <OptionGroup key={group} title={title} options={[...options, ...optionsFor(missing, options)]} selected={values[group]} onChange={(codes) => set({ [group]: codes })} />;
            })}

            <fieldset className="space-y-3">
              <legend className="text-sm font-medium">Other reasons</legend>
              <CheckField label="Academic difficulty" checked={values.academicDifficulty} onChange={(academicDifficulty) => set({ academicDifficulty })} />
              <Textarea aria-label="Explanation of other reasons" placeholder="Explanation (optional)" rows={3} maxLength={1000} className="max-h-60" value={values.otherReasons ?? ''} onChange={(event) => set({ otherReasons: event.target.value })} />
            </fieldset>

            <div className="space-y-2">
              <Label htmlFor="referral-remarks">Remarks (optional)</Label>
              <Textarea id="referral-remarks" rows={3} maxLength={2000} className="max-h-60" value={values.otherRemarks ?? ''} onChange={(event) => set({ otherRemarks: event.target.value })} />
            </div>

            <div className="grid gap-6 sm:grid-cols-2">
              {PERIODS.map(({ title, submitted, performance, absences }) => (
                <fieldset key={title} className="min-w-0 space-y-3">
                  <legend className="text-sm font-medium">{title}</legend>
                  <CheckField label="Grade submitted" checked={values[submitted]} onChange={(checked) => set({ [submitted]: checked })} />
                  <div className="space-y-2">
                    <Label htmlFor={`referral-${performance}`}>Reasons for academic performance</Label>
                    <Textarea id={`referral-${performance}`} rows={2} maxLength={150} value={values[performance] ?? ''} onChange={(event) => set({ [performance]: event.target.value })} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor={`referral-${absences}`}>Reasons for absences</Label>
                    <Textarea id={`referral-${absences}`} rows={2} maxLength={150} value={values[absences] ?? ''} onChange={(event) => set({ [absences]: event.target.value })} />
                  </div>
                </fieldset>
              ))}
            </div>
          </fieldset>
          <div className="mt-6 space-y-4">
            <FormError message={error} />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={close} disabled={pending}>Cancel</Button>
              <Button type="submit" disabled={pending}>{pending && <Spinner />}{referral ? 'Save changes' : 'Add referral'}</Button>
            </DialogFooter>
          </div>
        </form>
        <Dialog open={discarding} onOpenChange={setDiscarding}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Discard your changes?</DialogTitle>
              <DialogDescription>What you entered in this referral has not been saved.</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDiscarding(false)}>Keep editing</Button>
              <Button variant="destructive" onClick={() => onClose(failed)}>Discard changes</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </DialogContent>
    </Dialog>
  );
}
