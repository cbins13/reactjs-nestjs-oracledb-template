import { join } from 'path';
import { TypeOrmModuleOptions } from '@nestjs/typeorm';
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

export const databaseConfig = (): TypeOrmModuleOptions => ({
  type: 'oracle',
  host: process.env.DATABASE_HOST ?? 'localhost',
  port: parseInt(process.env.DATABASE_PORT ?? '1521', 10),
  serviceName: process.env.DATABASE_SERVICE,
  username: process.env.DATABASE_USER ?? 'dev',
  password: process.env.DATABASE_PASSWORD ?? 'DevPass123!',
  ...oraclePoolOptions(),
  entities: [User, Organization, Permission, Role, ModelHasPermission, ModelHasRole, RoleHasPermission, RefreshToken, Setting, Audit, Employee],

  // Schema is managed by Oracle init SQL scripts (backend/database/setup/).
  // TypeORM migrations handle every schema change from the baseline onward.
  synchronize: false,

  // Migrations are run manually: cd backend; npm run migration:run
  migrations: [join(__dirname, '..', 'database', 'migrations', '*.{ts,js}')],
  migrationsTableName: 'TYPEORM_MIGRATIONS',
  migrationsRun: false,

  logging: process.env.NODE_ENV === 'development',
});
