import './load-env';
import './oracle-thick';
import { DataSource, DataSourceOptions } from 'typeorm';
import { SeederOptions } from 'typeorm-extension';
import { oraclePoolOptions } from './oracle-pool';
import { User } from '../users/entities/user.entity';
import { Permission } from '../access-control/entities/permission.entity';
import { Role } from '../access-control/entities/role.entity';
import { ModelHasPermission } from '../access-control/entities/model-has-permission.entity';
import { ModelHasRole } from '../access-control/entities/model-has-role.entity';
import { RoleHasPermission } from '../access-control/entities/role-has-permission.entity';
import { RefreshToken } from '../auth/entities/refresh-token.entity';
import { Setting } from '../settings/entities/setting.entity';
import { Audit } from '../audits/entities/audit.entity';
import { Organization } from '../organizations/entities/organization.entity';
import { Employee } from '../employees/employee.entity';

// Standalone DataSource used by the TypeORM CLI and seed runner.
// Not injected into NestJS DI — database.config.ts handles that.
// Load backend/.env or the project root .env before reading connection options.
const options: DataSourceOptions & SeederOptions = {
  type: 'oracle',
  host: process.env.DATABASE_HOST ?? 'localhost',
  port: parseInt(process.env.DATABASE_PORT ?? '1521', 10),
  serviceName: process.env.DATABASE_SERVICE,
  username: process.env.DATABASE_USER ?? 'dev',
  password: process.env.DATABASE_PASSWORD ?? 'DevPass123!',
  ...oraclePoolOptions(),

  entities: [User, Organization, Permission, Role, ModelHasPermission, ModelHasRole, RoleHasPermission, RefreshToken, Setting, Audit, Employee],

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
