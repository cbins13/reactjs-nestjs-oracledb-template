import assert from 'node:assert/strict';
import { test } from 'node:test';
import { issueTicket } from '../src/app/health-services-unit/kiosk-issuance.ts';

const selection = { userType: 'Student', queueType: 'Dental' };
const reservation = { ticket: 'SD003', reservationKey: 'original receipt' };
const draft = { ...selection, ...reservation };
const ok = (data) => ({ ok: true, data });

test('checks status and saves the reservation before exposing the ticket', async () => {
  const calls = [];
  const result = await issueTicket(
    {
      status: async () => {
        calls.push('status');
        return ok('ACTIVE');
      },
      reserve: async (input) => {
        calls.push('reserve');
        assert.deepEqual(input, selection);
        return ok(reservation);
      },
      save: async (input) => {
        calls.push('save');
        assert.deepEqual(input, draft);
        return ok({ id: 3, ticket: 'SD003' });
      },
    },
    { selection },
  );
  assert.deepEqual(calls, ['status', 'reserve', 'save']);
  assert.equal(result.kind, 'saved');
  assert.equal(result.ticket.ticket, 'SD003');
  assert.equal('reservationKey' in result.ticket, false);
});

test('paused queues do not reserve or save tickets', async () => {
  const result = await issueTicket(
    {
      status: async () => ok('INACTIVE'),
      reserve: assert.fail,
      save: assert.fail,
    },
    { selection },
  );
  assert.deepEqual(result, { kind: 'paused' });
});

test('uncertain saves preserve the same draft until a committed retry can be shown', async () => {
  const lost = await issueTicket(
    {
      status: async () => ok('ACTIVE'),
      reserve: async () => ok(reservation),
      save: async () => ({ ok: false, status: 503, message: 'Unavailable' }),
    },
    { selection },
  );
  assert.equal(lost.kind, 'unresolved');
  assert.deepEqual(lost.draft, draft);
  const saved = await issueTicket(
    {
      status: assert.fail,
      reserve: assert.fail,
      save: async (input) => {
        assert.strictEqual(input, lost.draft);
        return ok({ id: 3, ticket: 'SD003', alreadySaved: true });
      },
    },
    { draft: lost.draft },
  );
  assert.equal(saved.kind, 'saved');
  assert.equal(saved.ticket.ticket, draft.ticket);
});

test('a missing or mismatched success response cannot expose a printable ticket', async () => {
  for (const response of [
    ok({ id: 3, ticket: 'SD004' }),
    ok({ ticket: 'SD003' }),
  ]) {
    const result = await issueTicket(
      { status: assert.fail, reserve: assert.fail, save: async () => response },
      { draft },
    );
    assert.equal(result.kind, 'unresolved');
    assert.strictEqual(result.draft, draft);
  }
});

test('a definitive rejection clears the draft and retains the explanation', async () => {
  for (const failure of [
    { status: 400 },
    { status: 409, code: 'CONFLICT' },
    { status: 409, code: 'CONSULT_LIMIT_REACHED' },
  ]) {
    const result = await issueTicket(
      {
        status: assert.fail,
        reserve: assert.fail,
        save: async () => ({
          ok: false,
          message: 'Please choose again.',
          ...failure,
        }),
      },
      { draft },
    );
    assert.deepEqual(result, {
      kind: 'error',
      message: 'Please choose again.',
      code: failure.code,
    });
  }
});
