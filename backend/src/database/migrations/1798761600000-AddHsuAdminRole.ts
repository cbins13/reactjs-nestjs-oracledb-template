import { MigrationInterface, QueryRunner } from 'typeorm';

const GUARD = 'api';
const ROLE = 'hsu-admin';

// Everything the Health Services Unit admin, doctors list, reports and content admin pages check.
const PERMISSIONS = [
  'hsu.admin.view',
  'hsu.admin.edit',
  'hsu.directory.view',
  'hsu.directory.create',
  'hsu.directory.edit',
  'hsu.directory.delete',
  'hsu.reports.view',
  'hsu.content.manage',
  'hsu.tickets.issue-priority',
];

/** Adds the hsu-admin role and grants it the Health Services Unit permissions. Idempotent. */
export class AddHsuAdminRole1798761600000 implements MigrationInterface {
  name = 'AddHsuAdminRole1798761600000';

  public async up(q: QueryRunner): Promise<void> {
    await q.query(
      `INSERT INTO "ROLES" ("NAME", "GUARD_NAME")
       SELECT :1, :2 FROM DUAL
       WHERE NOT EXISTS (SELECT 1 FROM "ROLES" WHERE "NAME" = :3 AND "GUARD_NAME" = :4)`,
      [ROLE, GUARD, ROLE, GUARD],
    );
    for (const permission of PERMISSIONS) {
      await q.query(
        `INSERT INTO "ROLE_HAS_PERMISSIONS" ("PERMISSION_ID", "ROLE_ID")
         SELECT p."ID", r."ID" FROM "PERMISSIONS" p, "ROLES" r
         WHERE p."NAME" = :1 AND p."GUARD_NAME" = :2 AND r."NAME" = :3 AND r."GUARD_NAME" = :4
         AND NOT EXISTS (SELECT 1 FROM "ROLE_HAS_PERMISSIONS" x WHERE x."PERMISSION_ID" = p."ID" AND x."ROLE_ID" = r."ID")`,
        [permission, GUARD, ROLE, GUARD],
      );
    }
  }

  public async down(q: QueryRunner): Promise<void> {
    // Grants and user assignments cascade with the role.
    await q.query(`DELETE FROM "ROLES" WHERE "NAME" = :1 AND "GUARD_NAME" = :2`, [ROLE, GUARD]);
  }
}
