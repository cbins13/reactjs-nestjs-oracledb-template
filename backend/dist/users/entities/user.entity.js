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
exports.User = void 0;
const swagger_1 = require("@nestjs/swagger");
const typeorm_1 = require("typeorm");
const user_role_entity_1 = require("../../roles/entities/user-role.entity");
let User = class User {
};
exports.User = User;
__decorate([
    (0, typeorm_1.PrimaryGeneratedColumn)({ type: 'number', name: 'ID' }),
    (0, swagger_1.ApiProperty)({ example: 1, description: 'Auto-generated primary key' }),
    __metadata("design:type", Number)
], User.prototype, "id", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'USERNAME', type: 'nvarchar2', length: 255, unique: true }),
    (0, swagger_1.ApiProperty)({ example: 'john.doe' }),
    __metadata("design:type", String)
], User.prototype, "username", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'PASSWORD', type: 'nvarchar2', length: 255 }),
    (0, swagger_1.ApiProperty)({ example: '$2b$10$...', description: 'Bcrypt-hashed password' }),
    __metadata("design:type", String)
], User.prototype, "password", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'DISPLAYNAME', type: 'nvarchar2', length: 255 }),
    (0, swagger_1.ApiProperty)({ example: 'John Doe' }),
    __metadata("design:type", String)
], User.prototype, "displayname", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'USERSTATUS', type: 'nvarchar2', length: 20 }),
    (0, swagger_1.ApiProperty)({ example: 'ACTIVE', enum: ['ACTIVE', 'INACTIVE'] }),
    __metadata("design:type", String)
], User.prototype, "userstatus", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'ARCHIVED', type: 'number', default: 0 }),
    (0, swagger_1.ApiProperty)({ example: 0, description: '0 = active, 1 = archived' }),
    __metadata("design:type", Number)
], User.prototype, "archived", void 0);
__decorate([
    (0, typeorm_1.CreateDateColumn)({ name: 'CREATEDON', type: 'timestamp with local time zone' }),
    (0, swagger_1.ApiProperty)({ description: 'Record creation timestamp' }),
    __metadata("design:type", Date)
], User.prototype, "createdon", void 0);
__decorate([
    (0, typeorm_1.UpdateDateColumn)({ name: 'UPDATEDON', type: 'timestamp with local time zone' }),
    (0, swagger_1.ApiProperty)({ description: 'Record last-updated timestamp' }),
    __metadata("design:type", Date)
], User.prototype, "updatedon", void 0);
__decorate([
    (0, typeorm_1.OneToMany)(() => user_role_entity_1.UserRole, (userRole) => userRole.user),
    __metadata("design:type", Array)
], User.prototype, "userRoles", void 0);
exports.User = User = __decorate([
    (0, typeorm_1.Entity)('USERS')
], User);
//# sourceMappingURL=user.entity.js.map