import { MigrationInterface, QueryRunner } from 'typeorm';

const GUARD = 'api';
const ROLE = 'super-admin';
const PERMISSIONS = ['guidance.referrals.view', 'guidance.referrals.create', 'guidance.referrals.edit', 'guidance.referrals.delete'];

/** Adds the Guidance Office referral permissions. Idempotent. */
export class AddGuidanceReferralPermissions1799107200000 implements MigrationInterface {
  name = 'AddGuidanceReferralPermissions1799107200000';

  public async up(q: QueryRunner): Promise<void> {
    for (const permission of PERMISSIONS) {
      await q.query(
        `INSERT INTO "PERMISSIONS" ("NAME", "GUARD_NAME")
         SELECT :1, :2 FROM DUAL
         WHERE NOT EXISTS (SELECT 1 FROM "PERMISSIONS" WHERE "NAME" = :3 AND "GUARD_NAME" = :4)`,
        [permission, GUARD, permission, GUARD],
      );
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
    for (const permission of PERMISSIONS) {
      await q.query(`DELETE FROM "PERMISSIONS" WHERE "NAME" = :1 AND "GUARD_NAME" = :2`, [permission, GUARD]);
    }
  }
}
