import { BadRequestException, NotFoundException } from '@nestjs/common';
import { validateSync } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { PERMISSIONS_KEY } from '../access-control/access-control.constants';
import { GuidanceStudentsController } from './guidance-students.controller';
import { StudentIdDto } from './guidance-students.dto';
import type { GuidanceDatabase } from './guidance-database';
import { GuidanceStudentsService, SEARCH_LIMIT, searchCondition } from './guidance-students.service';

const byName = (searchInput: string) => searchCondition({ searchType: 'text', searchInput });
const byNumber = (searchInput: string) => searchCondition({ searchType: 'number', searchInput });

function serviceReturning(rows: unknown[]) {
  const query = jest.fn().mockResolvedValue(rows);
  return { query, service: new GuidanceStudentsService({ query } as unknown as GuidanceDatabase) };
}

describe('student search', () => {
  it('matches the start of an ID number and keeps leading zeros', () => {
    expect(byNumber(' 0123 ')).toEqual({ where: 's.IDNO LIKE :1', binds: ['0123%'] });
  });

  it.each(['', '12345678', '12%', 'abc'])('rejects the ID number "%s"', (input) => {
    expect(() => byNumber(input)).toThrow(BadRequestException);
  });

  it('ignores commas, extra spaces and case in names', () => {
    expect(byName('  dela cruz,   juan ')).toEqual(byName('DELA CRUZ JUAN'));
    expect(byName('Peña').binds[0]).toBe('PEÑA%');
  });

  it.each(['', 'A', '%%', 'SAN_OS', 'x1'])('rejects the name "%s"', (input) => {
    expect(() => byName(input)).toThrow(BadRequestException);
  });

  it.each(['ANA', 'ANA CRUZ', 'ANA LIM CRUZ', 'ANA MARIA LIM CRUZ'])('uses each bind once, in order, for "%s"', (input) => {
    const { where, binds } = byName(input);
    expect([...where.matchAll(/:(\d+)/g)].map((match) => Number(match[1]))).toEqual(binds.map((_, index) => index + 1));
  });

  it('reports when there are more matches than it returns', async () => {
    const { service } = serviceReturning(Array.from({ length: SEARCH_LIMIT + 1 }, () => ({})));
    const result = await service.search({ searchType: 'text', searchInput: 'Cruz' });
    expect(result.students).toHaveLength(SEARCH_LIMIT);
    expect(result.truncated).toBe(true);
  });
});

describe('student profile', () => {
  it('joins the address parts that exist', async () => {
    const { service } = serviceReturning([{ idNumber: '0123456', street: null, barangay: ' Irisan ', city: 'BAGUIO CITY', province: 'BENGUET' }]);
    expect(await service.profile('0123456')).toEqual({ idNumber: '0123456', homeAddress: 'Irisan, BAGUIO CITY, BENGUET' });
  });

  it('returns not found for an unknown student', async () => {
    await expect(serviceReturning([]).service.profile('1')).rejects.toThrow(NotFoundException);
  });

  it.each([['0123456', 0], ['12345678', 1], ['1 OR 1', 1], [1234567, 1]])('validates the ID number %p', (id, errors) => {
    expect(validateSync(plainToInstance(StudentIdDto, { id }))).toHaveLength(errors);
  });
});

it('requires a guidance permission on every endpoint', () => {
  const required = (target: object) => Reflect.getMetadata(PERMISSIONS_KEY, target);
  expect(required(GuidanceStudentsController)).toEqual(['guidance.basic-information.view']);
  expect(required(GuidanceStudentsController.prototype.search)).toEqual(['guidance.students.search']);
});
