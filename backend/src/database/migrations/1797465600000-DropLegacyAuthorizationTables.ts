import { MigrationInterface, QueryRunner } from 'typeorm';

export class DropLegacyAuthorizationTables1797465600000 implements MigrationInterface {
  name = 'DropLegacyAuthorizationTables1797465600000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Drop the dependent tables first. Oracle commits DDL implicitly, so
    // check for each table to allow a retry after a partial failure.
    const tables = ['REFRESH_TOKEN', 'USER_ROLE', 'ROLE_MODULE', 'ROLE', 'MODULE', 'MODULE_CATEGORY'];
    for (const table of tables) {
      if (await queryRunner.hasTable(table)) {
        await queryRunner.query(`DROP TABLE "${table}"`);
      }
    }
  }

  public async down(): Promise<void> {
    throw new Error('Restore the dropped tables and their rows from a database backup.');
  }
}
