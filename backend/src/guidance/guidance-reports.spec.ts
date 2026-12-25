import { BadRequestException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { PERMISSIONS_KEY } from '../access-control/access-control.constants';
import { GuidanceReportsController } from './guidance-reports.controller';
import { GuidanceReportDto } from './guidance-reports.dto';
import type { GuidanceDatabase } from './guidance-database';
import { GuidanceReportsService } from './guidance-reports.service';

const filters = { startYear: 2025, endYear: 2026, school: 'ALL', term: 'ALL' };

function setup(rows: object[] = []) {
  const query = jest.fn(async (_sql: string, _binds?: unknown[]) => rows);
  return { service: new GuidanceReportsService({ query } as unknown as GuidanceDatabase), query };
}

describe('guidance reports', () => {
  it('names the academic year and returns numeric counts', async () => {
    const { service } = setup([{ school: 'S', course: 'ALL', endYear: '2026', termDescription: 'First Semester', reasonForReferral: 'R', count: '2' }]);
    expect(await service.generate(filters)).toEqual({ rows: [{ school: 'S', course: 'ALL', year: '2025-2026', termDescription: 'First Semester', reasonForReferral: 'R', count: 2 }] });
    expect(await setup().service.generate(filters)).toEqual({ rows: [] });
  });

  it('binds only the chosen filters and ignores the course without a breakdown', async () => {
    const { service, query } = setup();
    await service.generate({ ...filters, school: ' all ', course: 'BSIT' });
    expect(query.mock.calls[0][1]).toEqual(['2025', '2026']);
    expect(query.mock.calls[0][0]).not.toMatch(/GROUP BY.*COURSE/);
    await service.generate({ ...filters, school: "O'Neil", term: 'Short Term', course: ' BSIT ', breakdownByCourse: true });
    expect(query.mock.calls[1][1]).toEqual(['2025', '2026', "O'Neil", 'Short Term', 'BSIT']);
    expect(query.mock.calls[1][0]).toMatch(/GROUP BY.*COURSE/);
    expect(query.mock.calls[1][0]).not.toContain("O'Neil");
    await service.generate({ ...filters, course: null, breakdownByCourse: true });
    expect(query.mock.calls[2][1]).toEqual(['2025', '2026']);
  });

  it('refuses equal or reversed years before querying', async () => {
    const { service, query } = setup();
    await expect(service.generate({ ...filters, startYear: 2026 })).rejects.toThrow(BadRequestException);
    await expect(service.generate({ ...filters, startYear: 2027 })).rejects.toThrow(BadRequestException);
    expect(query).not.toHaveBeenCalled();
  });

  it('lists each option once, in order', async () => {
    const { service } = setup([{ school: 'B', term: 'Short Term', course: 'X' }, { school: 'A', term: 'Short Term', course: 'Y' }]);
    expect(await service.options()).toEqual({ schools: ['A', 'B'], terms: ['Short Term'], courses: ['X', 'Y'] });
  });

  it('validates the request', () => {
    const errors = (value: object) => validateSync(plainToInstance(GuidanceReportDto, value)).map(({ property }) => property).sort();
    expect(errors(filters)).toEqual([]);
    expect(errors({ startYear: 25, endYear: 2025.5, school: '', term: 1, breakdownByCourse: 'true' })).toEqual(['breakdownByCourse', 'endYear', 'school', 'startYear', 'term']);
  });

  it('requires the reports permission', () => {
    expect(Reflect.getMetadata(PERMISSIONS_KEY, GuidanceReportsController)).toEqual(['guidance.reports.view']);
  });
});
