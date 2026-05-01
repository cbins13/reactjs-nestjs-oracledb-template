import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Replaces plain-text dev passwords with bcrypt hashes (same credentials: admin123 / dev123).
 * Idempotent only when run once; uses username lookup.
 */
export class HashDevUserPasswords1739059200002 implements MigrationInterface {
  name = 'HashDevUserPasswords1739059200002';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      UPDATE "USERS" SET "PASSWORD" = '$2b$10$O6BhIgI9GFD3pJT/cn210.GZTjvXgrE5DdiXvgPnI3b6NXN10zP2i'
      WHERE "USERNAME" = 'admin'
    `);
    await queryRunner.query(`
      UPDATE "USERS" SET "PASSWORD" = '$2b$10$SEgj6KLGzQMIYECVmde3.uD.a7ovchPubmV.Wd6sL475oPGYiKK7K'
      WHERE "USERNAME" = 'dev.user'
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      UPDATE "USERS" SET "PASSWORD" = 'admin123' WHERE "USERNAME" = 'admin'
    `);
    await queryRunner.query(`
      UPDATE "USERS" SET "PASSWORD" = 'dev123' WHERE "USERNAME" = 'dev.user'
    `);
  }
}
