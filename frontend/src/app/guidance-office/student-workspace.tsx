'use client';

import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { CloseIcon } from '@/lib/icons';
import { useSelectedStudent } from './selected-student';
import { StudentSearch } from './student-search';
import type { StudentSummary } from './types';

/** Shows the search until a student is selected, then the page for that student. */
export function StudentWorkspace({ children }: { children: (student: StudentSummary) => ReactNode }) {
  const { student, select } = useSelectedStudent();
  if (!student) return <StudentSearch onSelect={select} />;
  return (
    <>
      <section aria-label="Selected student" className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border bg-card p-4">
        <div className="min-w-0 flex-1">
          <h2 className="font-medium">{student.lastName}, {[student.firstName, student.middleName].filter(Boolean).join(' ')}</h2>
          <p className="text-sm text-muted-foreground">ID number {student.idNumber}</p>
        </div>
        <Button variant="outline" onClick={() => select(null)}><CloseIcon className="size-4" />Clear student</Button>
      </section>
      {/* The key gives every student a fresh page, so nothing carries over from the last one. */}
      <div key={student.idNumber} className="space-y-6">{children(student)}</div>
    </>
  );
}
