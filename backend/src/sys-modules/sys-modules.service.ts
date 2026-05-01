import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { SysModule } from './entities/sys-module.entity';
import { RoleModule } from './entities/role-module.entity';
import { CreateSysModuleDto } from './dto/create-sys-module.dto';
import { UpdateSysModuleDto } from './dto/update-sys-module.dto';

@Injectable()
export class SysModulesService {
  constructor(
    @InjectRepository(SysModule)
    private readonly moduleRepo: Repository<SysModule>,
    @InjectRepository(RoleModule)
    private readonly roleModuleRepo: Repository<RoleModule>,
  ) {}

  create(dto: CreateSysModuleDto): Promise<SysModule> {
    return this.moduleRepo.save(this.moduleRepo.create(dto));
  }

  findAll(): Promise<SysModule[]> {
    return this.moduleRepo.find({
      order: { moduleCategoryId: 'ASC', id: 'ASC' },
      relations: ['moduleCategory'],
    });
  }

  async findOne(id: number): Promise<SysModule> {
    const mod = await this.moduleRepo.findOne({
      where: { id },
      relations: ['moduleCategory'],
    });
    if (!mod) throw new NotFoundException(`SysModule #${id} not found`);
    return mod;
  }

  async update(id: number, dto: UpdateSysModuleDto): Promise<SysModule> {
    const mod = await this.findOne(id);
    return this.moduleRepo.save(Object.assign(mod, dto));
  }

  async remove(id: number): Promise<void> {
    await this.moduleRepo.remove(await this.findOne(id));
  }

  async assignToRole(moduleId: number, roleId: number, ctrl?: string): Promise<RoleModule> {
    const existing = await this.roleModuleRepo.findOneBy({ moduleId, roleId });
    if (existing) throw new ConflictException(`Role #${roleId} already has Module #${moduleId}`);
    return this.roleModuleRepo.save(this.roleModuleRepo.create({ moduleId, roleId, ctrl }));
  }

  async removeFromRole(moduleId: number, roleId: number): Promise<void> {
    const rm = await this.roleModuleRepo.findOneBy({ moduleId, roleId });
    if (!rm) throw new NotFoundException(`Permission assignment not found`);
    await this.roleModuleRepo.remove(rm);
  }

  getRolesForModule(moduleId: number): Promise<RoleModule[]> {
    return this.roleModuleRepo.find({
      where: { moduleId },
      relations: ['role'],
    });
  }
}
