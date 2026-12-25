import '../config/load-env';
import { GUIDANCE_LISTS } from './guidance-lists';

/**
 * npm run seed:guidance. Loads the Guidance Office dropdown lists into the application's own
 * schema. Safe to run again: codes that already exist are left alone. It ignores the
 * GUIDANCE_SCHEMA settings on purpose, so it can never write to the university's tables.
 */
async function seed() {
  if (process.env.NODE_ENV === 'production') throw new Error('These lists contain placeholders and are not for production.');

  const { AppDataSource } = await import('../config/data-source');
  AppDataSource.setOptions({ logger: 'simple-console', logging: false });
  await AppDataSource.initialize();
  try {
    await AppDataSource.transaction(async (manager) => {
      for (const { table, columns, rows } of GUIDANCE_LISTS) {
        const existing: { CODE: number }[] = await manager.query(`SELECT "${columns[0]}" AS CODE FROM "${table}"`);
        const codes = new Set(existing.map(({ CODE }) => CODE));
        const missing = rows.filter(([code]) => !codes.has(code as number));
        const binds = columns.map((_, index) => `:${index + 1}`).join(', ');
        for (const row of missing) {
          await manager.query(`INSERT INTO "${table}" ("${columns.join('", "')}") VALUES (${binds})`, row);
        }
        console.log(`${table}: added ${missing.length} of ${rows.length}`);
      }
    });
  } finally {
    await AppDataSource.destroy();
  }
}

seed().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'Guidance seeding failed.');
  process.exitCode = 1;
});
