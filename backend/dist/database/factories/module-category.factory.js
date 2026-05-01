"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ModuleCategoryFactory = void 0;
const typeorm_extension_1 = require("typeorm-extension");
const module_category_entity_1 = require("../../module-categories/entities/module-category.entity");
exports.ModuleCategoryFactory = (0, typeorm_extension_1.setSeederFactory)(module_category_entity_1.ModuleCategory, (faker) => {
    const category = new module_category_entity_1.ModuleCategory();
    category.code = faker.string.alphanumeric({ length: { min: 4, max: 8 } }).toUpperCase();
    category.name = faker.commerce.department();
    category.sortOrder = faker.number.int({ min: 1, max: 100 });
    category.status = 'ACTIVE';
    return category;
});
//# sourceMappingURL=module-category.factory.js.map