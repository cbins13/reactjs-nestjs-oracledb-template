"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RoleSeeder = void 0;
const role_entity_1 = require("../../roles/entities/role.entity");
class RoleSeeder {
    async run(dataSource) {
        const repo = dataSource.getRepository(role_entity_1.Role);
        const roles = [
            { code: 'ADMIN', name: 'Administrator', status: 'ACTIVE' },
            { code: 'USER', name: 'Standard User', status: 'ACTIVE' },
            { code: 'VIEWER', name: 'Read-Only Viewer', status: 'ACTIVE' },
        ];
        for (const role of roles) {
            const exists = await repo.findOne({ where: { code: role.code } });
            if (!exists) {
                await repo.save(repo.create(role));
            }
        }
    }
}
exports.RoleSeeder = RoleSeeder;
//# sourceMappingURL=role.seeder.js.map