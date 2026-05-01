import { join } from 'path';
import { TypeOrmModuleOptions } from '@nestjs/typeorm';
import { oraclePoolOptions } from './oracle-pool';
import { User } from '../users/entities/user.entity';
import { Role } from '../roles/entities/role.entity';
import { UserRole } from '../roles/entities/user-role.entity';
import { ModuleCategory } from '../module-categories/entities/module-category.entity';
import { SysModule } from '../sys-modules/entities/sys-module.entity';
import { RoleModule } from '../sys-modules/entities/role-module.entity';
import { RefreshToken } from '../auth/entities/refresh-token.entity';

export const databaseConfig = (): TypeOrmModuleOptions => ({
  type: 'oracle',
  host: process.env.DATABASE_HOST ?? 'localhost',
  port: parseInt(process.env.DATABASE_PORT ?? '1521', 10),
  serviceName: process.env.DATABASE_SERVICE ?? 'XEPDB1',
  username: process.env.DATABASE_USER ?? 'dev',
  password: process.env.DATABASE_PASSWORD ?? 'DevPass123!',
  ...oraclePoolOptions(),
  entities: [User, Role, UserRole, ModuleCategory, SysModule, RoleModule, RefreshToken],

  // Schema is managed by Oracle init SQL scripts (docker/oracle/init/).
  // TypeORM migrations handle every schema change from the baseline onward.
  synchronize: false,

  // Migrations are run manually: docker exec -it backend npm run migration:run
  migrations: [join(__dirname, '..', 'database', 'migrations', '*.{ts,js}')],
  migrationsTableName: 'TYPEORM_MIGRATIONS',
  migrationsRun: false,

  logging: process.env.NODE_ENV === 'development',
});
