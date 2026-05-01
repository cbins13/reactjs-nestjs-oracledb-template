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
exports.ModuleCategory = void 0;
const swagger_1 = require("@nestjs/swagger");
const typeorm_1 = require("typeorm");
const sys_module_entity_1 = require("../../sys-modules/entities/sys-module.entity");
let ModuleCategory = class ModuleCategory {
};
exports.ModuleCategory = ModuleCategory;
__decorate([
    (0, typeorm_1.PrimaryGeneratedColumn)({ type: 'number', name: 'ID' }),
    (0, swagger_1.ApiProperty)({ example: 1 }),
    __metadata("design:type", Number)
], ModuleCategory.prototype, "id", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'CODE', type: 'nvarchar2', length: 100, unique: true }),
    (0, swagger_1.ApiProperty)({ example: 'ADMIN' }),
    __metadata("design:type", String)
], ModuleCategory.prototype, "code", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'NAME', type: 'nvarchar2', length: 255 }),
    (0, swagger_1.ApiProperty)({ example: 'Administration' }),
    __metadata("design:type", String)
], ModuleCategory.prototype, "name", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'SORT_ORDER', type: 'number' }),
    (0, swagger_1.ApiProperty)({ example: 1, description: 'Display sort order (ascending)' }),
    __metadata("design:type", Number)
], ModuleCategory.prototype, "sortOrder", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'STATUS', type: 'nvarchar2', length: 20 }),
    (0, swagger_1.ApiProperty)({ example: 'ACTIVE', enum: ['ACTIVE', 'INACTIVE'] }),
    __metadata("design:type", String)
], ModuleCategory.prototype, "status", void 0);
__decorate([
    (0, typeorm_1.CreateDateColumn)({ name: 'CREATEDON', type: 'timestamp with local time zone' }),
    (0, swagger_1.ApiProperty)(),
    __metadata("design:type", Date)
], ModuleCategory.prototype, "createdon", void 0);
__decorate([
    (0, typeorm_1.UpdateDateColumn)({ name: 'UPDATEDON', type: 'timestamp with local time zone' }),
    (0, swagger_1.ApiProperty)(),
    __metadata("design:type", Date)
], ModuleCategory.prototype, "updatedon", void 0);
__decorate([
    (0, typeorm_1.OneToMany)(() => sys_module_entity_1.SysModule, (m) => m.moduleCategory),
    __metadata("design:type", Array)
], ModuleCategory.prototype, "modules", void 0);
exports.ModuleCategory = ModuleCategory = __decorate([
    (0, typeorm_1.Entity)('MODULE_CATEGORY')
], ModuleCategory);
//# sourceMappingURL=module-category.entity.js.map