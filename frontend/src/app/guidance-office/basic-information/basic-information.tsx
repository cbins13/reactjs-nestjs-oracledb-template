'use client';

import { FormError } from '@/components/admin/form-error';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { formatDate } from '@/lib/format';
import { RefreshIcon } from '@/lib/icons';
import { loadBasicInformation } from '../actions';
import { StudentWorkspace } from '../student-workspace';
import { useStudentData } from '../use-student-data';
import { termLabel } from '../term';
import type { StudentProfile, StudentSummary, TermGrades } from '../types';

const SEX: Record<string, string> = { M: 'Male', F: 'Female' };

function Details({ title, items }: { title: string; items: [label: string, value: string | null][] }) {
  return (
    <Card>
      <CardHeader><CardTitle>{title}</CardTitle></CardHeader>
      <CardContent>
        <dl className="grid gap-x-4 gap-y-3 sm:grid-cols-[9rem_1fr]">
          {items.map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="-mt-2 min-w-0 break-words sm:mt-0">{value?.trim() || <span className="text-muted-foreground">Not on record</span>}</dd>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  );
}

function Profile({ profile }: { profile: StudentProfile }) {
  const { yearLevel, latestTerm, sex } = profile;
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Details title="Personal information" items={[
        ['ID number', profile.idNumber],
        ['Full name', [profile.firstName, profile.middleName, profile.lastName].filter(Boolean).join(' ')],
        ['Birthday', profile.birthday && formatDate(profile.birthday)],
        ['Sex', sex && (SEX[sex] ?? sex)],
        ['Nationality', profile.nationality],
        ['Civil status', profile.civilStatus],
        ['Religion', profile.religion],
        ['Course', profile.course],
        ['Year level', yearLevel === null ? null : String(yearLevel)],
        ['Latest term', latestTerm && `${termLabel(latestTerm)} (${latestTerm})`],
      ]} />
      <Details title="Contact information" items={[
        ['Baguio address', profile.baguioAddress],
        ['Home address', profile.homeAddress],
        ['Home telephone', profile.homeTelephone],
        ['Cellphone', profile.cellphone],
        ['Email', profile.email],
      ]} />
    </div>
  );
}

function GradeSummary({ terms }: { terms: TermGrades[] }) {
  if (!terms.length) return <p className="text-muted-foreground">This student has no grades on record.</p>;
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Term</TableHead>
          {['Units', 'Pass %', 'Fail %', 'DROP', 'INC', 'NC', 'NFE', 'WP'].map((label) => <TableHead key={label} className="text-right">{label}</TableHead>)}
        </TableRow>
      </TableHeader>
      <TableBody>
        {/* A term can appear twice when the two grade sources disagree. */}
        {terms.map((row, index) => (
          <TableRow key={index} className="tabular-nums">
            <TableCell><span className="font-medium">{row.term}</span> <span className="text-muted-foreground">{termLabel(row.term)}</span></TableCell>
            <TableCell className="text-right">{row.earnedUnits}/{row.attemptedUnits}</TableCell>
            <TableCell className="text-right">{row.passPercent ?? '—'}</TableCell>
            <TableCell className="text-right">{row.failPercent ?? '—'}</TableCell>
            {[row.drop, row.inc, row.nc, row.nfe, row.wp].map((units, column) => <TableCell key={column} className="text-right">{units}</TableCell>)}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function StudentDetails({ student }: { student: StudentSummary }) {
  const { data, failed, reload } = useStudentData(loadBasicInformation, student.idNumber);

  const retry = <Button variant="outline" onClick={() => reload()}><RefreshIcon className="size-4" />Try again</Button>;
  if (failed) return <div className="space-y-3"><FormError message="We could not load this student. Please try again." />{retry}</div>;
  if (!data) {
    return (
      <div role="status" className="grid gap-6 lg:grid-cols-2">
        <span className="sr-only">Loading student information</span>
        <Skeleton className="h-96 rounded-xl" /><Skeleton className="h-96 rounded-xl" />
      </div>
    );
  }

  const { profile, grades } = data;
  return (
    <>
      {profile.ok ? <Profile profile={profile.data} /> : <FormError message={profile.error} />}
      <Card>
        <CardHeader>
          <CardTitle>Grade summary</CardTitle>
          <CardDescription>Units are earned/attempted. DROP, INC, NC, NFE and WP are total units, not numbers of subjects.</CardDescription>
        </CardHeader>
        <CardContent>
          {grades.ok ? <GradeSummary terms={grades.data.gradeHistory} /> : <FormError message={grades.error} />}
        </CardContent>
      </Card>
      {(!profile.ok || !grades.ok) && retry}
    </>
  );
}

export function BasicInformation() {
  return <StudentWorkspace>{(student) => <StudentDetails student={student} />}</StudentWorkspace>;
}
