import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { PERMISSIONS_KEY } from '../access-control/access-control.constants';
import type { AuditsService } from '../audits/audits.service';
import { GuidanceReferralsController } from './guidance-referrals.controller';
import { BulkDeleteReferralsDto, CreateReferralDto, UpdateReferralDto } from './guidance-referrals.dto';
import type { GuidanceDatabase } from './guidance-database';
import { GuidanceReferralsService } from './guidance-referrals.service';

const ID = '0123456';
const input = {
  id: ID, term: '20271', degreeCode: 'ZIT', yearLevel: 2, date: '2026-08-14', referredBy: ' Dean ', counselor: '',
  reasons: [1, 3], reasonsGiven: [2], recommendations: [7], bases: [],
  academicDifficulty: true, otherReasons: 'Private', otherRemarks: ' Follow up ', prelimSubmitted: true, prelimPerformance: null, prelimAbsences: null,
  midtermSubmitted: false, midtermPerformance: null, midtermAbsences: null,
};

/** One stored referral, for 20262, whose course and category 99 are no longer in the lists. */
const header = { term: '20262', date: null, degreeCode: 'OLD', yearLevel: 1, degree: 'OLD', referredBy: null, counselor: null, otherRemarks: 'Kept', academicDifficulty: 0, otherReasons: null, oldReasonGiven: 5, prelimSubmitted: null, midtermSubmitted: 1 };

function setup({ failure, remarks = 'SHIFT TO NURSING' }: { failure?: [sql: RegExp, error: Error]; remarks?: string } = {}) {
  const query = jest.fn(async (sql: string, _binds?: unknown[]): Promise<any> => {
    if (failure?.[0].test(sql)) throw failure[1];
    if (/^(INSERT|UPDATE|DELETE)/.test(sql)) return 1;
    if (sql.includes('FOR UPDATE')) return _binds?.[1] === header.term ? [{}] : [];
    if (sql.includes('"DEG_NOW"')) return [{ term: '20271', degreeCode: 'ZIT', yearLevel: 2, degree: 'BSIT' }];
    if (sql.includes('"REFERAL" r')) return [{ ...header }];
    if (sql.includes('"REF_REASONREF"')) {
      return [['reasons', 1], ['reasons', 3], ['reasonsGiven', 2], ['recommendations', 7], ['recommendations', 8]].map(([group, code]) => ({ group, code, description: 'D', label: 'L' }));
    }
    return [{ group: 'reasons', term: '20262', code: 99, remarks: null }, { group: 'recommendations', term: '20262', code: 7, remarks }];
  });
  const log = jest.fn().mockResolvedValue(undefined);
  const db = { query, run: (work: (manager: unknown) => unknown) => work({ query }) };
  const service = new GuidanceReferralsService(db as unknown as GuidanceDatabase, { log } as unknown as AuditsService);
  const writes = (start: string) => query.mock.calls.filter(([sql]) => sql.startsWith(start)).map(([, binds]) => binds);
  const version = async () => (await service.list(ID)).referrals[0].version;
  return { service, log, query, writes, version };
}

describe('student referrals', () => {
  it('lists codes, flags, and labels for stored values missing from the lists', async () => {
    const { referrals, enrollments } = await setup().service.list(ID);
    expect(referrals[0]).toMatchObject({ term: '20262', courseYear: 'OLD 1', reasons: [99], recommendations: [7], bases: [], prelimSubmitted: false, midtermSubmitted: true });
    expect(referrals[0]).not.toHaveProperty('oldReasonGiven');
    expect(enrollments).toEqual([{ term: '20271', degreeCode: 'ZIT', yearLevel: 2, courseYear: 'BSIT 2' }]);
  });

  it('writes the header and every detail table', async () => {
    const { service, writes } = setup();
    await service.create(input, {});
    expect(writes('INSERT INTO "REFERAL"')).toEqual([[ID, '20271', 'Dean', null, '2026-08-14', 'ZIT', 2, 'Follow up']]);
    expect(writes('INSERT INTO "REF_REASON" ')).toEqual([[ID, '20271', 1, null, 'Private']]);
    expect(writes('INSERT INTO "REF_REF"')).toEqual([[ID, '20271', 1], [ID, '20271', 3]]);
    expect(writes('INSERT INTO "REF_REASON_G"')).toEqual([[ID, '20271', 2]]);
    expect(writes('INSERT INTO "REF_RECOMMEND"')).toEqual([[ID, '20271', 7, 'BSIT 2']]);
    expect(writes('INSERT INTO "REF_BASIS"')).toEqual([]);
    expect(writes('INSERT INTO "REF_OTHERREMARKS" ')).toHaveLength(1);
    expect(writes('INSERT INTO "REF_OTHERREMARKS_SUBMIT"')).toEqual([[123456, '20271', 1, 0]]);
  });

  it('moves every detail to the new term and keeps what the form does not show', async () => {
    const { service, writes, version, log } = setup();
    await service.update({ ...input, recommendations: [7, 8], originalTerm: '20262', version: await version() }, {});
    for (const name of ['REF_REASON', 'REF_REF', 'REF_REASON_G', 'REF_RECOMMEND', 'REF_BASIS', 'REF_OTHERREMARKS']) {
      expect(writes(`DELETE FROM "${name}" `)).toEqual([[ID, '20262'], [ID, '20271']]);
    }
    expect(writes('DELETE FROM "REF_OTHERREMARKS_SUBMIT"')).toEqual([[123456, '20262'], [123456, '20271']]);
    expect(writes('INSERT INTO "REF_REASON" ')[0]?.[3]).toBe(5);
    expect(writes('INSERT INTO "REF_RECOMMEND"')).toEqual([[ID, '20271', 7, 'SHIFT TO NURSING'], [ID, '20271', 8, 'BSIT 2']]);
    expect(writes('UPDATE "REFERAL"')).toEqual([['20271', 'Dean', null, '2026-08-14', 'ZIT', 2, 'Follow up', ID, '20262']]);
    expect(log).toHaveBeenCalledWith({}, { event: 'updated', auditableType: 'StudentReferral', auditableId: `${ID}/20271`, tags: 'guidance', oldValues: { term: '20262' }, newValues: { term: '20271' } });
  });

  it('lists the stored remarks and clears them when blank', async () => {
    const { service, writes, query } = setup();
    const [referral] = (await service.list(ID)).referrals;
    expect(referral.otherRemarks).toBe('Kept');
    await service.update({ ...input, otherRemarks: ' ', originalTerm: '20262', version: referral.version }, {});
    expect(writes('UPDATE "REFERAL"')[0]?.[6]).toBeNull();
    expect(query.mock.calls.find(([sql]) => sql.startsWith('UPDATE'))?.[0]).toContain('REFREMARKS = :7');
  });

  it('refreshes recommendation remarks that only repeat the old course and year', async () => {
    const { service, writes, version } = setup({ remarks: 'OLD 1' });
    await service.update({ ...input, originalTerm: '20262', version: await version() }, {});
    expect(writes('INSERT INTO "REF_RECOMMEND"')[0]?.[3]).toBe('BSIT 2');
  });

  it('accepts the course, date, and codes a referral already has, but not for a new one', async () => {
    const same = { ...input, term: '20262', degreeCode: 'OLD', yearLevel: 1, date: null, reasons: [99] };
    const { service, version } = setup();
    await expect(service.update({ ...same, originalTerm: '20262', version: await version() }, {})).resolves.toEqual({ success: true });
    for (const change of [{ date: null }, { degreeCode: 'OLD' }, { term: '20262' }, { reasons: [99] }]) {
      const { service: create, writes, log } = setup();
      await expect(create.create({ ...input, ...change }, {})).rejects.toThrow(BadRequestException);
      expect(writes('INSERT')).toEqual([]);
      expect(log).not.toHaveBeenCalled();
    }
  });

  it('rejects future and impossible dates, using the date in the Philippines', async () => {
    jest.useFakeTimers({ now: new Date('2026-08-14T17:00:00Z') });
    try {
      await expect(setup().service.create({ ...input, date: '2026-08-15' }, {})).resolves.toEqual({ success: true });
      for (const date of ['2026-08-16', '2026-02-30', '2026-13-01']) {
        await expect(setup().service.create({ ...input, date }, {})).rejects.toThrow(BadRequestException);
      }
    } finally {
      jest.useRealTimers();
    }
  });

  it('refuses to edit or delete a missing or changed referral', async () => {
    const { service, writes } = setup();
    await expect(service.update({ ...input, originalTerm: '20261', version: 'x' }, {})).rejects.toThrow(NotFoundException);
    await expect(service.update({ ...input, originalTerm: '20262', version: 'x' }, {})).rejects.toThrow(ConflictException);
    await expect(service.remove({ id: ID, term: '20261', version: 'x' }, {})).rejects.toThrow(NotFoundException);
    await expect(service.remove({ id: ID, term: '20262', version: 'x' }, {})).rejects.toThrow(ConflictException);
    expect([...writes('INSERT'), ...writes('UPDATE'), ...writes('DELETE')]).toEqual([]);
  });

  it('deletes the header and every detail table', async () => {
    const { service, query, version } = setup();
    await service.remove({ id: ID, term: '20262', version: await version() }, {});
    expect(query.mock.calls.filter(([sql]) => sql.startsWith('DELETE'))).toHaveLength(8);
  });

  it('deletes several referrals, or refuses and names the one that is gone or changed', async () => {
    const { service, query, version, log } = setup();
    const current = await version();
    await expect(service.removeMany({ id: ID, referrals: [{ term: '20262', version: current }] }, {})).resolves.toEqual({ deleted: 1 });
    expect(query.mock.calls.filter(([sql]) => sql.startsWith('DELETE'))).toHaveLength(8);
    expect(log).toHaveBeenCalledTimes(1);

    log.mockClear();
    const missing = service.removeMany({ id: ID, referrals: [{ term: '20263', version: 'x' }, { term: '20262', version: current }] }, {});
    await expect(missing).rejects.toThrow('the 20263 referral no longer exists');
    const changed = service.removeMany({ id: ID, referrals: [{ term: '20262', version: 'x' }] }, {});
    await expect(changed).rejects.toThrow('someone else changed the 20262 referral');
    expect(log).not.toHaveBeenCalled();
  });

  it('explains a duplicate term and passes other failures on without an audit row', async () => {
    const duplicate = setup({ failure: [/^INSERT INTO "REFERAL"/, new Error('ORA-00001: unique')] });
    await expect(duplicate.service.create(input, {})).rejects.toThrow(ConflictException);
    const broken = setup({ failure: [/^INSERT INTO "REF_OTHERREMARKS_SUBMIT"/, new Error('ORA-01653')] });
    await expect(broken.service.create(input, {})).rejects.toThrow('ORA-01653');
    expect(broken.log).not.toHaveBeenCalled();
  });

  it('limits text by bytes', async () => {
    await expect(setup().service.create({ ...input, counselor: 'ñ'.repeat(16) }, {})).rejects.toThrow('Counselor is too long');
    await expect(setup().service.create({ ...input, otherRemarks: 'ñ'.repeat(1000) }, {})).resolves.toEqual({ success: true });
    await expect(setup().service.create({ ...input, otherRemarks: 'ñ'.repeat(1001) }, {})).rejects.toThrow('The remarks text is too long');
    await expect(setup().service.create({ ...input, prelimAbsences: 'x'.repeat(151) }, {})).rejects.toThrow(BadRequestException);
  });

  it('validates the request', () => {
    const errors = (type: new () => object, value: object) => validateSync(plainToInstance(type, value)).map(({ property }) => property);
    expect(errors(CreateReferralDto, input)).toEqual([]);
    expect(errors(CreateReferralDto, { ...input, id: 'abc', date: '08/14/2026', reasons: ['1'], bases: null, academicDifficulty: '0', otherRemarks: 1 }).sort()).toEqual(['academicDifficulty', 'bases', 'date', 'id', 'otherRemarks', 'reasons']);
    expect(errors(UpdateReferralDto, input).sort()).toEqual(['originalTerm', 'version']);
    const key = { term: '20262', version: 'x' };
    expect(errors(BulkDeleteReferralsDto, { id: ID, referrals: [key] })).toEqual([]);
    for (const referrals of [[], [key, key], [{ term: '20262' }], [null], undefined]) {
      expect(errors(BulkDeleteReferralsDto, { id: ID, referrals })).toEqual(['referrals']);
    }
  });

  it('requires the matching permission for each operation', () => {
    const { create, update, remove, removeMany } = GuidanceReferralsController.prototype;
    expect([GuidanceReferralsController, create, update, remove, removeMany].map((target) => Reflect.getMetadata(PERMISSIONS_KEY, target))).toEqual(
      ['view', 'create', 'edit', 'delete', 'delete'].map((action) => [`guidance.referrals.${action}`]),
    );
  });
});
