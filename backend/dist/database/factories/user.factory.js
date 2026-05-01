"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.UserFactory = void 0;
const typeorm_extension_1 = require("typeorm-extension");
const user_entity_1 = require("../../users/entities/user.entity");
exports.UserFactory = (0, typeorm_extension_1.setSeederFactory)(user_entity_1.User, (faker) => {
    const user = new user_entity_1.User();
    user.username = faker.internet.username().toLowerCase();
    user.password = '$2b$10$placeholder.hash.for.seeded.user.data.only';
    user.displayname = faker.person.fullName();
    user.userstatus = 'ACTIVE';
    user.archived = 0;
    return user;
});
//# sourceMappingURL=user.factory.js.map