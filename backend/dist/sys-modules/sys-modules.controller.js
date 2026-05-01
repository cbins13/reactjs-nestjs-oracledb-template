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
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.SysModulesController = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const sys_modules_service_1 = require("./sys-modules.service");
const create_sys_module_dto_1 = require("./dto/create-sys-module.dto");
const update_sys_module_dto_1 = require("./dto/update-sys-module.dto");
const assign_module_dto_1 = require("./dto/assign-module.dto");
const sys_module_entity_1 = require("./entities/sys-module.entity");
const role_module_entity_1 = require("./entities/role-module.entity");
let SysModulesController = class SysModulesController {
    constructor(service) {
        this.service = service;
    }
    create(dto) {
        return this.service.create(dto);
    }
    findAll() {
        return this.service.findAll();
    }
    findOne(id) {
        return this.service.findOne(id);
    }
    update(id, dto) {
        return this.service.update(id, dto);
    }
    remove(id) {
        return this.service.remove(id);
    }
    assignRole(moduleId, dto) {
        return this.service.assignToRole(moduleId, dto.roleId, dto.ctrl);
    }
    getRolesForModule(moduleId) {
        return this.service.getRolesForModule(moduleId);
    }
    removeRole(moduleId, roleId) {
        return this.service.removeFromRole(moduleId, roleId);
    }
};
exports.SysModulesController = SysModulesController;
__decorate([
    (0, common_1.Post)(),
    (0, swagger_1.ApiOperation)({ summary: 'Create a system module' }),
    (0, swagger_1.ApiCreatedResponse)({ type: sys_module_entity_1.SysModule }),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [create_sys_module_dto_1.CreateSysModuleDto]),
    __metadata("design:returntype", Promise)
], SysModulesController.prototype, "create", null);
__decorate([
    (0, common_1.Get)(),
    (0, swagger_1.ApiOperation)({ summary: 'List all system modules (with parent category)' }),
    (0, swagger_1.ApiOkResponse)({ type: [sys_module_entity_1.SysModule] }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], SysModulesController.prototype, "findAll", null);
__decorate([
    (0, common_1.Get)(':id'),
    (0, swagger_1.ApiOperation)({ summary: 'Get a system module by ID' }),
    (0, swagger_1.ApiOkResponse)({ type: sys_module_entity_1.SysModule }),
    (0, swagger_1.ApiNotFoundResponse)({ description: 'SysModule not found' }),
    __param(0, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number]),
    __metadata("design:returntype", Promise)
], SysModulesController.prototype, "findOne", null);
__decorate([
    (0, common_1.Patch)(':id'),
    (0, swagger_1.ApiOperation)({ summary: 'Update a system module (partial update)' }),
    (0, swagger_1.ApiOkResponse)({ type: sys_module_entity_1.SysModule }),
    (0, swagger_1.ApiNotFoundResponse)({ description: 'SysModule not found' }),
    __param(0, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, update_sys_module_dto_1.UpdateSysModuleDto]),
    __metadata("design:returntype", Promise)
], SysModulesController.prototype, "update", null);
__decorate([
    (0, common_1.Delete)(':id'),
    (0, common_1.HttpCode)(common_1.HttpStatus.NO_CONTENT),
    (0, swagger_1.ApiOperation)({ summary: 'Delete a system module' }),
    (0, swagger_1.ApiNoContentResponse)(),
    (0, swagger_1.ApiNotFoundResponse)({ description: 'SysModule not found' }),
    __param(0, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number]),
    __metadata("design:returntype", Promise)
], SysModulesController.prototype, "remove", null);
__decorate([
    (0, common_1.Post)(':id/roles'),
    (0, swagger_1.ApiOperation)({ summary: 'Assign a role to this module with CTRL permissions (ROLE_MODULE)' }),
    (0, swagger_1.ApiCreatedResponse)({ type: role_module_entity_1.RoleModule }),
    __param(0, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, assign_module_dto_1.AssignModuleDto]),
    __metadata("design:returntype", Promise)
], SysModulesController.prototype, "assignRole", null);
__decorate([
    (0, common_1.Get)(':id/roles'),
    (0, swagger_1.ApiOperation)({ summary: 'List all roles that have access to this module' }),
    (0, swagger_1.ApiOkResponse)({ type: [role_module_entity_1.RoleModule] }),
    __param(0, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number]),
    __metadata("design:returntype", Promise)
], SysModulesController.prototype, "getRolesForModule", null);
__decorate([
    (0, common_1.Delete)(':id/roles/:roleId'),
    (0, common_1.HttpCode)(common_1.HttpStatus.NO_CONTENT),
    (0, swagger_1.ApiOperation)({ summary: 'Remove a role-module permission assignment' }),
    (0, swagger_1.ApiNoContentResponse)(),
    (0, swagger_1.ApiNotFoundResponse)({ description: 'Assignment not found' }),
    __param(0, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __param(1, (0, common_1.Param)('roleId', common_1.ParseIntPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, Number]),
    __metadata("design:returntype", Promise)
], SysModulesController.prototype, "removeRole", null);
exports.SysModulesController = SysModulesController = __decorate([
    (0, swagger_1.ApiTags)('sys-modules'),
    (0, swagger_1.ApiBearerAuth)('access-token'),
    (0, common_1.Controller)('sys-modules'),
    __metadata("design:paramtypes", [sys_modules_service_1.SysModulesService])
], SysModulesController);
//# sourceMappingURL=sys-modules.controller.js.map