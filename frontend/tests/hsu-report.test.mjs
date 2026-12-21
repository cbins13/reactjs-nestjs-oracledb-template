import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  reportCharts,
  toCsv,
} from '../src/app/health-services-unit/(workspace)/reports/report-model.ts';

const base = {
  ID: 1,
  TICKET: 'SC001',
  USER_TYPE: 'Student',
  QUEUE_TYPE: 'Consultation',
  STATUS: 'WAITING',
  PRIORITY: null,
  DOCTOR_NAME: null,
  DOCTOR_TYPE: null,
  DATETIME: '2026-12-21T11:45:00',
};

test('charts keep voided and unknown statuses and group consistently by Oracle wall-clock hour', () => {
  const [status, purpose, stacked, hourly, patients] = reportCharts([
    base,
    { ...base, ID: 2, STATUS: 'VOIDED', DATETIME: '2026-12-22T11:00:00' },
    { ...base, ID: 3, STATUS: null, QUEUE_TYPE: 'Dental', DATETIME: '' },
  ]);
  assert.deepEqual(
    status.rows.map((row) => row.label),
    ['UNKNOWN', 'VOIDED', 'WAITING'],
  );
  assert.deepEqual(
    purpose.rows.map((row) => row.counts),
    [[2], [1]],
  );
  assert.deepEqual(
    stacked.rows.map((row) => row.counts),
    [
      [0, 1, 1],
      [1, 0, 0],
    ],
  );
  assert.deepEqual(hourly.rows, [{ label: '11:00', counts: [2] }]);
  assert.deepEqual(patients.rows, [{ label: 'Student', counts: [3] }]);
});

test('CSV escapes quotes and treats leading formula characters as text', () => {
  const csv = toCsv([{ ...base, DOCTOR_NAME: '=NAME("test")' }]);
  assert.match(csv, /"'=NAME\(""test""\)"/);
});
