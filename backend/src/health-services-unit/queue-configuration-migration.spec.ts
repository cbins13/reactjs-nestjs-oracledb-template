import type { QueryRunner } from 'typeorm';
import { CreateHsuQueueConfiguration1798156800000 } from '../database/migrations/1798156800000-CreateHsuQueueConfiguration';

const tables = [
  'CLINIC_QUEUE_TICKET_CURRENT',
  'CLINIC_QUEUE_CONSULT_LIMIT',
  'CLINIC_QUEUE_DISPLAY',
];

function runner(existingTables: string[] = []) {
  const hasTable = jest.fn(async (table: string) => existingTables.includes(table));
  const query = jest.fn<Promise<void>, [string]>().mockResolvedValue(undefined);
  return { queryRunner: { hasTable, query } as unknown as QueryRunner, hasTable, query };
}

describe('HSU queue configuration migration', () => {
  const migration = new CreateHsuQueueConfiguration1798156800000();

  it('creates the three tables and seeds their initial configuration', async () => {
    const { queryRunner, hasTable, query } = runner();
    await migration.up(queryRunner);

    expect(hasTable.mock.calls.flat()).toEqual(tables);
    for (const [index, table] of tables.entries()) {
      expect(query).toHaveBeenCalledWith(
        expect.stringContaining(`CREATE TABLE "${table}"`),
      );
      expect(query).toHaveBeenCalledWith(
        expect.stringContaining(`WHERE NOT EXISTS (SELECT 1 FROM "${table}" WHERE "ID" = 1)`),
      );
      const seeds = ["SELECT 1, 1, 'ACTIVE'", 'SELECT 1, 20, 20', "SELECT 1, 'IMAGE', 0"];
      expect(query).toHaveBeenCalledWith(expect.stringContaining(seeds[index]));
    }
  });

  it('can finish seeding when table creation has already committed', async () => {
    const { queryRunner, query } = runner(tables);
    await migration.up(queryRunner);

    const statements = query.mock.calls.map(([sql]) => sql.trim());
    expect(statements.filter((sql) => sql.startsWith('INSERT INTO'))).toHaveLength(3);
    expect(statements.some((sql) => sql.startsWith('CREATE TABLE'))).toBe(false);
    expect(statements.some((sql) => sql.startsWith('UPDATE') || sql.startsWith('DELETE'))).toBe(false);
  });

  it('drops only the configuration tables present when reverting', async () => {
    const { queryRunner, query } = runner([tables[0], tables[2]]);
    await migration.down(queryRunner);

    expect(query.mock.calls.flat()).toEqual([
      'DROP TABLE "CLINIC_QUEUE_DISPLAY"',
      'DROP TABLE "CLINIC_QUEUE_TICKET_CURRENT"',
    ]);
  });
});
