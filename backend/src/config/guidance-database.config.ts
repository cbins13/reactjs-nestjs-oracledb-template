import type { DataSourceOptions } from 'typeorm';
import { oraclePoolOptions } from './oracle-pool';

const REQUIRED = ['HOST', 'SERVICE', 'USER', 'PASSWORD'] as const;

/**
 * Connection options for the Guidance Office, or null to share the application's connection.
 * A half-filled group is refused, so a missing setting can never send Guidance to the wrong database.
 */
export function guidanceDatabaseConfig(): DataSourceOptions | null {
  const setting = (name: string) => process.env[`GUIDANCE_DATABASE_${name}`]?.trim() ?? '';
  if (![...REQUIRED, 'PORT'].some(setting)) return null;
  const missing = REQUIRED.filter((name) => !setting(name));
  if (missing.length) throw new Error(`The Guidance Office connection also needs ${missing.map((name) => `GUIDANCE_DATABASE_${name}`).join(', ')}.`);
  const port = setting('PORT') || '1521';
  if (!/^\d+$/.test(port)) throw new Error('GUIDANCE_DATABASE_PORT must be a number.');

  // ORACLE_TARGET_VERSION describes the application's database. Applying it to an older one fails every session.
  const { poolSize, extra } = oraclePoolOptions();
  const { sessionCallback: _targetVersion, ...pool } = extra;

  return {
    type: 'oracle',
    // An unreachable host must fail before the frontend stops waiting, which is after 10 seconds.
    connectString:
      `(DESCRIPTION=(TRANSPORT_CONNECT_TIMEOUT=5)(CONNECT_TIMEOUT=8)(ADDRESS=(PROTOCOL=TCP)(HOST=${setting('HOST')})(PORT=${port}))` +
      `(CONNECT_DATA=(SERVER=DEDICATED)(SERVICE_NAME=${setting('SERVICE')})))`,
    username: setting('USER'),
    password: process.env.GUIDANCE_DATABASE_PASSWORD,
    poolSize,
    // Keep no idle sessions open on a database that belongs to someone else.
    extra: { ...pool, poolMin: 0 },
    // The tables there are not ours to change: no entities, migrations or synchronization.
    synchronize: false,
    logging: process.env.NODE_ENV === 'development',
  };
}
