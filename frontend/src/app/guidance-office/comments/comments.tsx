'use client';

import { useMemo, useState } from 'react';
import { createColumnHelper } from '@tanstack/react-table';
import { FormError, FormSuccess } from '@/components/admin/form-error';
import { DataTable, type AppColumnDef } from '@/components/data-table/data-table';
import { type AppFeatures } from '@/components/data-table/features';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { EditIcon, RefreshIcon } from '@/lib/icons';
import { loadComments } from '../actions';
import { StudentWorkspace } from '../student-workspace';
import { termLabel } from '../term';
import type { StudentComment, StudentSummary } from '../types';
import { useStudentData } from '../use-student-data';
import { CommentDialog } from './comment-dialog';

type Access = { canCreate: boolean; canEdit: boolean };
const helper = createColumnHelper<AppFeatures, StudentComment>();

function StudentComments({ student, canCreate, canEdit }: Access & { student: StudentSummary }) {
  const { data, failed, reload } = useStudentData(loadComments, student.idNumber);
  const [dialog, setDialog] = useState<{ comment?: StudentComment } | null>(null);
  const [saved, setSaved] = useState('');

  const columns = useMemo(() => helper.columns([
    helper.accessor('term', {
      header: 'Term', enableHiding: false,
      cell: ({ getValue }) => <><span className="font-medium">{getValue()}</span><span className="block text-xs text-muted-foreground">{termLabel(getValue())}</span></>,
    }),
    helper.accessor('category', {
      header: 'Description', enableHiding: false,
      cell: ({ getValue }) => <span className="block min-w-48 whitespace-normal">{getValue()}</span>,
    }),
    helper.accessor((comment) => comment.status ?? '', {
      id: 'status', header: 'Status', enableHiding: false,
      cell: ({ getValue }) => (getValue() ? <Badge variant="secondary">{getValue()}</Badge> : '—'),
    }),
    helper.accessor((comment) => comment.username ?? '', { id: 'username', header: 'Added by', enableHiding: false, cell: ({ getValue }) => getValue() || '—' }),
    helper.accessor((comment) => comment.notes ?? '', {
      id: 'notes', header: 'Additional comments', enableHiding: false,
      cell: ({ getValue }) => <span className="block min-w-48 break-words whitespace-pre-wrap">{getValue() || '—'}</span>,
    }),
    ...(canEdit ? [helper.display({
      id: 'actions', header: () => <span className="sr-only">Actions</span>, enableSorting: false, enableHiding: false, meta: { align: 'end' },
      cell: ({ row: { original } }) => (
        <Button size="sm" variant="outline" aria-label={`Edit ${original.term} comment: ${original.category}`}
          onClick={() => { setSaved(''); setDialog({ comment: original }); }}><EditIcon className="size-4" />Edit</Button>
      ),
    })] : []),
  ]) as AppColumnDef<StudentComment>[], [canEdit]);

  if (failed || (data && !data.ok)) {
    return (
      <div className="space-y-3">
        <FormSuccess message={saved} />
        <FormError message={data && !data.ok ? data.error : 'We could not load this student’s comments. Please try again.'} />
        <Button variant="outline" onClick={() => reload()}><RefreshIcon className="size-4" />Try again</Button>
      </div>
    );
  }
  if (!data) return <div role="status"><span className="sr-only">Loading comments</span><Skeleton className="h-48 rounded-xl" /></div>;

  const { comments, categories } = data.data;
  return (
    <div className="space-y-4">
      {canCreate && <Button onClick={() => { setSaved(''); setDialog({}); }}>Add new comment</Button>}
      <FormSuccess message={saved} />
      <DataTable mode="client" columns={columns} data={comments} getRowId={(comment) => `${comment.term}-${comment.categoryCode}`}
        emptyMessage="This student has no Guidance Office comments." bulkDelete={null} />
      {dialog && (
        <CommentDialog student={student} comment={dialog.comment} categories={categories} onClose={() => setDialog(null)}
          onSaved={() => { setDialog(null); setSaved(dialog.comment ? 'Comment updated.' : 'Comment added.'); reload(true); }} />
      )}
    </div>
  );
}

export function Comments(access: Access) {
  return <StudentWorkspace>{(student) => <StudentComments student={student} {...access} />}</StudentWorkspace>;
}
