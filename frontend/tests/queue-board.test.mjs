import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBoard,
  shouldChime,
  pollDelay,
} from '../src/app/health-services-unit/viewing/board-model.ts';

const when = (hour) => `2026-12-21T${hour}:00:00`;
const row = (id, fields = {}) => ({
  id,
  ticket: `SC00${id}`,
  userType: 'Student',
  queueType: 'Consultation',
  status: 'WAITING',
  priority: null,
  datetime: when('11'),
  ...fields,
});

test('sorts waiting tickets by priority, issue time and ID; Vaccine has its own column', () => {
  const board = buildBoard([
    row(5, { priority: 'URGENT' }),
    row(6, { priority: 'EMERGENCY' }),
    row(4),
    row(2),
    row(3, { userType: 'Employee', queueType: 'Vaccine' }),
    row(1, { userType: 'Employee', status: null }),
    row(7, { status: 'COMPLETED' }),
    row(8, { status: 'VOIDED' }),
    row(9, { status: 'SERVING', datetime: when('10') }),
    row(10, { status: 'SERVING', priority: 'EMERGENCY' }),
  ]);
  assert.deepEqual(
    board.waiting.Student.map(({ id }) => id),
    [6, 5, 2, 4],
  );
  assert.deepEqual(
    board.waiting.Employee.map(({ id }) => id),
    [1],
  );
  assert.deepEqual(
    board.waiting.Vaccine.map(({ id }) => id),
    [3],
  );
  assert.deepEqual(
    board.serving.map(({ id }) => id),
    [9, 10],
  );
});

test('chimes only for IDs observed changing from waiting to serving', () => {
  const serving = row(1, { status: 'SERVING' });
  assert.equal(shouldChime(null, [serving]), false);
  assert.equal(shouldChime([row(2)], [serving]), false);
  assert.equal(shouldChime([serving], [serving]), false);
  assert.equal(
    shouldChime(
      [row(1, { status: null })],
      [serving, row(2, { status: 'SERVING' })],
    ),
    true,
  );
});

test('jitters polling and caps failed queue refreshes at 60 seconds', () => {
  assert.equal(pollDelay(15_000, 60_000, 0, 0), 13_500);
  assert.equal(pollDelay(15_000, 60_000, 1, 0.5), 30_000);
  assert.equal(pollDelay(15_000, 60_000, 8, 1), 60_000);
});
