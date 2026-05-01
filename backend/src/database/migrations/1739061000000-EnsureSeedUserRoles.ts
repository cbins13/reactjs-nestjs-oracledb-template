import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Ensures seeded users get correct USER_ROLE rows by username + role CODE,
 * fixing DBs where hardcoded (1,1)/(2,2) seeds did not match actual identity IDs.
 */
export class EnsureSeedUserRoles1739061000000 implements MigrationInterface {
  name = 'EnsureSeedUserRoles1739061000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      INSERT INTO "USER_ROLE" ("USER_ID", "ROLE_ID")
      SELECT u."ID", r."ID"
      FROM "USERS" u
      CROSS JOIN "ROLE" r
      WHERE u."USERNAME" = 'admin' AND r."CODE" = 'SUPER_ADMIN'
      AND NOT EXISTS (
        SELECT 1 FROM "USER_ROLE" ur
        WHERE ur."USER_ID" = u."ID" AND ur."ROLE_ID" = r."ID"
      )
    `);

    await queryRunner.query(`
      INSERT INTO "USER_ROLE" ("USER_ID", "ROLE_ID")
      SELECT u."ID", r."ID"
      FROM "USERS" u
      CROSS JOIN "ROLE" r
      WHERE u."USERNAME" = 'dev.user' AND r."CODE" = 'ADMIN'
      AND NOT EXISTS (
        SELECT 1 FROM "USER_ROLE" ur
        WHERE ur."USER_ID" = u."ID" AND ur."ROLE_ID" = r."ID"
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DELETE FROM "USER_ROLE" ur
      WHERE EXISTS (
        SELECT 1 FROM "USERS" u
        INNER JOIN "ROLE" r ON r."ID" = ur."ROLE_ID"
        WHERE u."ID" = ur."USER_ID"
        AND (
          (u."USERNAME" = 'admin' AND r."CODE" = 'SUPER_ADMIN')
          OR (u."USERNAME" = 'dev.user' AND r."CODE" = 'ADMIN')
        )
      )
    `);
  }
}
