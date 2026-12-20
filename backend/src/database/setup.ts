import '../config/load-env';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import * as bcrypt from 'bcrypt';

async function setup() {
  const password = process.env.DATABASE_SEED_PASSWORD;
  if (!password || Buffer.byteLength(password, 'utf8') > 72) {
    throw new Error('Set DATABASE_SEED_PASSWORD in .env to a password of 1 to 72 UTF-8 bytes.');
  }

  const filename = resolve(__dirname, '../../database/setup/02_create_tables.sql');
  const sql = await readFile(filename, 'utf8');
  const [createUsers, ...seedStatements] = sql
    .replace(/^--[^\r\n]*/gm, '')
    .split(';')
    .map((statement) => statement.trim())
    .filter(Boolean);
  const hashes = await Promise.all(seedStatements.map(() => bcrypt.hash(password, 10)));

  const { AppDataSource } = await import('../config/data-source');
  AppDataSource.setOptions({ logger: 'simple-console', logging: false });
  await AppDataSource.initialize();
  try {
    const runner = AppDataSource.createQueryRunner();
    try {
      if (!(await runner.hasTable('USERS'))) {
        await runner.query(createUsers);
      }
    } finally {
      await runner.release();
    }

    await AppDataSource.transaction(async (manager) => {
      for (const [index, statement] of seedStatements.entries()) {
        await manager.query(statement, [hashes[index]]);
      }
    });
    console.log('Database setup complete.');
  } finally {
    await AppDataSource.destroy();
  }
}

setup().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'Database setup failed.');
  process.exitCode = 1;
});
