"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
require("reflect-metadata");
const typeorm_extension_1 = require("typeorm-extension");
const data_source_1 = require("../../config/data-source");
const module_category_factory_1 = require("../factories/module-category.factory");
const role_factory_1 = require("../factories/role.factory");
const sys_module_factory_1 = require("../factories/sys-module.factory");
const user_factory_1 = require("../factories/user.factory");
const module_category_seeder_1 = require("./module-category.seeder");
const role_seeder_1 = require("./role.seeder");
const sys_module_seeder_1 = require("./sys-module.seeder");
const user_seeder_1 = require("./user.seeder");
async function main() {
    await data_source_1.AppDataSource.initialize();
    await (0, typeorm_extension_1.runSeeders)(data_source_1.AppDataSource, {
        factories: [module_category_factory_1.ModuleCategoryFactory, role_factory_1.RoleFactory, sys_module_factory_1.SysModuleFactory, user_factory_1.UserFactory],
        seeds: [module_category_seeder_1.ModuleCategorySeeder, role_seeder_1.RoleSeeder, sys_module_seeder_1.SysModuleSeeder, user_seeder_1.UserSeeder],
    });
    await data_source_1.AppDataSource.destroy();
    console.log('Seeding complete.');
}
main().catch((err) => {
    console.error('Seeding failed:', err);
    process.exit(1);
});
//# sourceMappingURL=main.seeder.js.map