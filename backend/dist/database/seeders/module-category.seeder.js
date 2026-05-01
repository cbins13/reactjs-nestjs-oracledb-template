"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ModuleCategorySeeder = void 0;
const module_category_entity_1 = require("../../module-categories/entities/module-category.entity");
class ModuleCategorySeeder {
    async run(dataSource) {
        const repo = dataSource.getRepository(module_category_entity_1.ModuleCategory);
        const categories = [
            { code: 'ADMIN', name: 'Administration', sortOrder: 1, status: 'ACTIVE' },
            { code: 'USER_MGT', name: 'User Management', sortOrder: 2, status: 'ACTIVE' },
            { code: 'SYSTEM', name: 'System', sortOrder: 3, status: 'ACTIVE' },
        ];
        for (const cat of categories) {
            const exists = await repo.findOne({ where: { code: cat.code } });
            if (!exists) {
                await repo.save(repo.create(cat));
            }
        }
    }
}
exports.ModuleCategorySeeder = ModuleCategorySeeder;
//# sourceMappingURL=module-category.seeder.js.map