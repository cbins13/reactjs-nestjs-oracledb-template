"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RoleFactory = void 0;
const typeorm_extension_1 = require("typeorm-extension");
const role_entity_1 = require("../../roles/entities/role.entity");
exports.RoleFactory = (0, typeorm_extension_1.setSeederFactory)(role_entity_1.Role, (faker) => {
    const role = new role_entity_1.Role();
    role.code = faker.string.alphanumeric({ length: { min: 4, max: 10 } }).toUpperCase();
    role.name = faker.person.jobTitle();
    role.status = 'ACTIVE';
    return role;
});
//# sourceMappingURL=role.factory.js.map