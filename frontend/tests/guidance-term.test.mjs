import { test } from 'node:test';
import assert from 'node:assert/strict';
import { termLabel } from '../src/app/guidance-office/term.ts';

test('labels a term with its semester and the academic year ending in the coded year', () => {
  assert.equal(termLabel('20261'), 'First Semester, 2025-2026');
  assert.equal(termLabel('20262'), 'Second Semester, 2025-2026');
  assert.equal(termLabel(' 20263 '), 'Short Term, 2025-2026');
  assert.equal(termLabel('20269'), 'Unknown Term, 2025-2026');
});

test('leaves malformed terms unchanged', () => {
  assert.equal(termLabel('2026'), '2026');
});
