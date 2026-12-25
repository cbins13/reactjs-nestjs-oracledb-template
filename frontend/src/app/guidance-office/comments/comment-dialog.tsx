'use client';

import { useState, useTransition, type FormEvent } from 'react';
import { FormError } from '@/components/admin/form-error';
import { Button } from '@/components/ui/button';
import { Combobox } from '@/components/ui/combobox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import { addComment, editComment } from '../actions';
import { termLabel } from '../term';
import type { CommentCategory, StudentComment, StudentSummary } from '../types';

const NOTES_BYTES = 1500;
const STATUSES = ['', 'OK'];

/** Adds a comment, or edits one when `comment` is given. */
export function CommentDialog({ student, comment, categories, onClose, onSaved }: {
  student: StudentSummary; comment?: StudentComment; categories: CommentCategory[]; onClose: () => void; onSaved: () => void;
}) {
  const storedStatus = comment?.status ?? '';
  const [term, setTerm] = useState(comment?.term ?? '');
  const [category, setCategory] = useState(categories.find(({ code }) => code === comment?.categoryCode) ?? null);
  const [status, setStatus] = useState(storedStatus);
  const [notes, setNotes] = useState(comment?.notes ?? '');
  const [error, setError] = useState('');
  const [pending, start] = useTransition();

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!/^\d{5}$/.test(term)) return setError('Enter a five-digit term, for example 20271.');
    if (!category) return setError('Choose a category.');
    if (new TextEncoder().encode(notes.trim()).length > NOTES_BYTES) return setError(`The comments are too long. The limit is ${NOTES_BYTES} characters.`);
    setError('');
    const input = { term, categoryCode: category.code, notes };
    start(async () => {
      try {
        const result = comment
          ? await editComment(student.idNumber, comment, { ...input, ...(status !== storedStatus ? { status } : {}) })
          : await addComment(student.idNumber, input);
        if (result.ok) onSaved();
        else setError(result.error);
      } catch {
        setError('We could not confirm that this was saved. Check the list before trying again.');
      }
    });
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !pending && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{comment ? 'Edit comment' : 'Add new comment'}</DialogTitle>
          <DialogDescription>{student.firstName} {student.lastName}, {student.idNumber}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="space-y-4" aria-busy={pending}>
          <div className="space-y-2">
            <Label htmlFor="comment-term">Term</Label>
            <Input id="comment-term" inputMode="numeric" maxLength={5} autoComplete="off" placeholder="e.g. 20271" value={term} disabled={pending}
              aria-describedby="comment-term-help" onChange={(event) => setTerm(event.target.value)} />
            <p id="comment-term-help" className="text-xs text-muted-foreground">
              {/^\d{5}$/.test(term) ? termLabel(term) : 'The year the academic year ends, then 1, 2 or 3 for the semester.'}
            </p>
          </div>
          <div className="space-y-2">
            <span className="text-sm leading-none font-medium" aria-hidden="true">Category</span>
            <Combobox aria-label="Category" items={categories} value={category} onValueChange={setCategory} disabled={pending}
              getKey={({ code }) => code} getLabel={({ description }) => description} placeholder="Type to search" emptyText="No matching category." />
            {category && <p className="text-xs text-muted-foreground">{category.description}</p>}
          </div>
          {comment && (
            <div className="space-y-2">
              <Label htmlFor="comment-status">Status</Label>
              <NativeSelect id="comment-status" value={status} disabled={pending} onChange={(event) => setStatus(event.target.value)}>
                {/* An older status outside the usual two stays selectable, so saving does not change it. */}
                {[...new Set([...STATUSES, storedStatus])].map((value) => <option key={value} value={value}>{value || 'Blank'}</option>)}
              </NativeSelect>
            </div>
          )}
          <div className="space-y-2">
            <Label htmlFor="comment-notes">Additional comments (optional)</Label>
            <Textarea id="comment-notes" rows={4} className="max-h-60" value={notes} disabled={pending} onChange={(event) => setNotes(event.target.value)} />
          </div>
          <FormError message={error} />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={pending}>Cancel</Button>
            <Button type="submit" disabled={pending}>{pending && <Spinner />}{comment ? 'Save changes' : 'Add comment'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
