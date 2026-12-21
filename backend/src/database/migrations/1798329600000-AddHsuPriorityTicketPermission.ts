import { MigrationInterface, QueryRunner } from "typeorm";
import { GUARD_NAME } from "../../access-control/access-control.constants";

const PERMISSION = "hsu.tickets.issue-priority";

export class AddHsuPriorityTicketPermission1798329600000 implements MigrationInterface {
  name = "AddHsuPriorityTicketPermission1798329600000";

  public async up(q: QueryRunner): Promise<void> {
    await q.query(
      `INSERT INTO "PERMISSIONS" ("NAME", "GUARD_NAME")
       SELECT :1, :2 FROM DUAL
       WHERE NOT EXISTS (SELECT 1 FROM "PERMISSIONS" WHERE "NAME" = :3 AND "GUARD_NAME" = :4)`,
      [PERMISSION, GUARD_NAME, PERMISSION, GUARD_NAME],
    );
  }

  public async down(q: QueryRunner): Promise<void> {
    await q.query(
      'DELETE FROM "PERMISSIONS" WHERE "NAME" = :1 AND "GUARD_NAME" = :2',
      [PERMISSION, GUARD_NAME],
    );
  }
}
