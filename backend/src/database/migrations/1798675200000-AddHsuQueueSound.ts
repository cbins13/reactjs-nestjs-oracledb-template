import { MigrationInterface, QueryRunner } from "typeorm";

export class AddHsuQueueSound1798675200000 implements MigrationInterface {
  name = "AddHsuQueueSound1798675200000";

  async up(q: QueryRunner) {
    await q.query(`
      ALTER TABLE "CLINIC_QUEUE_DISPLAY" ADD (
        "IS_QUEUE_SOUND_ENABLED" NUMBER(1) DEFAULT 0 NOT NULL
          CONSTRAINT "CQ_DISPLAY_SOUND_CK" CHECK ("IS_QUEUE_SOUND_ENABLED" IN (0, 1))
      )
    `);
  }

  async down(q: QueryRunner) {
    await q.query(
      'ALTER TABLE "CLINIC_QUEUE_DISPLAY" DROP COLUMN "IS_QUEUE_SOUND_ENABLED"',
    );
  }
}
