import type { QueryRunner } from 'typeorm';
import { CreateGuidanceTables1798848000000 } from '../database/migrations/1798848000000-CreateGuidanceTables';
import { GUIDANCE_TABLES, guidanceTable } from './guidance-tables';

describe('guidanceTable', () => {
  const original = process.env;
  beforeEach(() => {
    process.env = { ...original };
    for (const key of Object.keys(process.env)) if (key.startsWith('GUIDANCE_')) delete process.env[key];
  });
  afterAll(() => {
    process.env = original;
  });

  it('uses the application schema by default', () => {
    expect(guidanceTable('REFERAL')).toBe('"REFERAL"');
  });

  it('prefers the query schema, then the table setting, then the owner setting', () => {
    process.env.GUIDANCE_SCHEMA_ORACLE = 'oracle';
    expect(guidanceTable('REFERAL')).toBe('"ORACLE"."REFERAL"');
    expect(guidanceTable('REF_REF')).toBe('"REF_REF"');
    process.env.GUIDANCE_TABLE_SCHEMAS = 'STUDENT=ORACLE, referal=TESTING';
    expect(guidanceTable('REFERAL')).toBe('"TESTING"."REFERAL"');
    expect(guidanceTable('REFERAL', 'CLARA')).toBe('"CLARA"."REFERAL"');
  });

  it('uses the university schemas in production unless a setting names another', () => {
    process.env.NODE_ENV = 'production';
    expect(guidanceTable('REFERAL')).toBe('"ORACLE"."REFERAL"');
    expect(guidanceTable('REF_REF')).toBe('"RHODYL"."REF_REF"');
    expect(guidanceTable('REF_OTHERREMARKS_SUBMIT')).toBe('"CHRISTIAN"."REF_OTHERREMARKS_SUBMIT"');
    process.env.GUIDANCE_SCHEMA_ORACLE = ' ';
    expect(guidanceTable('REFERAL')).toBe('"ORACLE"."REFERAL"');
    process.env.GUIDANCE_SCHEMA_ORACLE = 'STAGING';
    process.env.GUIDANCE_TABLE_SCHEMAS = 'STUDENT=TESTING';
    expect(guidanceTable('REFERAL')).toBe('"STAGING"."REFERAL"');
    expect(guidanceTable('STUDENT')).toBe('"TESTING"."STUDENT"');
  });

  it('rejects unsafe schema names and unknown tables', () => {
    expect(() => guidanceTable('REFERAL', 'X"; DROP')).toThrow('Invalid schema name');
    expect(() => guidanceTable('REFERAL', '')).toThrow('Invalid schema name');
    process.env.GUIDANCE_TABLE_SCHEMAS = 'REFERRAL=ORACLE';
    expect(() => guidanceTable('REFERAL')).toThrow('Unknown table "REFERRAL"');
  });
});

describe('Guidance tables migration', () => {
  const migration = new CreateGuidanceTables1798848000000();
  const runner = (exists: boolean, rows: unknown[]) => {
    const query = jest.fn().mockResolvedValue(rows);
    return { query, q: { hasTable: jest.fn().mockResolvedValue(exists), query } as unknown as QueryRunner };
  };
  const statements = (query: jest.Mock, start: string) =>
    query.mock.calls.map(([sql]) => sql as string).filter((sql) => sql.startsWith(start));

  it('creates every configurable table', async () => {
    const { q, query } = runner(false, []);
    await migration.up(q);
    const created = statements(query, 'CREATE TABLE').map((sql) => sql.split('"')[1]);
    expect(created.sort()).toEqual([...GUIDANCE_TABLES].sort());
  });

  it('creates nothing on a retry when everything exists', async () => {
    const { q, query } = runner(true, [{}]);
    await migration.up(q);
    expect(statements(query, 'CREATE')).toEqual([]);
  });

  it('drops empty tables but refuses to drop any when one holds data', async () => {
    const empty = runner(true, []);
    await migration.down(empty.q);
    expect(statements(empty.query, 'DROP')).toHaveLength(GUIDANCE_TABLES.length);

    const used = runner(true, [{}]);
    await expect(migration.down(used.q)).rejects.toThrow('contains data');
    expect(statements(used.query, 'DROP')).toEqual([]);
  });
});
