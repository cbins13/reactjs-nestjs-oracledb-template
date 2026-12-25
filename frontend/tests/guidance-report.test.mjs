import { test } from 'node:test';
import assert from 'node:assert/strict';
import { courseRanking, searchRows, yearChart } from '../src/app/guidance-office/reports/report-model.ts';

const row = (values) => ({ school: 'S1', course: 'ALL', year: '2025-2026', termDescription: 'First Semester', reasonForReferral: 'A', count: 1, ...values });
const total = (rows) => rows.reduce((sum, { count }) => sum + count, 0);

test('stacks each year alphabetically, adds repeated rows and fills gaps with 0', () => {
  const chart = yearChart([row({ reasonForReferral: 'B', count: 2 }), row({}), row({ school: 'S2' }), row({ year: '2023-2024', count: 4 })], 'reason');
  assert.deepEqual(chart, {
    series: [{ name: 'A', total: 6 }, { name: 'B', total: 2 }],
    years: [{ year: '2023-2024', counts: [4, 0], total: 4 }, { year: '2025-2026', counts: [2, 2], total: 4 }],
  });
});

test('combines the smallest series beyond eight without losing any count', () => {
  const rows = Array.from({ length: 10 }, (_, index) => row({ reasonForReferral: `R${index}`, count: 10 - index }));
  assert.equal(yearChart(rows.slice(0, 8), 'reason').series.length, 8);
  const { series, years } = yearChart(rows, 'reason');
  assert.equal(series.length, 8);
  assert.deepEqual(series.at(-1), { name: 'All others', total: 6, members: ['R7', 'R8', 'R9'] });
  assert.equal(years[0].total, total(rows));
});

test('ranks courses, breaks ties by name, and separates a real course named Other', () => {
  const rows = Array.from({ length: 11 }, (_, index) => row({ course: `C${String(index).padStart(2, '0')}`, count: 1 }));
  rows.push(row({ course: 'Other', count: 5, year: '2024-2025' }));
  const { courses, years } = courseRanking(rows, false);
  assert.deepEqual(years, ['2024-2025', '2025-2026']);
  assert.equal(courses.length, 11);
  assert.deepEqual(courses[0], { name: 'Other', counts: [5, 0], total: 5 });
  assert.equal(courses[1].name, 'C00');
  assert.deepEqual(courses.at(-1), { name: 'Other', members: ['C09', 'C10'], counts: [0, 2], total: 2 });
  assert.equal(total(courses.map(({ total: count }) => ({ count }))), total(rows));
  assert.equal(courseRanking(rows, true).courses.length, 12);
  assert.equal(courseRanking(rows.slice(0, 10), false).courses.length, 10);
});

test('searches every column for all the words', () => {
  const rows = [row({ reasonForReferral: 'CAREER GUIDANCE' }), row({ termDescription: 'Short Term' })];
  assert.deepEqual(searchRows(rows, ' career 2025 '), [rows[0]]);
  assert.equal(searchRows(rows, '').length, 2);
});
