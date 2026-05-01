import 'dotenv/config';
import './oracle-thick';
import { DataSource, DataSourceOptions } from 'typeorm';
import { SeederOptions } from 'typeorm-extension';
import { oraclePoolOptions } from './oracle-pool';
import { User } from '../users/entities/user.entity';
import { Role } from '../roles/entities/role.entity';
import { UserRole } from '../roles/entities/user-role.entity';
import { ModuleCategory } from '../module-categories/entities/module-category.entity';
import { SysModule } from '../sys-modules/entities/sys-module.entity';
import { RoleModule } from '../sys-modules/entities/role-module.entity';
import { RefreshToken } from '../auth/entities/refresh-token.entity';

// Standalone DataSource used by the TypeORM CLI and seed runner.
// Not injected into NestJS DI — database.config.ts handles that.
// When run inside Docker, env vars come from the container environment.
// When run locally, `dotenv/config` above loads the root .env file.
const options: DataSourceOptions & SeederOptions = {
  type: 'oracle',
  host: process.env.DATABASE_HOST ?? 'localhost',
  port: parseInt(process.env.DATABASE_PORT ?? '1521', 10),
  serviceName: process.env.DATABASE_SERVICE ?? 'XEPDB1',
  username: process.env.DATABASE_USER ?? 'dev',
  password: process.env.DATABASE_PASSWORD ?? 'DevPass123!',
  ...oraclePoolOptions(),

  entities: [User, Role, UserRole, ModuleCategory, SysModule, RoleModule, RefreshToken],

  // Migrations — TypeORM tracks which have run in TYPEORM_MIGRATIONS table.
  migrations: ['src/database/migrations/*.ts'],
  migrationsTableName: 'TYPEORM_MIGRATIONS',

  // typeorm-extension: seeder and factory discovery paths.
  seeds: ['src/database/seeders/*.seeder.ts'],
  factories: ['src/database/factories/*.factory.ts'],

  synchronize: false,
  logging: true,
};

export const AppDataSource = new DataSource(options);
