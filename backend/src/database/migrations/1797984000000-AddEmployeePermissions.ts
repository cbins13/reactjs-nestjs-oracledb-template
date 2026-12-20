import { MigrationInterface, QueryRunner } from 'typeorm';

const GUARD = 'api';
const PERMISSIONS = ['employees.view', 'employees.create', 'employees.update', 'employees.delete'];

// role -> permissions
const NEW_ROLES: Record<string, string[]> = {
  'employee-viewer': ['employees.view'],
  'employee-admin': PERMISSIONS,
};
const GRANTS: Record<string, string[]> = { 'super-admin': PERMISSIONS, ...NEW_ROLES };

/** Adds the employee record permissions, and the roles that use them. Idempotent. */
export class AddEmployeePermissions1797984000000 implements MigrationInterface {
  name = 'AddEmployeePermissions1797984000000';

  public async up(q: QueryRunner): Promise<void> {
    const addNamed = (table: 'PERMISSIONS' | 'ROLES', name: string) =>
      q.query(
        `INSERT INTO "${table}" ("NAME", "GUARD_NAME")
         SELECT :1, :2 FROM DUAL
         WHERE NOT EXISTS (SELECT 1 FROM "${table}" WHERE "NAME" = :3 AND "GUARD_NAME" = :4)`,
        [name, GUARD, name, GUARD],
      );
    for (const permission of PERMISSIONS) await addNamed('PERMISSIONS', permission);
    for (const role of Object.keys(NEW_ROLES)) await addNamed('ROLES', role);

    for (const [role, permissions] of Object.entries(GRANTS)) {
      for (const permission of permissions) {
        await q.query(
          `INSERT INTO "ROLE_HAS_PERMISSIONS" ("PERMISSION_ID", "ROLE_ID")
           SELECT p."ID", r."ID" FROM "PERMISSIONS" p, "ROLES" r
           WHERE p."NAME" = :1 AND p."GUARD_NAME" = :2 AND r."NAME" = :3 AND r."GUARD_NAME" = :4
           AND NOT EXISTS (SELECT 1 FROM "ROLE_HAS_PERMISSIONS" x WHERE x."PERMISSION_ID" = p."ID" AND x."ROLE_ID" = r."ID")`,
          [permission, GUARD, role, GUARD],
        );
      }
    }
  }

  public async down(q: QueryRunner): Promise<void> {
    // Grants and user assignments cascade with the role or permission.
    for (const role of Object.keys(NEW_ROLES)) {
      await q.query(`DELETE FROM "ROLES" WHERE "NAME" = :1 AND "GUARD_NAME" = :2`, [role, GUARD]);
    }
    for (const permission of PERMISSIONS) {
      await q.query(`DELETE FROM "PERMISSIONS" WHERE "NAME" = :1 AND "GUARD_NAME" = :2`, [permission, GUARD]);
    }
  }
}
