import * as oracledb from 'oracledb';

/**
 * Prepare node-oracledb thick mode before TypeORM opens a pool.
 * Must be imported before AppModule / DataSource.initialize().
 *
 * - thin (default): pure JS driver, no Oracle Client libraries.
 * - thick: loads Oracle Instant Client from ORACLE_CLIENT_LIB_DIR.
 */
const mode = (process.env.ORACLE_DRIVER_MODE ?? 'thin').toLowerCase();

if (mode === 'thick') {
  const libDir = process.env.ORACLE_CLIENT_LIB_DIR?.trim();
  if (!libDir) {
    throw new Error(
      'ORACLE_DRIVER_MODE=thick requires ORACLE_CLIENT_LIB_DIR pointing at Oracle Instant Client libraries.',
    );
  }
  try {
    oracledb.initOracleClient({ libDir });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(`Oracle thick mode initialization failed: ${message}`);
  }
} else if (mode !== 'thin') {
  throw new Error(
    `Invalid ORACLE_DRIVER_MODE="${mode}". Use "thin" or "thick".`,
  );
}
