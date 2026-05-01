"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.databaseConfig = void 0;
const path_1 = require("path");
const oracle_pool_1 = require("./oracle-pool");
const user_entity_1 = require("../users/entities/user.entity");
const role_entity_1 = require("../roles/entities/role.entity");
const user_role_entity_1 = require("../roles/entities/user-role.entity");
const module_category_entity_1 = require("../module-categories/entities/module-category.entity");
const sys_module_entity_1 = require("../sys-modules/entities/sys-module.entity");
const role_module_entity_1 = require("../sys-modules/entities/role-module.entity");
const databaseConfig = () => ({
    type: 'oracle',
    host: process.env.DATABASE_HOST ?? 'localhost',
    port: parseInt(process.env.DATABASE_PORT ?? '1521', 10),
    serviceName: process.env.DATABASE_SERVICE ?? 'XEPDB1',
    username: process.env.DATABASE_USER ?? 'dev',
    password: process.env.DATABASE_PASSWORD ?? 'DevPass123!',
    ...(0, oracle_pool_1.oraclePoolOptions)(),
    entities: [user_entity_1.User, role_entity_1.Role, user_role_entity_1.UserRole, module_category_entity_1.ModuleCategory, sys_module_entity_1.SysModule, role_module_entity_1.RoleModule],
    synchronize: false,
    migrations: [(0, path_1.join)(__dirname, '..', 'database', 'migrations', '*.{ts,js}')],
    migrationsTableName: 'TYPEORM_MIGRATIONS',
    migrationsRun: false,
    logging: process.env.NODE_ENV === 'development',
});
exports.databaseConfig = databaseConfig;
//# sourceMappingURL=database.config.js.map