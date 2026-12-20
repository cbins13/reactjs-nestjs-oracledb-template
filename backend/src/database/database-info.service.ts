import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import * as oracledb from 'oracledb';
import { DataSource } from 'typeorm';
import { oracleTarget } from '../config/oracle-compat';

/**
 * Logs which driver mode, client library and server version are in use, and
 * fails startup if the server is older than ORACLE_TARGET_VERSION.
 */
@Injectable()
export class DatabaseInfoService implements OnApplicationBootstrap {
  private readonly logger = new Logger('Oracle');

  constructor(private readonly dataSource: DataSource) {}

  async onApplicationBootstrap(): Promise<void> {
    const runner = this.dataSource.createQueryRunner();
    try {
      const connection = (await runner.connect()) as oracledb.Connection;

      const driver = oracledb.thin
        ? 'thin'
        : `thick (client ${oracledb.oracleClientVersionString})`;
      this.logger.log(`Driver: ${driver}`);
      this.logger.log(`Server: ${connection.oracleServerVersionString}`);

      const target = oracleTarget();
      if (target) {
        if (connection.oracleServerVersion < target.minServerVersion) {
          throw new Error(
            `Database ${connection.oracleServerVersionString} is older than ORACLE_TARGET_VERSION=${target.version}.`,
          );
        }
        this.logger.log(
          `Compatibility target ${target.version}: sessions use OPTIMIZER_FEATURES_ENABLE=${target.optimizerFeatures}`,
        );
      }
    } finally {
      await runner.release();
    }
  }
}
