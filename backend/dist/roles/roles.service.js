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
exports.RolesService = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const role_entity_1 = require("./entities/role.entity");
const user_role_entity_1 = require("./entities/user-role.entity");
let RolesService = class RolesService {
    constructor(roleRepo, userRoleRepo) {
        this.roleRepo = roleRepo;
        this.userRoleRepo = userRoleRepo;
    }
    create(dto) {
        return this.roleRepo.save(this.roleRepo.create(dto));
    }
    findAll() {
        return this.roleRepo.find({ order: { id: 'ASC' } });
    }
    async findOne(id) {
        const role = await this.roleRepo.findOneBy({ id });
        if (!role)
            throw new common_1.NotFoundException(`Role #${id} not found`);
        return role;
    }
    async update(id, dto) {
        const role = await this.findOne(id);
        return this.roleRepo.save(Object.assign(role, dto));
    }
    async remove(id) {
        await this.roleRepo.remove(await this.findOne(id));
    }
    async assignToUser(roleId, userId) {
        const existing = await this.userRoleRepo.findOneBy({ roleId, userId });
        if (existing)
            throw new common_1.ConflictException(`User #${userId} already has Role #${roleId}`);
        const userRole = this.userRoleRepo.create({ roleId, userId });
        return this.userRoleRepo.save(userRole);
    }
    async removeFromUser(roleId, userId) {
        const ur = await this.userRoleRepo.findOneBy({ roleId, userId });
        if (!ur)
            throw new common_1.NotFoundException(`Assignment not found`);
        await this.userRoleRepo.remove(ur);
    }
    getUsersForRole(roleId) {
        return this.userRoleRepo.find({
            where: { roleId },
            relations: ['user'],
        });
    }
};
exports.RolesService = RolesService;
exports.RolesService = RolesService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, typeorm_1.InjectRepository)(role_entity_1.Role)),
    __param(1, (0, typeorm_1.InjectRepository)(user_role_entity_1.UserRole)),
    __metadata("design:paramtypes", [typeorm_2.Repository,
        typeorm_2.Repository])
], RolesService);
//# sourceMappingURL=roles.service.js.map