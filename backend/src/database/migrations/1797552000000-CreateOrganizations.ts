import { MigrationInterface, QueryRunner } from 'typeorm';

const DEFAULT_ORGANIZATION_ID = '00000000000000000000000001';

/**
 * Step 1 of the template schema: ORGANIZATIONS, and the tenant/identity
 * columns on USERS (ORGANIZATION_ID, EMAIL, PUBLIC_ID).
 * Oracle commits DDL implicitly, so every step checks first to allow a retry.
 */
export class CreateOrganizations1797552000000 implements MigrationInterface {
  name = 'CreateOrganizations1797552000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    if (!(await queryRunner.hasTable('ORGANIZATIONS'))) {
      await queryRunner.query(`
        CREATE TABLE "ORGANIZATIONS" (
          "ID"        CHAR(26) NOT NULL,
          "NAME"      NVARCHAR2(255) NOT NULL,
          "SLUG"      NVARCHAR2(255) NOT NULL,
          "CREATEDON" TIMESTAMP WITH LOCAL TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
          "UPDATEDON" TIMESTAMP WITH LOCAL TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
          CONSTRAINT "ORGANIZATIONS_PK" PRIMARY KEY ("ID"),
          CONSTRAINT "ORGANIZATIONS_SLUG_UN" UNIQUE ("SLUG")
        )
      `);
    }

    await queryRunner.query(
      `MERGE INTO "ORGANIZATIONS" o
       USING (SELECT :1 AS "ID" FROM DUAL) s ON (o."ID" = s."ID")
       WHEN NOT MATCHED THEN INSERT ("ID", "NAME", "SLUG") VALUES (:2, 'Default Organization', 'default')`,
      [DEFAULT_ORGANIZATION_ID, DEFAULT_ORGANIZATION_ID],
    );

    const columns: Array<[string, string]> = [
      ['ORGANIZATION_ID', 'CHAR(26)'],
      ['EMAIL', 'NVARCHAR2(255)'],
      ['PUBLIC_ID', 'VARCHAR2(36)'],
    ];
    for (const [column, type] of columns) {
      if (!(await queryRunner.hasColumn('USERS', column))) {
        await queryRunner.query(`ALTER TABLE "USERS" ADD ("${column}" ${type})`);
      }
    }

    await queryRunner.query(
      `UPDATE "USERS" SET "ORGANIZATION_ID" = :1 WHERE "ORGANIZATION_ID" IS NULL`,
      [DEFAULT_ORGANIZATION_ID],
    );
    await queryRunner.query(`
      UPDATE "USERS"
      SET "PUBLIC_ID" = LOWER(REGEXP_REPLACE(RAWTOHEX(SYS_GUID()),
        '([0-9A-F]{8})([0-9A-F]{4})([0-9A-F]{4})([0-9A-F]{4})([0-9A-F]{12})', '\\1-\\2-\\3-\\4-\\5'))
      WHERE "PUBLIC_ID" IS NULL
    `);

    const [{ NULLABLE }] = await queryRunner.query(
      `SELECT NULLABLE FROM USER_TAB_COLUMNS WHERE TABLE_NAME = 'USERS' AND COLUMN_NAME = 'ORGANIZATION_ID'`,
    );
    if (NULLABLE === 'Y') {
      await queryRunner.query(`ALTER TABLE "USERS" MODIFY ("ORGANIZATION_ID" NOT NULL)`);
    }

    // EMAIL stays nullable (unlike the template) so existing accounts are not given invented addresses.
    // Oracle unique constraints allow any number of NULLs.
    const constraints: Array<[string, string]> = [
      ['USERS_ORG_FK', `FOREIGN KEY ("ORGANIZATION_ID") REFERENCES "ORGANIZATIONS" ("ID")`],
      ['USERS_EMAIL_UN', `UNIQUE ("EMAIL")`],
      ['USERS_PUBLIC_ID_UN', `UNIQUE ("PUBLIC_ID")`],
    ];
    for (const [name, definition] of constraints) {
      const rows = await queryRunner.query(
        `SELECT 1 FROM USER_CONSTRAINTS WHERE CONSTRAINT_NAME = :1`,
        [name],
      );
      if (rows.length === 0) {
        await queryRunner.query(`ALTER TABLE "USERS" ADD CONSTRAINT "${name}" ${definition}`);
      }
    }

    const indexes = await queryRunner.query(
      `SELECT 1 FROM USER_INDEXES WHERE INDEX_NAME = 'USERS_ORGANIZATION_ID_IX'`,
    );
    if (indexes.length === 0) {
      await queryRunner.query(`CREATE INDEX "USERS_ORGANIZATION_ID_IX" ON "USERS" ("ORGANIZATION_ID")`);
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "USERS_ORGANIZATION_ID_IX"`);
    await queryRunner.query(`ALTER TABLE "USERS" DROP CONSTRAINT "USERS_PUBLIC_ID_UN"`);
    await queryRunner.query(`ALTER TABLE "USERS" DROP CONSTRAINT "USERS_EMAIL_UN"`);
    await queryRunner.query(`ALTER TABLE "USERS" DROP CONSTRAINT "USERS_ORG_FK"`);
    await queryRunner.query(`ALTER TABLE "USERS" DROP ("ORGANIZATION_ID", "EMAIL", "PUBLIC_ID")`);
    await queryRunner.query(`DROP TABLE "ORGANIZATIONS"`);
  }
}
