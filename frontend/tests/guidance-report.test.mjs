import { test } from 'node:test';
import assert from 'node:assert/strict';
import { breakdown, searchRows, share, visibleCategories } from '../src/app/guidance-office/reports/report-model.ts';

const row = (values) => ({ school: 'S1', course: 'ALL', year: '2025-2026', termDescription: 'First Semester', reasonForReferral: 'A', count: 1, ...values });

test('ranks categories, adds repeated rows and shows a year without referrals as 0', () => {
  const rows = [row({ reasonForReferral: 'B', count: 2 }), row({}), row({ school: 'S2' }), row({ year: '2023-2024', count: 4 }), row({ reasonForReferral: 'C', count: 2 })];
  assert.deepEqual(breakdown(rows, 'reason'), {
    years: ['2023-2024', '2024-2025', '2025-2026'], totals: [4, 0, 6], total: 10,
    categories: [{ name: 'A', counts: [4, 0, 2], total: 6 }, { name: 'B', counts: [0, 0, 2], total: 2 }, { name: 'C', counts: [0, 0, 2], total: 2 }],
  });
  assert.deepEqual(breakdown([], 'reason'), { years: [], totals: [], total: 0, categories: [] });
});

test('keeps terms in calendar order', () => {
  const rows = [row({ termDescription: 'Short Term', count: 9 }), row({ termDescription: 'Second Semester', count: 5 }), row({})];
  assert.deepEqual(breakdown(rows, 'term').categories.map(({ name }) => name), ['First Semester', 'Second Semester', 'Short Term']);
});

test('shows ten categories, plus a selected one from further down', () => {
  const rows = Array.from({ length: 13 }, (_, index) => row({ course: `C${String(index).padStart(2, '0')}`, count: 20 - index }));
  const { categories } = breakdown(rows, 'course');
  const names = (selected, all) => visibleCategories(categories, selected, all).map(({ name }) => name);
  assert.equal(names(null, false).length, 10);
  assert.equal(names('C03', false).length, 10);
  assert.deepEqual(names('C12', false).slice(-2), ['C09', 'C12']);
  assert.equal(names(null, true).length, 13);
});

test('rounds shares without hiding small ones', () => {
  assert.deepEqual([share(1, 4), share(1, 500), share(0, 5), share(0, 0)], ['25%', 'less than 1%', '0%', '0%']);
});

test('searches every column for all the words', () => {
  const rows = [row({ reasonForReferral: 'CAREER GUIDANCE' }), row({ termDescription: 'Short Term' })];
  assert.deepEqual(searchRows(rows, ' career 2025 '), [rows[0]]);
  assert.equal(searchRows(rows, '').length, 2);
});
