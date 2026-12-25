'use client';

import { createContext, useContext, useState, type ReactNode } from 'react';
import type { StudentSummary } from './types';

type SelectedStudent = {
  student: StudentSummary | null;
  select: (student: StudentSummary | null) => void;
};

const SelectedStudentContext = createContext<SelectedStudent | null>(null);

/**
 * Lives in the Guidance Office layout, so the selection survives moving between its pages.
 * It is kept in memory only: student details never reach the URL or browser storage.
 */
export function SelectedStudentProvider({ children }: { children: ReactNode }) {
  const [student, select] = useState<StudentSummary | null>(null);
  return <SelectedStudentContext value={{ student, select }}>{children}</SelectedStudentContext>;
}

export function useSelectedStudent(): SelectedStudent {
  const value = useContext(SelectedStudentContext);
  if (!value) throw new Error('useSelectedStudent must be used inside the Guidance Office layout.');
  return value;
}
