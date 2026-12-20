import { Injectable } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';

/** Oracle supports only these two levels for read/write transactions. */
export type OracleIsolationLevel = 'READ COMMITTED' | 'SERIALIZABLE';

/**
 * Runs work in a single database transaction on one pooled connection.
 *
 * Commits when the callback resolves, rolls back when it throws, and always
 * returns the connection to the pool. Use ONLY the `manager` passed to the
 * callback inside it — repositories injected elsewhere use other connections
 * and would run outside the transaction.
 *
 * @example
 * await this.tx.run(async (manager) => {
 *   await manager.remove(oldToken);
 *   await manager.save(RefreshToken, newToken);
 * });
 */
@Injectable()
export class TransactionService {
  constructor(private readonly dataSource: DataSource) {}

  run<T>(
    work: (manager: EntityManager) => Promise<T>,
    isolation: OracleIsolationLevel = 'READ COMMITTED',
  ): Promise<T> {
    return this.dataSource.transaction(isolation, work);
  }
}
