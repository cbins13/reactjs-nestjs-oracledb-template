'use client';

import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  PATIENT_TYPES,
  PURPOSES,
} from '../../kiosk-issuance';
import { generateReport } from './actions';
import { drawChart, chartPdf, download, exportCanvas } from './report-images';
import {
  reportCharts,
  TABLE_FIELDS,
  toCsv,
  type Chart,
  type ReportRow,
} from './report-model';

function ChartCard({ chart }: { chart: Chart }) {
  const target = useRef<HTMLDivElement>(null);
  useEffect(() => {
    target.current?.replaceChildren(drawChart(chart));
  }, [chart]);
  return (
    <figure className="overflow-hidden rounded-lg border bg-white">
      <div
        ref={target}
        aria-hidden="true"
        className="[&_canvas]:h-auto [&_canvas]:w-full"
      />
      <figcaption className="sr-only">
        <h3>{chart.title}</h3>
        <ul>
          {chart.rows.map(({ label, counts }) => (
            <li key={label}>
              {label}:{' '}
              {counts
                .map((count, index) =>
                  chart.series[index]
                    ? `${chart.series[index]} ${count}`
                    : count,
                )
                .join(', ')}
            </li>
          ))}
        </ul>
      </figcaption>
    </figure>
  );
}

const PAGE_SIZE = 25;
type Column = (typeof TABLE_FIELDS)[number][0];

export function TicketReports({ today }: { today: string }) {
  const [date, setDate] = useState(today);
  const [patient, setPatient] = useState('');
  const [service, setService] = useState('');
  const [rows, setRows] = useState<ReportRow[] | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [chartIndex, setChartIndex] = useState('all');
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<{ column: Column; desc: boolean }>({
    column: 'DATETIME',
    desc: false,
  });
  const [exporting, setExporting] = useState(false);
  const request = useRef(0);
  const charts = useMemo(
    () => (rows?.length ? reportCharts(rows) : []),
    [rows],
  );
  const shown =
    chartIndex === 'all'
      ? charts
      : charts.filter((_, i) => String(i) === chartIndex);
  const sorted = useMemo(
    () =>
      [...(rows ?? [])].sort(
        (a, b) =>
          (sort.desc ? -1 : 1) *
            (a[sort.column] ?? '').localeCompare(
              b[sort.column] ?? '',
              undefined,
              { numeric: true },
            ) || a.ID - b.ID,
      ),
    [rows, sort],
  );
  const pages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));

  function clearFilters() {
    setDate(today);
    setPatient('');
    setService('');
  }
  function clearResults() {
    request.current++;
    clearFilters();
    setRows(null);
    setMessage('');
    setBusy(false);
    setChartIndex('all');
    setPage(1);
  }
  async function generate(event: FormEvent) {
    event.preventDefault();
    if (!date || date > today || !patient || !service || busy) return;
    const [year, month, day] = date.split('-');
    const id = ++request.current;
    setBusy(true);
    setMessage('');
    try {
      const result = await generateReport({
        selectedDate: `${month}/${day}/${year}`,
        userType: patient,
        queueType: service,
      });
      if (request.current !== id) return;
      setRows(result.ok ? result.data.data : null);
      setError(!result.ok && result.status !== 404);
      if (!result.ok)
        setMessage(result.status === 404 ? 'No tickets found.' : result.error);
      if (result.ok && !result.data.data.length)
        setMessage('No tickets found.');
      setPage(1);
    } catch {
      if (request.current === id) {
        setRows(null);
        setError(true);
        setMessage('The report could not be generated.');
      }
    } finally {
      if (request.current === id) setBusy(false);
    }
  }

  const timestamp = () => new Date().toISOString().replaceAll(/[:.]/g, '-');
  async function exportChart(kind: 'png' | 'pdf') {
    setExporting(true);
    try {
      const blob =
        kind === 'pdf'
          ? await chartPdf(shown)
          : await new Promise<Blob>((resolve, reject) =>
              exportCanvas(shown).toBlob((value) =>
                value ? resolve(value) : reject(new Error('Export failed.')),
              ),
            );
      download(blob, `hsu-charts-${timestamp()}.${kind}`);
    } catch {
      setError(true);
      setMessage('The chart export failed.');
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-xl border bg-card p-4">
        <h2 className="mb-3 font-semibold">Filters</h2>
        <form className="flex flex-wrap items-end gap-3" onSubmit={generate}>
          <label className="grid gap-1 text-sm">
            Start date{' '}
            <Input
              type="date"
              required
              max={today}
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </label>
          <label className="grid gap-1 text-sm">
            Patient type{' '}
            <NativeSelect
              required
              value={patient}
              onChange={(e) => setPatient(e.target.value)}
            >
              <option value="">Select patient type</option>
              <option value="ALL">All</option>
              {PATIENT_TYPES.map((type) => (
                <option key={type}>{type}</option>
              ))}
            </NativeSelect>
          </label>
          <label className="grid gap-1 text-sm">
            Service{' '}
            <NativeSelect
              required
              value={service}
              onChange={(e) => setService(e.target.value)}
            >
              <option value="">Select service</option>
              <option value="ALL">All</option>
              {PURPOSES.map((purpose) => (
                <option key={purpose}>{purpose}</option>
              ))}
            </NativeSelect>
          </label>
          <Button
            type="submit"
            disabled={!date || date > today || !patient || !service || busy}
          >
            {busy ? 'Generating…' : 'Generate Report'}
          </Button>
          <Button type="button" variant="outline" onClick={clearFilters}>
            Clear Filters
          </Button>
          <Button type="button" variant="outline" onClick={clearResults}>
            Clear Results
          </Button>
        </form>
      </section>
      {shown.length > 0 && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="mr-auto font-semibold">Charts</h2>
            <NativeSelect
              aria-label="Chart selection"
              value={chartIndex}
              onChange={(event) => setChartIndex(event.target.value)}
            >
              <option value="all">All Charts</option>
              {charts.map((chart, i) => (
                <option key={chart.title} value={i}>
                  {chart.title}
                </option>
              ))}
            </NativeSelect>
            <Button
              variant="outline"
              disabled={exporting}
              onClick={() => void exportChart('png')}
            >
              Download PNG
            </Button>
            <Button
              variant="outline"
              disabled={exporting}
              onClick={() => void exportChart('pdf')}
            >
              Download PDF
            </Button>
          </div>
          <div className="grid gap-3 lg:grid-cols-2">
            {shown.map((chart) => (
              <ChartCard chart={chart} key={chart.title} />
            ))}
          </div>
        </section>
      )}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-semibold">Table</h2>
          {sorted.length > 0 && (
            <Button
              variant="outline"
              onClick={() =>
                download(
                  new Blob(['\uFEFF', toCsv(sorted)], {
                    type: 'text/csv;charset=utf-8',
                  }),
                  `hsu-tickets-${timestamp()}.csv`,
                )
              }
            >
              Download CSV
            </Button>
          )}
        </div>
        {message && (
          <p
            role={error ? 'alert' : 'status'}
            className={error ? 'text-destructive' : 'text-muted-foreground'}
          >
            {message}
          </p>
        )}
        {!rows && !message && (
          <p className="text-sm text-muted-foreground">
            {busy ? 'Loading report…' : 'Generate a report to view tickets.'}
          </p>
        )}
        {sorted.length > 0 && (
          <>
            <div className="rounded-xl border bg-card">
              <Table>
                <TableHeader>
                  <TableRow>
                    {TABLE_FIELDS.map(([key, label]) => (
                      <TableHead
                        key={key}
                        aria-sort={
                          sort.column === key
                            ? sort.desc
                              ? 'descending'
                              : 'ascending'
                            : undefined
                        }
                      >
                        <button
                          type="button"
                          className="rounded p-1 hover:bg-muted"
                          onClick={() => {
                            setSort({
                              column: key,
                              desc: sort.column === key && !sort.desc,
                            });
                            setPage(1);
                          }}
                        >
                          {label}
                        </button>
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sorted
                    .slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
                    .map((row) => (
                      <TableRow key={row.ID}>
                        {TABLE_FIELDS.map(([key]) => (
                          <TableCell key={key}>
                            {key === 'DATETIME'
                              ? row[key].slice(0, 16).replace('T', ' ')
                              : row[key] || '—'}
                          </TableCell>
                        ))}
                      </TableRow>
                    ))}
                </TableBody>
              </Table>
            </div>
            <div className="flex items-center justify-end gap-2">
              <span className="text-sm">
                Page {page} of {pages} · {sorted.length} tickets
              </span>
              <Button
                variant="outline"
                disabled={page === 1}
                onClick={() => setPage(page - 1)}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                disabled={page === pages}
                onClick={() => setPage(page + 1)}
              >
                Next
              </Button>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
