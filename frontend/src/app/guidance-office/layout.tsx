import type { ReactNode } from 'react';
import WorkspaceLayout from '@/components/admin/workspace-layout';
import { SelectedStudentProvider } from './selected-student';

export default function GuidanceOfficeLayout({ children }: { children: ReactNode }) {
  return (
    <WorkspaceLayout>
      <SelectedStudentProvider>{children}</SelectedStudentProvider>
    </WorkspaceLayout>
  );
}
