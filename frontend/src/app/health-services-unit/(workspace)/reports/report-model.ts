export type ReportRow = {
  ID: number;
  TICKET: string;
  DATETIME: string;
  USER_TYPE: string | null;
  QUEUE_TYPE: string | null;
  DOCTOR_NAME: string | null;
  DOCTOR_TYPE: string | null;
  STATUS: string | null;
  PRIORITY: string | null;
};

export const TABLE_FIELDS = [
  ['TICKET', 'Ticket'],
  ['DATETIME', 'Issued'],
  ['USER_TYPE', 'Patient'],
  ['QUEUE_TYPE', 'Service'],
  ['DOCTOR_NAME', 'Assigned staff'],
  ['DOCTOR_TYPE', 'Specialization'],
  ['STATUS', 'Status'],
  ['PRIORITY', 'Priority'],
] as const;

type ChartRow = { label: string; counts: number[] };
export type Chart = {
  title: string;
  kind: 'pie' | 'bar' | 'stacked';
  series: string[];
  rows: ChartRow[];
};

function counts(rows: ReportRow[], value: (row: ReportRow) => string) {
  const result = new Map<string, number>();
  for (const row of rows) {
    const key = value(row);
    result.set(key, (result.get(key) ?? 0) + 1);
  }
  return result;
}

const statusOf = (row: ReportRow) => row.STATUS || 'UNKNOWN';
const purposeOf = (row: ReportRow) => row.QUEUE_TYPE || 'UNKNOWN';
const bars = (entries: [string, number][]) =>
  entries.map(([label, count]) => ({ label, counts: [count] }));

export function reportCharts(rows: ReportRow[]): Chart[] {
  const status = [...counts(rows, statusOf)].sort();
  const purpose = [...counts(rows, purposeOf)].sort(
    (a, b) => b[1] - a[1] || a[0].localeCompare(b[0]),
  );
  const matrix = new Map<string, Map<string, number>>();
  for (const row of rows) {
    const key = purposeOf(row);
    const group = matrix.get(key) ?? new Map<string, number>();
    const label = statusOf(row);
    group.set(label, (group.get(label) ?? 0) + 1);
    matrix.set(key, group);
  }
  const timed = rows.filter((row) =>
    /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):/.test(row.DATETIME),
  );
  return [
    {
      title: 'Ticket Status Distribution',
      kind: 'pie',
      series: [],
      rows: bars(status),
    },
    {
      title: 'Queue Type Distribution',
      kind: 'bar',
      series: [],
      rows: bars(purpose),
    },
    {
      title: 'Status Distribution by Queue Type',
      kind: 'stacked',
      series: status.map(([label]) => label),
      rows: purpose.map(([label]) => ({
        label,
        counts: status.map(([name]) => matrix.get(label)?.get(name) ?? 0),
      })),
    },
    {
      title: 'Hourly Ticket Distribution',
      kind: 'bar',
      series: [],
      rows: bars(
        [...counts(timed, (row) => row.DATETIME.slice(11, 13) + ':00')].sort(),
      ),
    },
    {
      title: 'User Type Distribution',
      kind: 'bar',
      series: [],
      rows: bars([...counts(rows, (row) => row.USER_TYPE || 'UNKNOWN')].sort()),
    },
  ];
}

/** Quotes a CSV value and stops spreadsheets from running it as a formula. */
export function csvCell(value: string | null) {
  const safe = value ?? '';
  const escaped = /^[\s]*[=+@-]|^[\t\r\n]/.test(safe) ? "'" + safe : safe;
  return '"' + escaped.replaceAll('"', '""') + '"';
}

export function toCsv(rows: ReportRow[]) {
  return [
    TABLE_FIELDS.map(([, label]) => csvCell(label)).join(','),
    ...rows.map((row) =>
      TABLE_FIELDS.map(([field]) => csvCell(row[field])).join(','),
    ),
  ].join('\r\n');
}
