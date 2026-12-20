import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { USER_MODEL_TYPE } from './access-control.constants';
import { ModelHasPermission } from './entities/model-has-permission.entity';
import { ModelHasRole } from './entities/model-has-role.entity';
import { RoleHasPermission } from './entities/role-has-permission.entity';

export interface UserAccess {
  roles: string[];
  permissions: string[];
}

@Injectable()
export class AccessControlService {
  constructor(
    @InjectRepository(ModelHasRole) private readonly modelRoles: Repository<ModelHasRole>,
    @InjectRepository(ModelHasPermission) private readonly modelPermissions: Repository<ModelHasPermission>,
    @InjectRepository(RoleHasPermission) private readonly rolePermissions: Repository<RoleHasPermission>,
  ) {}

  /** Roles assigned to the user, plus permissions granted directly or through those roles. */
  async forUser(userId: number): Promise<UserAccess> {
    const where = { modelType: USER_MODEL_TYPE, modelId: userId };
    const [assignedRoles, direct] = await Promise.all([
      this.modelRoles.find({ where, relations: { role: true } }),
      this.modelPermissions.find({ where, relations: { permission: true } }),
    ]);
    const roleIds = assignedRoles.map((r) => r.roleId);
    const viaRoles = roleIds.length
      ? await this.rolePermissions.find({ where: { roleId: In(roleIds) }, relations: { permission: true } })
      : [];

    return {
      roles: [...new Set(assignedRoles.map((r) => r.role.name))],
      permissions: [...new Set([...direct, ...viaRoles].map((p) => p.permission.name))],
    };
  }
}
