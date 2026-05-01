"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SysModuleSeeder = void 0;
const module_category_entity_1 = require("../../module-categories/entities/module-category.entity");
const sys_module_entity_1 = require("../../sys-modules/entities/sys-module.entity");
class SysModuleSeeder {
    async run(dataSource) {
        const categoryRepo = dataSource.getRepository(module_category_entity_1.ModuleCategory);
        const moduleRepo = dataSource.getRepository(sys_module_entity_1.SysModule);
        const adminCat = await categoryRepo.findOne({ where: { code: 'ADMIN' } });
        const userMgtCat = await categoryRepo.findOne({ where: { code: 'USER_MGT' } });
        const systemCat = await categoryRepo.findOne({ where: { code: 'SYSTEM' } });
        if (!adminCat || !userMgtCat || !systemCat) {
            throw new Error('SysModuleSeeder: required ModuleCategory rows are missing. Run ModuleCategorySeeder first.');
        }
        const modules = [
            {
                code: 'DASHBOARD',
                name: 'Dashboard',
                route: '/dashboard',
                status: 'ACTIVE',
                moduleCategoryId: adminCat.id,
            },
            {
                code: 'USER_LIST',
                name: 'Users',
                route: '/users',
                status: 'ACTIVE',
                moduleCategoryId: userMgtCat.id,
            },
            {
                code: 'ROLE_LIST',
                name: 'Roles',
                route: '/roles',
                status: 'ACTIVE',
                moduleCategoryId: userMgtCat.id,
            },
            {
                code: 'MOD_CATEGORY',
                name: 'Module Categories',
                route: '/module-categories',
                status: 'ACTIVE',
                moduleCategoryId: systemCat.id,
            },
            {
                code: 'SYS_MODULES',
                name: 'System Modules',
                route: '/sys-modules',
                status: 'ACTIVE',
                moduleCategoryId: systemCat.id,
            },
        ];
        for (const mod of modules) {
            const exists = await moduleRepo.findOne({ where: { code: mod.code } });
            if (!exists) {
                await moduleRepo.save(moduleRepo.create(mod));
            }
        }
    }
}
exports.SysModuleSeeder = SysModuleSeeder;
//# sourceMappingURL=sys-module.seeder.js.map