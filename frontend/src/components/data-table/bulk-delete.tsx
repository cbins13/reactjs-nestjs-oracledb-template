'use client';

import { useState, useTransition } from 'react';
import { FormError } from '@/components/admin/form-error';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Spinner } from '@/components/ui/spinner';
import { toast } from '@/components/ui/toaster';
import type { ActionResult } from '@/lib/api';
import { DeleteIcon } from '@/lib/icons';

/** Keep in step with BULK_DELETE_MAX in backend/src/common/bulk-delete.ts. */
const BULK_DELETE_MAX = 100;

export type BulkDelete<TData> = {
  /** For example ['employee', 'employees']. */
  noun: [one: string, many: string];
  /** Names a row in its checkbox label and in the confirmation. */
  label: (row: TData) => string;
  /** Why this row cannot be deleted. Leave out, or return undefined, when it can. */
  blocked?: (row: TData) => string | undefined;
  /** What is lost, shown in the confirmation. */
  warning: string;
  /** Deletes all of the rows or none of them. */
  action: (rows: TData[]) => Promise<ActionResult>;
  /** Runs after every attempt. Use it to reload rows that did not come from the page itself. */
  onSettled?: () => void;
};

/** Always takes the same space, so selecting a row does not move the table under the pointer. */
export function BulkDeleteBar<TData>({ bulk, selected, getRowId, canSelect, onClear }: {
  bulk: BulkDelete<TData>; selected: TData[]; getRowId: (row: TData) => string; canSelect: boolean; onClear: () => void;
}) {
  // The rows as they were when the dialog opened, so a refresh cannot change what is being confirmed.
  const [rows, setRows] = useState<TData[] | null>(null);
  const [error, setError] = useState('');
  const [pending, start] = useTransition();
  const [one, many] = bulk.noun;
  const count = (n: number) => `${n} ${n === 1 ? one : many}`;
  const tooMany = selected.length > BULK_DELETE_MAX;

  function close() {
    setRows(null);
    setError('');
  }

  function confirm(chosen: TData[]) {
    start(async () => {
      try {
        const result = await bulk.action(chosen);
        if (result.ok) {
          close();
          onClear();
          // A toast, because deleting the whole last page navigates and mounts the table again.
          toast.success(`${count(chosen.length)} deleted.`);
        } else {
          setError(result.error);
        }
      } catch {
        setError('We could not confirm that these were deleted. Close this and check the list before trying again.');
      }
      bulk.onSettled?.();
    });
  }

  return (
    <div className="flex min-h-8 flex-wrap items-center gap-2 text-sm">
      <span role="status" className="text-muted-foreground">
        {selected.length === 0 ? canSelect && `Select ${many} to delete them together.` : `${count(selected.length)} selected.`}
        {tooMany && ` You can delete up to ${BULK_DELETE_MAX} at a time.`}
      </span>
      {selected.length > 0 && <>
        <Button size="sm" variant="destructive" disabled={tooMany} onClick={() => setRows(selected)}><DeleteIcon className="size-4" />Delete selected</Button>
        <Button size="sm" variant="ghost" onClick={onClear}>Clear selection</Button>
      </>}
      {rows && (
        <Dialog open onOpenChange={(open) => !open && !pending && close()}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Delete {count(rows.length)}?</DialogTitle>
              <DialogDescription>{bulk.warning}</DialogDescription>
            </DialogHeader>
            <ul aria-label={`Selected ${many}`} tabIndex={0} className="max-h-48 list-inside list-disc overflow-y-auto rounded-lg border p-3 break-words">
              {rows.map((row) => <li key={getRowId(row)}>{bulk.label(row)}</li>)}
            </ul>
            <FormError message={error} />
            <DialogFooter>
              <Button variant="outline" onClick={close} disabled={pending}>{error ? 'Close' : 'Cancel'}</Button>
              {/* After a failure the list may be out of date, so people check it and select again. */}
              {!error && <Button variant="destructive" onClick={() => confirm(rows)} disabled={pending}>{pending && <Spinner />}Delete {count(rows.length)}</Button>}
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
