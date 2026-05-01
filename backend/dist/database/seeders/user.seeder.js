"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.UserSeeder = void 0;
const user_entity_1 = require("../../users/entities/user.entity");
class UserSeeder {
    async run(dataSource, factoryManager) {
        const factory = factoryManager.get(user_entity_1.User);
        await factory.saveMany(5);
    }
}
exports.UserSeeder = UserSeeder;
//# sourceMappingURL=user.seeder.js.map