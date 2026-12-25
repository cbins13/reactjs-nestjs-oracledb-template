import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { PERMISSIONS_KEY } from '../access-control/access-control.constants';
import type { AuditsService } from '../audits/audits.service';
import { GuidanceCommentsController } from './guidance-comments.controller';
import { CreateCommentDto, UpdateCommentDto } from './guidance-comments.dto';
import type { GuidanceDatabase } from './guidance-database';
import { GuidanceCommentsService } from './guidance-comments.service';

const input = { id: '0123456', term: '20271', categoryCode: 9, notes: ' Private note ' };
const edit = { ...input, originalTerm: '20262', originalCategoryCode: 6 };

function setup({ student = true, category = true, comment = true, failure }: { student?: boolean; category?: boolean; comment?: boolean; failure?: Error } = {}) {
  const query = jest.fn(async (sql: string, _binds?: unknown[]) => {
    if (/^(INSERT|UPDATE)/.test(sql)) {
      if (failure) throw failure;
      return 1;
    }
    if (sql.includes('FOR UPDATE')) return comment ? [{ COMM_ADD: 'HOLD' }] : [];
    if (sql.includes('"STUDENT"')) return student ? [{}] : [];
    return category ? [{}] : [];
  });
  const log = jest.fn().mockResolvedValue(undefined);
  const db = { query, run: (work: (manager: unknown) => unknown) => work({ query }) };
  const service = new GuidanceCommentsService(db as unknown as GuidanceDatabase, { log } as unknown as AuditsService);
  const written = () => query.mock.calls.find(([sql]) => /^(INSERT|UPDATE)/.test(sql))?.[1];
  return { service, log, written };
}

describe('student comments', () => {
  it('adds a comment as the signed-in user', async () => {
    const { service, written } = setup();
    await service.create(input, 'counselor', {});
    expect(written()).toEqual(['0123456', '20271', 9, 'counselor', 'Private note']);
  });

  it('edits only the comment with the original term and category', async () => {
    const { service, written } = setup();
    await service.update({ ...edit, status: 'OK' }, {});
    expect(written()).toEqual(['20271', 9, 'OK', 'Private note', '0123456', '20262', 6]);
  });

  it('keeps the status when none is sent and clears it when blank', async () => {
    const kept = setup();
    await kept.service.update(edit, {});
    expect(kept.written()?.[2]).toBe('HOLD');
    const cleared = setup();
    await cleared.service.update({ ...edit, status: '' }, {});
    expect(cleared.written()?.[2]).toBeNull();
  });

  it('writes nothing for an unknown student, comment, or category', async () => {
    const cases: [ReturnType<typeof setup>, 'create' | 'update', new () => Error][] = [
      [setup({ student: false }), 'create', NotFoundException],
      [setup({ category: false }), 'create', BadRequestException],
      [setup({ comment: false }), 'update', NotFoundException],
      [setup({ category: false }), 'update', BadRequestException],
    ];
    for (const [{ service, written, log }, action, error] of cases) {
      await expect(action === 'create' ? service.create(input, 'x', {}) : service.update(edit, {})).rejects.toThrow(error);
      expect(written()).toBeUndefined();
      expect(log).not.toHaveBeenCalled();
    }
  });

  it('explains duplicates and passes other failures on', async () => {
    const duplicate = setup({ failure: new Error('ORA-00001: unique constraint violated') });
    await expect(duplicate.service.create(input, 'x', {})).rejects.toThrow(ConflictException);
    await expect(duplicate.service.update(edit, {})).rejects.toThrow(ConflictException);
    await expect(setup({ failure: new Error('ORA-12899') }).service.create(input, 'x', {})).rejects.toThrow('ORA-12899');
  });

  it('limits notes by bytes', async () => {
    await expect(setup().service.create({ ...input, notes: 'ñ'.repeat(751) }, 'x', {})).rejects.toThrow(BadRequestException);
    await expect(setup().service.create({ ...input, notes: 'ñ'.repeat(750) }, 'x', {})).resolves.toEqual({ success: true });
  });

  it('keeps the category and text out of the audit log', async () => {
    const { service, log } = setup();
    await service.create(input, 'x', { userId: 1 });
    expect(log).toHaveBeenCalledWith({ userId: 1 }, { event: 'created', auditableType: 'StudentComment', auditableId: '0123456/20271', tags: 'guidance' });
  });

  it('validates the term, category, and status', () => {
    const errors = (type: new () => object, value: object) => validateSync(plainToInstance(type, value)).map(({ property }) => property);
    expect(errors(CreateCommentDto, input)).toEqual([]);
    expect(errors(CreateCommentDto, { ...input, term: '2027', categoryCode: '9' }).sort()).toEqual(['categoryCode', 'term']);
    expect(errors(UpdateCommentDto, { ...edit, status: 'DONE' })).toEqual(['status']);
  });

  it('requires the matching permission for each operation', () => {
    const { create, update } = GuidanceCommentsController.prototype;
    expect([GuidanceCommentsController, create, update].map((target) => Reflect.getMetadata(PERMISSIONS_KEY, target))).toEqual([
      ['guidance.comments.view'], ['guidance.comments.create'], ['guidance.comments.edit'],
    ]);
  });
});
