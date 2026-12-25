'use client';

import { useMemo, useRef, useState, type FormEvent } from 'react';
import { createColumnHelper } from '@tanstack/react-table';
import { download } from '@/app/health-services-unit/(workspace)/reports/report-images';
import { csvCell } from '@/app/health-services-unit/(workspace)/reports/report-model';
import { FormError } from '@/components/admin/form-error';
import { DataTable, type AppColumnDef } from '@/components/data-table/data-table';
import { type AppFeatures } from '@/components/data-table/features';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Combobox } from '@/components/ui/combobox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { Spinner } from '@/components/ui/spinner';
import { generateReport } from '../actions';
import type { ReportFilters, ReportOptions, ReportRow } from '../types';
import { CourseBars, YearBars } from './report-charts';
import { DIMENSIONS, TOP_COURSES, courseRanking, searchRows, yearChart, type Dimension } from './report-model';

const ALL = 'ALL';
const BLANK = { startYear: '', endYear: '', school: ALL, term: ALL, course: ALL, breakdownByCourse: false };
type Report = { id: number; filters: ReportFilters; rows: ReportRow[] };

const helper = createColumnHelper<AppFeatures, ReportRow>();
const wrapped = ({ getValue }: { getValue: () => string }) => <span className="block min-w-32 whitespace-normal">{getValue()}</span>;

function reportColumns(byCourse: boolean) {
  return helper.columns([
    helper.accessor('school', { header: 'School', enableHiding: false }),
    ...(byCourse ? [helper.accessor('course', { header: 'Course', enableHiding: false })] : []),
    helper.accessor('year', { header: 'Academic year', enableHiding: false }),
    helper.accessor('termDescription', { header: 'Term', enableHiding: false }),
    helper.accessor('reasonForReferral', { header: 'Referral reason', enableHiding: false, cell: wrapped }),
    helper.accessor('count', { header: 'Count', enableHiding: false, meta: { align: 'end' }, cell: ({ getValue }) => <span className="tabular-nums">{getValue()}</span> }),
  ]) as AppColumnDef<ReportRow>[];
}

function toCsv(rows: ReportRow[], byCourse: boolean) {
  const line = (values: string[]) => values.map(csvCell).join(',');
  return [
    line(['School', ...(byCourse ? ['Course'] : []), 'Academic year', 'Term', 'Referral reason', 'Count']),
    ...rows.map((row) => line([row.school, ...(byCourse ? [row.course] : []), row.year, row.termDescription, row.reasonForReferral, String(row.count)])),
  ].join('\r\n');
}

function ReportChart({ report: { filters, rows } }: { report: Report }) {
  const [dimension, setDimension] = useState<Dimension>('reason');
  const [course, setCourse] = useState<string | null>(null);
  const [allCourses, setAllCourses] = useState(false);
  const courses = useMemo(() => [...new Set(rows.map((row) => row.course))].sort((a, b) => a.localeCompare(b)), [rows]);
  const ranked = dimension === 'course' && !course;
  const dimensions = (Object.keys(DIMENSIONS) as Dimension[]).filter((key) => key !== 'course' || filters.breakdownByCourse);

  return (
    <section aria-label="Chart" className="space-y-5 rounded-xl border bg-card p-4">
      <div className="flex flex-wrap items-end gap-3">
        <h2 className="mr-auto self-center font-semibold">Referral reasons by {dimension !== 'reason' && `${DIMENSIONS[dimension].label.toLowerCase()} and `}academic year</h2>
        <div className="grid gap-1.5">
          <Label htmlFor="chart-dimension">Show by</Label>
          <NativeSelect id="chart-dimension" className="w-32" value={dimension} onChange={(event) => setDimension(event.target.value as Dimension)}>
            {dimensions.map((key) => <option key={key} value={key}>{DIMENSIONS[key].label}</option>)}
          </NativeSelect>
        </div>
        {dimension === 'course' && (
          <div className="grid gap-1.5">
            <span aria-hidden="true" className="block text-sm leading-none font-medium">Course</span>
            <Combobox aria-label="Course in the chart" className="w-52" items={courses} value={course} onValueChange={setCourse}
              getKey={(item) => item} getLabel={(item) => item} placeholder="All courses" emptyText="No matching course." />
          </div>
        )}
        {ranked && courses.length > TOP_COURSES && (
          <div className="grid gap-1.5">
            <Label htmlFor="chart-scope">Courses shown</Label>
            <NativeSelect id="chart-scope" className="w-40" value={allCourses ? 'all' : 'top'} onChange={(event) => setAllCourses(event.target.value === 'all')}>
              <option value="top">Top {TOP_COURSES} + Other</option>
              <option value="all">All courses</option>
            </NativeSelect>
          </div>
        )}
      </div>
      {ranked
        ? <CourseBars ranking={courseRanking(rows, allCourses)} />
        : <YearBars chart={yearChart(dimension === 'course' ? rows.filter((row) => row.course === course) : rows, dimension)} />}
    </section>
  );
}

function ReportTable({ report: { filters, rows } }: { report: Report }) {
  const [search, setSearch] = useState('');
  const byCourse = filters.breakdownByCourse;
  const columns = useMemo(() => reportColumns(byCourse), [byCourse]);
  const shown = useMemo(() => searchRows(rows, search), [rows, search]);
  const ids = useMemo(() => new Map(rows.map((row, index) => [row, String(index)])), [rows]);
  return (
    <section aria-label="Report details" className="space-y-1">
      <div className="flex flex-wrap items-end gap-3">
        <h2 className="mr-auto self-center font-semibold">Details</h2>
        <Input type="search" aria-label="Search the details" placeholder="Search the details" className="w-56" value={search} onChange={(event) => setSearch(event.target.value)} />
        <Button variant="outline" disabled={!shown.length}
          onClick={() => download(new Blob(['\uFEFF', toCsv(shown, byCourse)], { type: 'text/csv;charset=utf-8' }), `guidance-referrals-${filters.startYear}-${filters.endYear}.csv`)}>
          Download CSV{shown.length < rows.length && ` (${shown.length} rows)`}
        </Button>
      </div>
      <DataTable mode="client" pageSize={25} columns={columns} data={shown} getRowId={(row) => ids.get(row)!} emptyMessage="No details match your search." />
    </section>
  );
}

export function GuidanceReports({ options }: { options: ReportOptions }) {
  const [draft, setDraft] = useState(BLANK);
  const [report, setReport] = useState<Report | null>(null);
  const [editing, setEditing] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  // An answer is ignored when the report was cleared while it was loading.
  const request = useRef(0);
  const change = (values: Partial<typeof BLANK>) => setDraft((current) => ({ ...current, ...values }));

  async function apply(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    if (![draft.startYear, draft.endYear].every((year) => /^[1-9]\d{3}$/.test(year))) return setError('Enter four-digit years, for example 2025 and 2026.');
    const filters: ReportFilters = { ...draft, startYear: Number(draft.startYear), endYear: Number(draft.endYear) };
    if (filters.startYear >= filters.endYear) return setError('The start year must be before the end year.');
    const id = ++request.current;
    setError('');
    setPending(true);
    try {
      const result = await generateReport(filters);
      if (id !== request.current) return;
      if (result.ok) {
        setReport({ id, filters, rows: result.data.rows });
        setEditing(false);
      } else setError(result.error);
    } catch {
      if (id === request.current) setError('The report could not be generated. Please try again.');
    } finally {
      if (id === request.current) setPending(false);
    }
  }

  function clear() {
    request.current += 1;
    setDraft(BLANK);
    setReport(null);
    setError('');
    setPending(false);
    setEditing(true);
  }

  const applied = report?.filters;
  const total = report?.rows.reduce((sum, { count }) => sum + count, 0) ?? 0;
  const choices = (all: string, values: string[]) => [<option key={ALL} value={ALL}>{all}</option>, ...values.map((value) => <option key={`value-${value}`} value={value}>{value}</option>)];

  return (
    <div className="space-y-6">
      {editing && (
        <form onSubmit={apply} noValidate aria-busy={pending} aria-label="Report filters" className="space-y-4 rounded-xl border bg-card p-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-2">
              <Label htmlFor="report-start">Start year</Label>
              <Input id="report-start" inputMode="numeric" maxLength={4} autoComplete="off" placeholder="e.g. 2025" value={draft.startYear} aria-describedby="report-years" onChange={(event) => change({ startYear: event.target.value })} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="report-end">End year</Label>
              <Input id="report-end" inputMode="numeric" maxLength={4} autoComplete="off" placeholder="e.g. 2026" value={draft.endYear} aria-describedby="report-years" onChange={(event) => change({ endYear: event.target.value })} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="report-school">School</Label>
              <NativeSelect id="report-school" value={draft.school} onChange={(event) => change({ school: event.target.value })}>{choices('All schools', options.schools)}</NativeSelect>
            </div>
            <div className="space-y-2">
              <Label htmlFor="report-term">Term</Label>
              <NativeSelect id="report-term" value={draft.term} onChange={(event) => change({ term: event.target.value })}>{choices('All terms', options.terms)}</NativeSelect>
            </div>
          </div>
          <p id="report-years" className="text-xs text-muted-foreground">2025 to 2026 covers academic year 2025-2026. 2024 to 2026 covers two academic years.</p>
          <div className="flex min-h-8 flex-wrap items-center gap-x-6 gap-y-3">
            <label className="flex items-center gap-2 text-sm">
              <Checkbox checked={draft.breakdownByCourse} onCheckedChange={(checked) => change({ breakdownByCourse: checked, course: ALL })} />Break down by course
            </label>
            {draft.breakdownByCourse && (
              <Combobox aria-label="Course" className="w-64" items={options.courses} value={draft.course === ALL ? null : draft.course} onValueChange={(course) => change({ course: course ?? ALL })}
                getKey={(item) => item} getLabel={(item) => item} placeholder="All courses" emptyText="No matching course." />
            )}
          </div>
          <FormError message={error} />
          <div className="flex gap-2">
            <Button type="submit" disabled={pending}>{pending && <Spinner />}Generate report</Button>
            <Button type="button" variant="outline" onClick={clear}>Clear</Button>
          </div>
        </form>
      )}

      {report && applied && (
        <>
          <section aria-label="Report summary" className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl border bg-card p-4">
            <div className="min-w-0 flex-1 basis-64" role="status">
              <p className="font-medium">{total.toLocaleString('en-US')} referral {total === 1 ? 'reason' : 'reasons'} counted</p>
              <p className="text-sm text-muted-foreground">
                {[`${applied.startYear} to ${applied.endYear}`, applied.school === ALL ? 'All schools' : applied.school, applied.term === ALL ? 'All terms' : applied.term,
                  ...(applied.breakdownByCourse ? [applied.course === ALL ? 'All courses' : applied.course] : [])].join(' · ')}
              </p>
            </div>
            {!editing && <Button variant="outline" onClick={() => setEditing(true)}>Change filters</Button>}
            {!editing && <Button variant="outline" onClick={clear}>Clear</Button>}
            <p className="basis-full text-xs text-muted-foreground">
              A referral with two reasons counts twice, so this is not a number of students. Referrals without a reason, or without a matching enrollment and school, are left out.
            </p>
          </section>
          {report.rows.length === 0
            ? <p className="rounded-xl border bg-card p-8 text-center text-sm text-muted-foreground">No referrals match these filters.</p>
            // A new report starts with the default chart and an empty search.
            : <div key={report.id} className="space-y-6"><ReportChart report={report} /><ReportTable report={report} /></div>}
        </>
      )}
    </div>
  );
}
