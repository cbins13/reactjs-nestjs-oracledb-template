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
exports.RoleModule = void 0;
const swagger_1 = require("@nestjs/swagger");
const typeorm_1 = require("typeorm");
const role_entity_1 = require("../../roles/entities/role.entity");
const sys_module_entity_1 = require("./sys-module.entity");
let RoleModule = class RoleModule {
};
exports.RoleModule = RoleModule;
__decorate([
    (0, typeorm_1.PrimaryColumn)({ name: 'ROLE_ID', type: 'number' }),
    (0, swagger_1.ApiProperty)({ example: 1 }),
    __metadata("design:type", Number)
], RoleModule.prototype, "roleId", void 0);
__decorate([
    (0, typeorm_1.PrimaryColumn)({ name: 'MODULE_ID', type: 'number' }),
    (0, swagger_1.ApiProperty)({ example: 1 }),
    __metadata("design:type", Number)
], RoleModule.prototype, "moduleId", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'CTRL', type: 'varchar2', length: 100, nullable: true }),
    (0, swagger_1.ApiPropertyOptional)({
        example: 'CRUD',
        description: 'Permission control string — combine C=Create R=Read U=Update D=Delete',
    }),
    __metadata("design:type", String)
], RoleModule.prototype, "ctrl", void 0);
__decorate([
    (0, typeorm_1.CreateDateColumn)({ name: 'CREATEDON', type: 'timestamp with local time zone' }),
    __metadata("design:type", Date)
], RoleModule.prototype, "createdon", void 0);
__decorate([
    (0, typeorm_1.UpdateDateColumn)({ name: 'UPDATEDON', type: 'timestamp with local time zone' }),
    __metadata("design:type", Date)
], RoleModule.prototype, "updatedon", void 0);
__decorate([
    (0, typeorm_1.ManyToOne)(() => role_entity_1.Role, (role) => role.roleModules),
    (0, typeorm_1.JoinColumn)({ name: 'ROLE_ID' }),
    __metadata("design:type", role_entity_1.Role)
], RoleModule.prototype, "role", void 0);
__decorate([
    (0, typeorm_1.ManyToOne)(() => sys_module_entity_1.SysModule, (m) => m.roleModules),
    (0, typeorm_1.JoinColumn)({ name: 'MODULE_ID' }),
    __metadata("design:type", sys_module_entity_1.SysModule)
], RoleModule.prototype, "sysModule", void 0);
exports.RoleModule = RoleModule = __decorate([
    (0, typeorm_1.Entity)('ROLE_MODULE')
], RoleModule);
//# sourceMappingURL=role-module.entity.js.map