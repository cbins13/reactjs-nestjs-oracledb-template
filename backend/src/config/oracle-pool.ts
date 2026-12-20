import { oracleSessionCallback } from './oracle-compat';

function parsePositiveInt(value: string | undefined, fallback: number): number {
  const n = parseInt(value ?? '', 10);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

/**
 * TypeORM Oracle driver passes poolSize → oracledb poolMax and merges `extra`
 * into createPool options (see typeorm/driver/oracle/OracleDriver.js).
 */
export function oraclePoolOptions(): {
  poolSize: number;
  extra: Record<string, unknown>;
} {
  const poolMax = parsePositiveInt(process.env.DB_POOL_MAX, 10);
  let poolMin = parsePositiveInt(process.env.DB_POOL_MIN, 2);
  if (poolMin > poolMax) {
    poolMin = poolMax;
  }
  const poolIncrement = parsePositiveInt(process.env.DB_POOL_INCREMENT, 2);
  const poolTimeout = parsePositiveInt(process.env.DB_POOL_TIMEOUT, 60);

  const extra: Record<string, unknown> = {
    poolMin,
    poolIncrement,
    poolTimeout,
  };

  if (process.env.DB_QUEUE_MAX?.trim()) {
    extra.queueMax = parsePositiveInt(process.env.DB_QUEUE_MAX, 500);
  }

  // Applies ORACLE_TARGET_VERSION (e.g. 12.2) to every new pooled session.
  const sessionCallback = oracleSessionCallback();
  if (sessionCallback) {
    extra.sessionCallback = sessionCallback;
  }

  return {
    poolSize: poolMax,
    extra,
  };
}
