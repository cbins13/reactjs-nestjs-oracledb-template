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
exports.SysModule = void 0;
const swagger_1 = require("@nestjs/swagger");
const typeorm_1 = require("typeorm");
const module_category_entity_1 = require("../../module-categories/entities/module-category.entity");
const role_module_entity_1 = require("./role-module.entity");
let SysModule = class SysModule {
};
exports.SysModule = SysModule;
__decorate([
    (0, typeorm_1.PrimaryGeneratedColumn)({ type: 'number', name: 'ID' }),
    (0, swagger_1.ApiProperty)({ example: 1 }),
    __metadata("design:type", Number)
], SysModule.prototype, "id", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'CODE', type: 'nvarchar2', length: 100, unique: true }),
    (0, swagger_1.ApiProperty)({ example: 'USER_MGT' }),
    __metadata("design:type", String)
], SysModule.prototype, "code", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'NAME', type: 'nvarchar2', length: 255 }),
    (0, swagger_1.ApiProperty)({ example: 'User Management' }),
    __metadata("design:type", String)
], SysModule.prototype, "name", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'ROUTE', type: 'nvarchar2', length: 255, nullable: true }),
    (0, swagger_1.ApiPropertyOptional)({ example: '/users' }),
    __metadata("design:type", String)
], SysModule.prototype, "route", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'STATUS', type: 'nvarchar2', length: 20 }),
    (0, swagger_1.ApiProperty)({ example: 'ACTIVE', enum: ['ACTIVE', 'INACTIVE'] }),
    __metadata("design:type", String)
], SysModule.prototype, "status", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'MODULE_CATEGORY_ID', type: 'number' }),
    (0, swagger_1.ApiProperty)({ example: 1, description: 'FK to MODULE_CATEGORY.ID' }),
    __metadata("design:type", Number)
], SysModule.prototype, "moduleCategoryId", void 0);
__decorate([
    (0, typeorm_1.CreateDateColumn)({ name: 'CREATEDON', type: 'timestamp with local time zone' }),
    (0, swagger_1.ApiProperty)(),
    __metadata("design:type", Date)
], SysModule.prototype, "createdon", void 0);
__decorate([
    (0, typeorm_1.UpdateDateColumn)({ name: 'UPDATEDON', type: 'timestamp with local time zone' }),
    (0, swagger_1.ApiProperty)(),
    __metadata("design:type", Date)
], SysModule.prototype, "updatedon", void 0);
__decorate([
    (0, typeorm_1.ManyToOne)(() => module_category_entity_1.ModuleCategory, (cat) => cat.modules),
    (0, typeorm_1.JoinColumn)({ name: 'MODULE_CATEGORY_ID' }),
    __metadata("design:type", module_category_entity_1.ModuleCategory)
], SysModule.prototype, "moduleCategory", void 0);
__decorate([
    (0, typeorm_1.OneToMany)(() => role_module_entity_1.RoleModule, (rm) => rm.sysModule),
    __metadata("design:type", Array)
], SysModule.prototype, "roleModules", void 0);
exports.SysModule = SysModule = __decorate([
    (0, typeorm_1.Entity)('MODULE')
], SysModule);
//# sourceMappingURL=sys-module.entity.js.map