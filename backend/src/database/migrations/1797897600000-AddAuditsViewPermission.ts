import { MigrationInterface, QueryRunner } from 'typeorm';

const GUARD = 'api';
const PERMISSION = 'audits.view';
const ROLE = 'super-admin';

/** Adds the audits.view permission and grants it to the super-admin role. Idempotent. */
export class AddAuditsViewPermission1797897600000 implements MigrationInterface {
  name = 'AddAuditsViewPermission1797897600000';

  public async up(q: QueryRunner): Promise<void> {
    await q.query(
      `INSERT INTO "PERMISSIONS" ("NAME", "GUARD_NAME")
       SELECT :1, :2 FROM DUAL
       WHERE NOT EXISTS (SELECT 1 FROM "PERMISSIONS" WHERE "NAME" = :3 AND "GUARD_NAME" = :4)`,
      [PERMISSION, GUARD, PERMISSION, GUARD],
    );
    await q.query(
      `INSERT INTO "ROLE_HAS_PERMISSIONS" ("PERMISSION_ID", "ROLE_ID")
       SELECT p."ID", r."ID" FROM "PERMISSIONS" p, "ROLES" r
       WHERE p."NAME" = :1 AND p."GUARD_NAME" = :2 AND r."NAME" = :3 AND r."GUARD_NAME" = :4
       AND NOT EXISTS (SELECT 1 FROM "ROLE_HAS_PERMISSIONS" x WHERE x."PERMISSION_ID" = p."ID" AND x."ROLE_ID" = r."ID")`,
      [PERMISSION, GUARD, ROLE, GUARD],
    );
  }

  public async down(q: QueryRunner): Promise<void> {
    // ROLE_HAS_PERMISSIONS and MODEL_HAS_PERMISSIONS rows cascade with the permission.
    await q.query(`DELETE FROM "PERMISSIONS" WHERE "NAME" = :1 AND "GUARD_NAME" = :2`, [PERMISSION, GUARD]);
  }
}
