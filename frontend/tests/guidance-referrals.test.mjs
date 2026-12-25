import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dateLabel, optionsFor } from '../src/app/guidance-office/referrals/referral-groups.ts';

test('formats a referral date without moving it to another day', () => {
  assert.equal(dateLabel('2026-08-14'), 'Aug 14, 2026');
  assert.equal(dateLabel(null), '—');
});

test('shows selected codes that have left the category list', () => {
  const known = { code: 1, label: 'IG', description: 'Individual guidance' };
  assert.deepEqual(optionsFor([1, 99], [known]), [known, { code: 99, label: 'Code 99', description: 'Code 99 (no longer in the list)' }]);
});
