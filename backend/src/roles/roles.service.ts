import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Role } from './entities/role.entity';
import { UserRole } from './entities/user-role.entity';
import { CreateRoleDto } from './dto/create-role.dto';
import { UpdateRoleDto } from './dto/update-role.dto';

@Injectable()
export class RolesService {
  constructor(
    @InjectRepository(Role)
    private readonly roleRepo: Repository<Role>,
    @InjectRepository(UserRole)
    private readonly userRoleRepo: Repository<UserRole>,
  ) {}

  create(dto: CreateRoleDto): Promise<Role> {
    return this.roleRepo.save(this.roleRepo.create(dto));
  }

  findAll(): Promise<Role[]> {
    return this.roleRepo.find({ order: { id: 'ASC' } });
  }

  async findOne(id: number): Promise<Role> {
    const role = await this.roleRepo.findOneBy({ id });
    if (!role) throw new NotFoundException(`Role #${id} not found`);
    return role;
  }

  async update(id: number, dto: UpdateRoleDto): Promise<Role> {
    const role = await this.findOne(id);
    return this.roleRepo.save(Object.assign(role, dto));
  }

  async remove(id: number): Promise<void> {
    await this.roleRepo.remove(await this.findOne(id));
  }

  async assignToUser(roleId: number, userId: number): Promise<UserRole> {
    const existing = await this.userRoleRepo.findOneBy({ roleId, userId });
    if (existing) throw new ConflictException(`User #${userId} already has Role #${roleId}`);
    const userRole = this.userRoleRepo.create({ roleId, userId });
    return this.userRoleRepo.save(userRole);
  }

  async removeFromUser(roleId: number, userId: number): Promise<void> {
    const ur = await this.userRoleRepo.findOneBy({ roleId, userId });
    if (!ur) throw new NotFoundException(`Assignment not found`);
    await this.userRoleRepo.remove(ur);
  }

  getUsersForRole(roleId: number): Promise<UserRole[]> {
    return this.userRoleRepo.find({
      where: { roleId },
      relations: ['user'],
    });
  }
}
