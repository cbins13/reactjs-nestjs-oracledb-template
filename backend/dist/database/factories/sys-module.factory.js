"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SysModuleFactory = void 0;
const typeorm_extension_1 = require("typeorm-extension");
const sys_module_entity_1 = require("../../sys-modules/entities/sys-module.entity");
exports.SysModuleFactory = (0, typeorm_extension_1.setSeederFactory)(sys_module_entity_1.SysModule, (faker) => {
    const mod = new sys_module_entity_1.SysModule();
    mod.code = faker.string.alphanumeric({ length: { min: 4, max: 10 } }).toUpperCase();
    mod.name = faker.commerce.productName();
    mod.route = `/${faker.lorem.word().toLowerCase()}`;
    mod.status = 'ACTIVE';
    return mod;
});
//# sourceMappingURL=sys-module.factory.js.map