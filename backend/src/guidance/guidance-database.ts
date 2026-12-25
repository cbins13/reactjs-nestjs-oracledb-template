import { Injectable, Logger, OnApplicationBootstrap, OnModuleDestroy, ServiceUnavailableException } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { guidanceDatabaseConfig } from '../config/guidance-database.config';

/** Errors that mean the database cannot be reached or signed in to, not that a query is wrong. */
const CONNECTION_ERROR =
  /\b(NJS-(040|5\d\d)|DPI-(1010|1080)|ORA-(01017|01033|01034|01089|01090|01092|03113|03114|03135|28000|28001|12[156]\d\d))\b/;

/**
 * The database that holds the Guidance Office tables: GUIDANCE_DATABASE_* when set, otherwise the application's own.
 *
 * A separate database is connected to on its own, so the rest of the application starts and keeps running
 * without it. While it is unavailable, Guidance requests get a 503 and each new one tries again.
 */
@Injectable()
export class GuidanceDatabase implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger('GuidanceDatabase');
  private readonly options = guidanceDatabaseConfig();
  private connecting?: Promise<DataSource>;

  constructor(private readonly appDataSource: DataSource) {}

  onApplicationBootstrap(): void {
    if (!this.options) {
      this.logger.log('Using the application database connection');
      return;
    }
    // Not awaited: startup must not wait for this database. connect() logs the outcome.
    this.connect().catch(() => undefined);
  }

  async onModuleDestroy(): Promise<void> {
    const dataSource = await this.connecting?.catch(() => undefined);
    if (dataSource?.isInitialized) await dataSource.destroy();
  }

  query<T = any>(sql: string, parameters?: unknown[]): Promise<T> {
    return this.use((dataSource) => dataSource.query(sql, parameters as any[]));
  }

  /** Runs related writes in one transaction. Use only the `manager` passed to the callback inside it. */
  run<T>(work: (manager: EntityManager) => Promise<T>): Promise<T> {
    return this.use((dataSource) => dataSource.transaction('READ COMMITTED', work));
  }

  private async use<T>(work: (dataSource: DataSource) => Promise<T>): Promise<T> {
    if (!this.options) return work(this.appDataSource);
    let dataSource: DataSource;
    try {
      dataSource = await this.connect();
    } catch {
      throw this.unavailable();
    }
    try {
      return await work(dataSource);
    } catch (error) {
      if (!(error instanceof Error) || !CONNECTION_ERROR.test(error.message)) throw error;
      this.logger.error(`Connection problem: ${error.message}`);
      throw this.unavailable();
    }
  }

  /** Requests that arrive together share one attempt. A failed attempt is forgotten, so the next request retries. */
  private connect(): Promise<DataSource> {
    this.connecting ??= this.open().catch((error: unknown) => {
      this.connecting = undefined;
      this.logger.error(`Could not connect: ${error instanceof Error ? error.message : 'unknown error'}`);
      throw error;
    });
    return this.connecting;
  }

  private async open(): Promise<DataSource> {
    const dataSource = new DataSource(this.options!);
    try {
      await dataSource.initialize();
    } catch (error) {
      // TypeORM leaves its pool open when the first query fails.
      await dataSource.driver.disconnect().catch(() => undefined);
      throw error;
    }
    this.logger.log('Connected to the separate Guidance Office database');
    return dataSource;
  }

  private unavailable(): ServiceUnavailableException {
    return new ServiceUnavailableException('The student records database is not available right now. Please try again in a few minutes.');
  }
}
