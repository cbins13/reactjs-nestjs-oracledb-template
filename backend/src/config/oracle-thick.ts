import './load-env';
import { existsSync } from 'node:fs';
import * as oracledb from 'oracledb';

/**
 * Prepare node-oracledb thick mode before TypeORM opens a pool.
 * Must be imported before AppModule / DataSource.initialize().
 *
 * - thin (default): pure JS driver, no Oracle Client libraries.
 * - thick: loads Oracle Client libraries from ORACLE_CLIENT_LIB_DIR.
 *
 * Client/server compatibility: an Oracle Client 19c library can connect to
 * Oracle Database 12.2, so a 19c client (or the one in a 19c DB home) is a
 * valid choice when targeting a 12.2 server.
 */
const mode = (process.env.ORACLE_DRIVER_MODE ?? 'thin').toLowerCase();

if (mode === 'thick') {
  const libDir = process.env.ORACLE_CLIENT_LIB_DIR?.trim();
  if (!libDir) {
    throw new Error(
      'ORACLE_DRIVER_MODE=thick requires ORACLE_CLIENT_LIB_DIR pointing at Oracle Client libraries.',
    );
  }
  if (!existsSync(libDir)) {
    throw new Error(
      `ORACLE_CLIENT_LIB_DIR does not exist: ${libDir}`,
    );
  }

  // Optional directory holding tnsnames.ora / sqlnet.ora.
  const configDir = process.env.ORACLE_CLIENT_CONFIG_DIR?.trim();

  try {
    oracledb.initOracleClient({ libDir, ...(configDir ? { configDir } : {}) });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(`Oracle thick mode initialization failed: ${message}`);
  }

  if (oracledb.thin) {
    throw new Error('Oracle thick mode was requested but the driver is still in thin mode.');
  }
} else if (mode !== 'thin') {
  throw new Error(
    `Invalid ORACLE_DRIVER_MODE="${mode}". Use "thin" or "thick".`,
  );
}
