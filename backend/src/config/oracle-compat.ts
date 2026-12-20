import type { Connection } from 'oracledb';

/**
 * Optional "target server version" mode, for developing against a newer
 * database (e.g. 19c) while keeping behaviour compatible with an older
 * production one (12.2).
 *
 * What it does:
 *  - Every new pooled session runs ALTER SESSION SET OPTIMIZER_FEATURES_ENABLE,
 *    so 19c plans behave like the target release.
 *  - At startup, DatabaseInfoService refuses to run if the server is OLDER
 *    than the target.
 *
 * What it cannot do: stop you from writing SQL that only exists in 18c/19c.
 * Keep SQL to the 12.2 feature set and test on a real 12.2 instance before release.
 */
const TARGETS: Record<string, { optimizerFeatures: string; minServerVersion: number }> = {
  // oracledb numeric version format: 12.2.0.0.0 -> 1202000000
  '12.1': { optimizerFeatures: '12.1.0.2', minServerVersion: 1201000000 },
  '12.2': { optimizerFeatures: '12.2.0.1', minServerVersion: 1202000000 },
};

export interface OracleTarget {
  version: string;
  optimizerFeatures: string;
  minServerVersion: number;
}

export function oracleTarget(): OracleTarget | undefined {
  const version = process.env.ORACLE_TARGET_VERSION?.trim();
  if (!version) {
    return undefined;
  }
  const target = TARGETS[version];
  if (!target) {
    throw new Error(
      `Invalid ORACLE_TARGET_VERSION="${version}". Use ${Object.keys(TARGETS).join(', ')} or leave it unset.`,
    );
  }
  return { version, ...target };
}

/** Pool sessionCallback: runs once per new physical session. */
export function oracleSessionCallback():
  | ((connection: Connection, requestedTag: string, done: (err?: Error) => void) => void)
  | undefined {
  const target = oracleTarget();
  if (!target) {
    return undefined;
  }
  return (connection, _requestedTag, done) => {
    connection
      .execute(`ALTER SESSION SET OPTIMIZER_FEATURES_ENABLE = '${target.optimizerFeatures}'`)
      .then(
        () => done(),
        (err: Error) => done(err),
      );
  };
}
