"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.Role = void 0;
const swagger_1 = require("@nestjs/swagger");
const typeorm_1 = require("typeorm");
const user_role_entity_1 = require("./user-role.entity");
const role_module_entity_1 = require("../../sys-modules/entities/role-module.entity");
let Role = class Role {
};
exports.Role = Role;
__decorate([
    (0, typeorm_1.PrimaryGeneratedColumn)({ type: 'number', name: 'ID' }),
    (0, swagger_1.ApiProperty)({ example: 1 }),
    __metadata("design:type", Number)
], Role.prototype, "id", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'CODE', type: 'nvarchar2', length: 100, unique: true }),
    (0, swagger_1.ApiProperty)({ example: 'ADMIN' }),
    __metadata("design:type", String)
], Role.prototype, "code", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'NAME', type: 'nvarchar2', length: 255 }),
    (0, swagger_1.ApiProperty)({ example: 'Administrator' }),
    __metadata("design:type", String)
], Role.prototype, "name", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'STATUS', type: 'nvarchar2', length: 20 }),
    (0, swagger_1.ApiProperty)({ example: 'ACTIVE', enum: ['ACTIVE', 'INACTIVE'] }),
    __metadata("design:type", String)
], Role.prototype, "status", void 0);
__decorate([
    (0, typeorm_1.CreateDateColumn)({ name: 'CREATEDON', type: 'timestamp with local time zone' }),
    (0, swagger_1.ApiProperty)(),
    __metadata("design:type", Date)
], Role.prototype, "createdon", void 0);
__decorate([
    (0, typeorm_1.UpdateDateColumn)({ name: 'UPDATEDON', type: 'timestamp with local time zone' }),
    (0, swagger_1.ApiProperty)(),
    __metadata("design:type", Date)
], Role.prototype, "updatedon", void 0);
__decorate([
    (0, typeorm_1.OneToMany)(() => user_role_entity_1.UserRole, (ur) => ur.role),
    __metadata("design:type", Array)
], Role.prototype, "userRoles", void 0);
__decorate([
    (0, typeorm_1.OneToMany)(() => role_module_entity_1.RoleModule, (rm) => rm.role),
    __metadata("design:type", Array)
], Role.prototype, "roleModules", void 0);
exports.Role = Role = __decorate([
    (0, typeorm_1.Entity)('ROLE')
], Role);
//# sourceMappingURL=role.entity.js.map