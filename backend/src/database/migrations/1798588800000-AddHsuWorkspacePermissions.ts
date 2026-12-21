import { MigrationInterface, QueryRunner } from "typeorm";
import { GUARD_NAME } from "../../access-control/access-control.constants";

const PERMISSIONS = [
  "hsu.assignment.view",
  "hsu.directory.create",
  "hsu.directory.edit",
  "hsu.directory.delete",
  "hsu.reports.view",
  "hsu.content.manage",
];

export class AddHsuWorkspacePermissions1798588800000 implements MigrationInterface {
  name = "AddHsuWorkspacePermissions1798588800000";

  async up(q: QueryRunner) {
    for (const permission of PERMISSIONS) {
      await q.query(
        `INSERT INTO "PERMISSIONS" ("NAME", "GUARD_NAME") SELECT :1, :2 FROM DUAL
         WHERE NOT EXISTS (SELECT 1 FROM "PERMISSIONS" WHERE "NAME" = :3 AND "GUARD_NAME" = :4)`,
        [permission, GUARD_NAME, permission, GUARD_NAME],
      );
    }
  }

  async down(q: QueryRunner) {
    for (const permission of PERMISSIONS) {
      await q.query(
        'DELETE FROM "PERMISSIONS" WHERE "NAME" = :1 AND "GUARD_NAME" = :2',
        [permission, GUARD_NAME],
      );
    }
  }
}
