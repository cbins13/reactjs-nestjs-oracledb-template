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
exports.SysModulesService = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const sys_module_entity_1 = require("./entities/sys-module.entity");
const role_module_entity_1 = require("./entities/role-module.entity");
let SysModulesService = class SysModulesService {
    constructor(moduleRepo, roleModuleRepo) {
        this.moduleRepo = moduleRepo;
        this.roleModuleRepo = roleModuleRepo;
    }
    create(dto) {
        return this.moduleRepo.save(this.moduleRepo.create(dto));
    }
    findAll() {
        return this.moduleRepo.find({
            order: { moduleCategoryId: 'ASC', id: 'ASC' },
            relations: ['moduleCategory'],
        });
    }
    async findOne(id) {
        const mod = await this.moduleRepo.findOne({
            where: { id },
            relations: ['moduleCategory'],
        });
        if (!mod)
            throw new common_1.NotFoundException(`SysModule #${id} not found`);
        return mod;
    }
    async update(id, dto) {
        const mod = await this.findOne(id);
        return this.moduleRepo.save(Object.assign(mod, dto));
    }
    async remove(id) {
        await this.moduleRepo.remove(await this.findOne(id));
    }
    async assignToRole(moduleId, roleId, ctrl) {
        const existing = await this.roleModuleRepo.findOneBy({ moduleId, roleId });
        if (existing)
            throw new common_1.ConflictException(`Role #${roleId} already has Module #${moduleId}`);
        return this.roleModuleRepo.save(this.roleModuleRepo.create({ moduleId, roleId, ctrl }));
    }
    async removeFromRole(moduleId, roleId) {
        const rm = await this.roleModuleRepo.findOneBy({ moduleId, roleId });
        if (!rm)
            throw new common_1.NotFoundException(`Permission assignment not found`);
        await this.roleModuleRepo.remove(rm);
    }
    getRolesForModule(moduleId) {
        return this.roleModuleRepo.find({
            where: { moduleId },
            relations: ['role'],
        });
    }
};
exports.SysModulesService = SysModulesService;
exports.SysModulesService = SysModulesService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, typeorm_1.InjectRepository)(sys_module_entity_1.SysModule)),
    __param(1, (0, typeorm_1.InjectRepository)(role_module_entity_1.RoleModule)),
    __metadata("design:paramtypes", [typeorm_2.Repository,
        typeorm_2.Repository])
], SysModulesService);
//# sourceMappingURL=sys-modules.service.js.map